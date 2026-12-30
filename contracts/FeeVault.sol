// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {euint64} from "@fhevm/solidity/lib/FHE.sol";
import {IERC7984} from "@openzeppelin/confidential-contracts/interfaces/IERC7984.sol";

/// @title FeeVault
/// @notice Receives the checkout's 2% fees in the confidential token, so that no person can read them.
///
/// Why a contract and not a treasury wallet: ERC-7984 grants the RECIPIENT of a transfer decryption rights
/// on the moved amount and on its new balance. With a wallet as treasury, that person could decrypt every
/// single fee (and so every gross payment, fee * 50) and the running total. Here the recipient is this
/// contract, which:
///   - has no function that grants ACL access to anyone (no FHE.allow, no allowTransient);
///   - has no function that makes anything publicly decryptable (it never calls the token's
///     requestDiscloseEncryptedAmount, the only path the token offers);
///   - has no owner, no withdrawal and no upgrade path.
/// So the vault balance and every fee handle are decryptable by nobody.
///
/// FUTURE WORK (out of scope for the hackathon): a withdrawal path. A safe design would move funds only to
/// a fixed address through a delayed, governed call that transfers an encrypted amount without revealing
/// it, or reveals only an aggregate after many payments. Until then, fees accumulate here.
contract FeeVault {
    IERC7984 public immutable token;

    error ZeroAddress();

    constructor(IERC7984 token_) {
        if (address(token_) == address(0)) revert ZeroAddress();
        token = token_;
    }

    /// @notice The vault's encrypted balance handle. Holding the handle does not allow decrypting it.
    function balanceHandle() external view returns (euint64) {
        return token.confidentialBalanceOf(address(this));
    }
}
