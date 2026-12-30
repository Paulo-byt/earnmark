// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, euint32, euint64, externalEuint8} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

import {ReviewCheckout} from "./ReviewCheckout.sol";

/// @title ReviewBook
/// @notice One review per paid receipt, weighted by the encrypted payment and capped per payer per agent.
///
/// For each review:
///   score    = clamp(score, 1, 5)                               (encrypted min/max)
///   isReal   = amount >= minPayment                             (encrypted compare)
///   weight   = isReal ? min(amount, capLeft[agent][payer]) : 0  (encrypted select)
///   capLeft -= weight                                           (starts at capPerPayer)
///   weightedSum[agent] += weight * score
///   totalWeight[agent] += weight
///   newReal  = isReal AND NOT counted[agent][payer]               (counted starts false)
///   realPayerCount[agent] += newReal ? 1 : 0                     (DISTINCT payers with a real payment)
///   counted[agent][payer]  = counted OR isReal
///   reviewCount[agent] += 1                                      (plaintext)
///
/// ACL: the reviewer can decrypt their own clamped score. weightedSum, totalWeight and realPayerCount are
/// shared with the ScorePublisher contract (which only ever reveals the band); capLeft and counted stay
/// with this contract. No account can decrypt any of them.
contract ReviewBook is ZamaBscConfig {
    ReviewCheckout public immutable checkout;
    uint64 public immutable capPerPayer;
    uint64 public immutable minPayment;
    address public immutable deployer;

    /// @notice The only contract that may read the encrypted totals. Set once, right after deployment.
    address public scorePublisher;

    mapping(uint256 agentId => uint256) public reviewCount;
    mapping(uint256 agentId => euint64) private _weightedSum;
    mapping(uint256 agentId => euint64) private _totalWeight;
    mapping(uint256 agentId => euint32) private _realPayerCount;
    mapping(uint256 agentId => mapping(address payer => euint64)) private _capLeft;
    mapping(uint256 agentId => mapping(address payer => ebool)) private _counted;
    mapping(uint256 receiptId => euint8) private _score;

    /// @notice A review was recorded. No score, amount or weight is emitted.
    event ReviewSubmitted(uint256 indexed agentId, uint256 indexed receiptId);
    event ScorePublisherSet(address scorePublisher);

    error ZeroAddress();
    error ZeroCap();
    error NotDeployer();
    error ScorePublisherAlreadySet();
    error ScorePublisherNotSet();
    error WrongAgent(uint256 receiptId, uint256 receiptAgentId, uint256 requestedAgentId);

    constructor(ReviewCheckout checkout_, uint64 capPerPayer_, uint64 minPayment_) {
        if (address(checkout_) == address(0)) revert ZeroAddress();
        if (capPerPayer_ == 0) revert ZeroCap();
        checkout = checkout_;
        capPerPayer = capPerPayer_;
        minPayment = minPayment_;
        deployer = msg.sender;
    }

    /// @notice One-time wiring: the ScorePublisher is deployed after this contract.
    function setScorePublisher(address scorePublisher_) external {
        if (msg.sender != deployer) revert NotDeployer();
        if (scorePublisher != address(0)) revert ScorePublisherAlreadySet();
        if (scorePublisher_ == address(0)) revert ZeroAddress();
        scorePublisher = scorePublisher_;
        emit ScorePublisherSet(scorePublisher_);
    }

    /// @notice Review `agentId` using receipt `receiptId`. Only the receipt's payer may call, once per receipt,
    /// and only for the agent that receipt paid. The score is encrypted for THIS contract by the caller.
    function submitReview(
        uint256 agentId,
        uint256 receiptId,
        externalEuint8 encryptedScore,
        bytes calldata inputProof
    ) external {
        address publisher = scorePublisher;
        if (publisher == address(0)) revert ScorePublisherNotSet();

        // Reverts for an unknown receipt, someone else's receipt, or a used receipt; marks it used.
        (uint256 receiptAgentId, euint64 amount) = checkout.consumeReceipt(receiptId, msg.sender);
        if (receiptAgentId != agentId) revert WrongAgent(receiptId, receiptAgentId, agentId);

        euint8 score = FHE.max(FHE.min(FHE.fromExternal(encryptedScore, inputProof), uint8(5)), uint8(1));
        FHE.allowThis(score);
        FHE.allow(score, msg.sender);
        _score[receiptId] = score;

        (euint64 weight, ebool isReal) = _takeWeight(agentId, msg.sender, amount);
        ebool newRealPayer = _markPayer(agentId, msg.sender, isReal);
        _accumulate(agentId, weight, newRealPayer, score, publisher);
        reviewCount[agentId] += 1;

        emit ReviewSubmitted(agentId, receiptId);
    }

    /// weight = isReal ? min(amount, capLeft) : 0, then capLeft -= weight. capLeft starts at capPerPayer.
    function _takeWeight(uint256 agentId, address payer, euint64 amount) private returns (euint64 weight, ebool isReal) {
        isReal = FHE.ge(amount, minPayment);
        euint64 capLeft = _capLeft[agentId][payer];
        if (!FHE.isInitialized(capLeft)) capLeft = FHE.asEuint64(capPerPayer);
        weight = FHE.select(isReal, FHE.min(amount, capLeft), FHE.asEuint64(0));
        capLeft = FHE.sub(capLeft, weight);
        FHE.allowThis(capLeft);
        _capLeft[agentId][payer] = capLeft;
    }

    /// newReal = isReal AND NOT counted; counted = counted OR isReal. So a payer adds 1 to realPayerCount
    /// exactly once per agent: on their first review that carries a real payment.
    function _markPayer(uint256 agentId, address payer, ebool isReal) private returns (ebool newReal) {
        ebool counted = _counted[agentId][payer];
        if (!FHE.isInitialized(counted)) counted = FHE.asEbool(false);
        newReal = FHE.and(isReal, FHE.not(counted));
        counted = FHE.or(counted, isReal);
        FHE.allowThis(counted);
        _counted[agentId][payer] = counted;
    }

    /// Adds one review to the agent's encrypted totals; only this contract and the publisher may use them.
    function _accumulate(uint256 agentId, euint64 weight, ebool newRealPayer, euint8 score, address publisher) private {
        euint64 weightedSum = FHE.add(_weightedSum[agentId], FHE.mul(weight, FHE.asEuint64(score)));
        FHE.allowThis(weightedSum);
        FHE.allow(weightedSum, publisher);
        _weightedSum[agentId] = weightedSum;

        euint64 totalWeight = FHE.add(_totalWeight[agentId], weight);
        FHE.allowThis(totalWeight);
        FHE.allow(totalWeight, publisher);
        _totalWeight[agentId] = totalWeight;

        euint32 realPayerCount = FHE.add(_realPayerCount[agentId], FHE.asEuint32(newRealPayer));
        FHE.allowThis(realPayerCount);
        FHE.allow(realPayerCount, publisher);
        _realPayerCount[agentId] = realPayerCount;
    }

    // Handles only. Holding a handle does not let anyone decrypt it: the ACL decides that.

    function weightedSumOf(uint256 agentId) external view returns (euint64) {
        return _weightedSum[agentId];
    }

    function totalWeightOf(uint256 agentId) external view returns (euint64) {
        return _totalWeight[agentId];
    }

    /// @notice Number of DISTINCT payers with at least one real (>= minPayment) reviewed payment.
    function realPayerCountOf(uint256 agentId) external view returns (euint32) {
        return _realPayerCount[agentId];
    }

    /// @notice Whether `payer` is already counted in realPayerCount for `agentId`. Zero handle until their
    /// first review of this agent.
    function countedOf(uint256 agentId, address payer) external view returns (ebool) {
        return _counted[agentId][payer];
    }

    /// @notice Zero handle until the payer's first review of this agent (then the cap is in effect).
    function capLeftOf(uint256 agentId, address payer) external view returns (euint64) {
        return _capLeft[agentId][payer];
    }

    /// @notice The clamped score of a receipt's review. Only its reviewer may decrypt it.
    function scoreOf(uint256 receiptId) external view returns (euint8) {
        return _score[receiptId];
    }
}
