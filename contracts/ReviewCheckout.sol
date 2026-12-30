// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";
import {IERC7984Receiver} from "@openzeppelin/confidential-contracts/interfaces/IERC7984Receiver.sol";

import {IERC8004IdentityRegistry} from "./interfaces/IERC8004.sol";

/// @title ReviewCheckout
/// @notice Pays an ERC-8004 agent in an ERC-7984 confidential token and issues a review receipt.
///
/// How to pay: call `token.confidentialTransferAndCall(checkout, encryptedAmount, inputProof, abi.encode(agentId))`
/// (the amount is encrypted for the TOKEN contract). The token moves the amount to this contract and calls
/// {onConfidentialTransferReceived}. Inside that callback this contract:
///   1. checks the agent exists in the ERC-8004 IdentityRegistry;
///   2. splits the amount: fee = amount * feeBps / 10000 (FHE.mulDiv: encrypted multiply, plaintext divide),
///      net = amount - fee;
///   3. sends net to the agent's payout address and fee to the FeeVault contract (never to a person, so
///      no one can decrypt a fee; see FeeVault.sol);
///   4. adds the amount to the payer's encrypted spend for that agent;
///   5. stores a receipt {payer, agentId, encrypted amount, used=false}.
///
/// If the payer's balance is too low, ERC-7984 moves an encrypted 0 instead of reverting, so the callback
/// receives 0: the receipt then carries amount 0 and gets zero weight in {ReviewBook}.
///
/// Payout address: the registry's `getAgentWallet(agentId)` (verified on the deployed v2.0.0 registry);
/// when that is address(0) (the wallet is cleared on every agent transfer, or was unset), `ownerOf(agentId)`.
contract ReviewCheckout is ZamaBscConfig, IERC7984Receiver {
    struct Receipt {
        address payer;
        uint256 agentId;
        euint64 amount;
        bool used;
    }

    uint64 public constant BPS_DENOMINATOR = 10_000;

    IERC7984 public immutable token;
    IERC8004IdentityRegistry public immutable identityRegistry;
    /// @notice Receives the fees. Must be a contract (the FeeVault): a wallet would be able to decrypt them.
    address public immutable feeVault;
    uint64 public immutable feeBps;
    address public immutable deployer;

    /// @notice The only contract allowed to consume receipts. Set once, right after deployment.
    address public reviewBook;
    /// @notice Number of receipts issued; receipt ids are 1..receiptCount (0 means none).
    uint256 public receiptCount;

    mapping(uint256 receiptId => Receipt) private _receipts;
    mapping(uint256 agentId => mapping(address payer => euint64)) private _spend;

    /// @notice A payment went through. Carries no amount: the amount is encrypted.
    event Paid(uint256 indexed receiptId, uint256 indexed agentId, address indexed payer, address payout);
    event ReceiptUsed(uint256 indexed receiptId);
    event ReviewBookSet(address reviewBook);

    error ZeroAddress();
    error FeeVaultNotContract(address feeVault);
    error FeeTooHigh(uint64 feeBps);
    error NotDeployer();
    error ReviewBookAlreadySet();
    error ReviewBookNotSet();
    error NotToken(address caller);
    error NotReviewBook(address caller);
    error BadCallbackData();
    error UnknownAgent(uint256 agentId);
    error UnknownReceipt(uint256 receiptId);
    error NotReceiptPayer(uint256 receiptId, address caller);
    error ReceiptAlreadyUsed(uint256 receiptId);

    constructor(IERC7984 token_, IERC8004IdentityRegistry identityRegistry_, address feeVault_, uint64 feeBps_) {
        if (address(token_) == address(0) || address(identityRegistry_) == address(0) || feeVault_ == address(0)) {
            revert ZeroAddress();
        }
        if (feeVault_.code.length == 0) revert FeeVaultNotContract(feeVault_);
        if (feeBps_ > BPS_DENOMINATOR) revert FeeTooHigh(feeBps_);
        token = token_;
        identityRegistry = identityRegistry_;
        feeVault = feeVault_;
        feeBps = feeBps_;
        deployer = msg.sender;
    }

    /// @notice One-time wiring: the ReviewBook is deployed after this contract, so it is set here once.
    function setReviewBook(address reviewBook_) external {
        if (msg.sender != deployer) revert NotDeployer();
        if (reviewBook != address(0)) revert ReviewBookAlreadySet();
        if (reviewBook_ == address(0)) revert ZeroAddress();
        reviewBook = reviewBook_;
        emit ReviewBookSet(reviewBook_);
    }

    /// @inheritdoc IERC7984Receiver
    /// @dev `from` is the payer (the account whose tokens moved), `operator` is who started the transfer.
    function onConfidentialTransferReceived(
        address /* operator */,
        address from,
        euint64 amount,
        bytes calldata data
    ) external returns (ebool) {
        if (msg.sender != address(token)) revert NotToken(msg.sender);
        address book = reviewBook;
        if (book == address(0)) revert ReviewBookNotSet();
        if (data.length != 32) revert BadCallbackData();
        uint256 agentId = abi.decode(data, (uint256));
        address payout = payoutAddress(agentId);

        // The token gave this contract persistent access to `amount` (the amount that really moved).
        euint64 fee = FHE.mulDiv(amount, feeBps, BPS_DENOMINATOR);
        euint64 net = FHE.sub(amount, fee);
        // The token computes on these handles, so it needs access to them for this transaction.
        FHE.allowTransient(net, address(token));
        FHE.allowTransient(fee, address(token));
        // This contract holds at least `amount`, so both transfers move the full values.
        token.confidentialTransfer(payout, net);
        token.confidentialTransfer(feeVault, fee);

        euint64 newSpend = FHE.add(_spend[agentId][from], amount);
        FHE.allowThis(newSpend);
        FHE.allow(newSpend, from);
        _spend[agentId][from] = newSpend;

        uint256 receiptId = ++receiptCount;
        _receipts[receiptId] = Receipt({payer: from, agentId: agentId, amount: amount, used: false});
        FHE.allowThis(amount);
        FHE.allow(amount, from);
        FHE.allow(amount, book);

        emit Paid(receiptId, agentId, from, payout);

        // Accept the transfer: an encrypted true, readable by the token so it skips the refund.
        ebool accepted = FHE.asEbool(true);
        FHE.allowTransient(accepted, msg.sender);
        return accepted;
    }

    /// @notice Marks a receipt used and returns what the review needs. Only the ReviewBook calls this.
    function consumeReceipt(uint256 receiptId, address caller) external returns (uint256 agentId, euint64 amount) {
        if (msg.sender != reviewBook) revert NotReviewBook(msg.sender);
        Receipt storage r = _receipts[receiptId];
        if (r.payer == address(0)) revert UnknownReceipt(receiptId);
        if (r.payer != caller) revert NotReceiptPayer(receiptId, caller);
        if (r.used) revert ReceiptAlreadyUsed(receiptId);
        r.used = true;
        emit ReceiptUsed(receiptId);
        return (r.agentId, r.amount);
    }

    /// @notice Where a payment for `agentId` goes: agentWallet if set, else the agent's owner.
    function payoutAddress(uint256 agentId) public view returns (address) {
        address owner;
        try identityRegistry.ownerOf(agentId) returns (address o) {
            owner = o;
        } catch {
            revert UnknownAgent(agentId);
        }
        address wallet = identityRegistry.getAgentWallet(agentId);
        return wallet != address(0) ? wallet : owner;
    }

    /// @notice The receipt. `amount` is a handle: only the payer (and the ReviewBook) may use it.
    function getReceipt(
        uint256 receiptId
    ) external view returns (address payer, uint256 agentId, euint64 amount, bool used) {
        Receipt storage r = _receipts[receiptId];
        return (r.payer, r.agentId, r.amount, r.used);
    }

    /// @notice Encrypted total that `payer` has paid to `agentId`. Only the payer may decrypt it.
    function spendOf(uint256 agentId, address payer) external view returns (euint64) {
        return _spend[agentId][payer];
    }
}
