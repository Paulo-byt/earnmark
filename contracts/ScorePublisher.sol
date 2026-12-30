// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, euint32, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

import {IERC8004ReputationRegistry} from "./interfaces/IERC8004.sol";
import {BandFeedbackFile} from "./lib/BandFeedbackFile.sol";
import {ReviewBook} from "./ReviewBook.sol";

/// @title ScorePublisher
/// @notice Turns an agent's encrypted review totals into a coarse public band and posts it to ERC-8004.
///
/// requestPublish(agentId): allowed once `publishEvery` new reviews have arrived since the last request.
///   Computes, without any encrypted division:
///     hits = number of k in 2..10 with  weightedSum * 2 >= totalWeight * k   (thresholds 1.0, 1.5 ... 5.0 stars)
///     band = realPayerCount >= minRealReviews ? hits : 0   (0 = too few DISTINCT payers with a real payment)
///   Only `band` is made publicly decryptable; its handle is stored as pending.
///
/// finalizePublish(agentId, band, proof): checks the KMS proof against the STORED pending handle
///   (FHE.checkSignatures), then clears it, so a proof works once. Band 0 emits InsufficientData and posts
///   nothing. Otherwise this contract's previous ERC-8004 entry for the agent is revoked and a new one is
///   given: value = band lower edge in stars * 100, valueDecimals 2, tag1 "verified-spend", tag2 "fhe-band-v1".
///   So getSummary(agentId, [this contract], ...) always shows exactly the current band.
///
/// This contract is the ERC-8004 client. The registry itself only blocks the agent's owner and operators
/// from giving feedback; the payment requirement and the checkout fee are what make owner self-reviews
/// (through fresh wallets) cost money.
contract ScorePublisher is ZamaBscConfig {
    string public constant TAG1 = "verified-spend";
    string public constant TAG2 = "fhe-band-v1";
    uint8 public constant MIN_K = 2;
    uint8 public constant MAX_K = 10;

    ReviewBook public immutable reviewBook;
    IERC8004ReputationRegistry public immutable reputationRegistry;
    address public immutable identityRegistry;
    uint32 public immutable minRealReviews;
    uint256 public immutable publishEvery;

    /// @notice reviewCount at the last requestPublish (the "last published" mark).
    mapping(uint256 agentId => uint256) public lastPublishedCount;
    /// @notice This contract's live (unrevoked) ERC-8004 feedback index for the agent; 0 = none.
    mapping(uint256 agentId => uint64) public liveFeedbackIndex;
    /// @notice The last band posted to ERC-8004 (0 = never posted).
    mapping(uint256 agentId => uint8) public publishedBand;

    mapping(uint256 agentId => euint8) private _pendingBand;
    mapping(uint256 agentId => uint256) private _pendingReviewCount;

    event PublishRequested(uint256 indexed agentId, bytes32 bandHandle, uint256 reviewCount);
    event InsufficientData(uint256 indexed agentId, uint256 reviewCount);
    event BandPublished(uint256 indexed agentId, uint8 band, uint64 feedbackIndex, uint64 revokedIndex);

    error ZeroAddress();
    error ZeroPublishEvery();
    error NotEnoughNewReviews(uint256 agentId, uint256 newReviews, uint256 required);
    error NoPendingPublish(uint256 agentId);
    error BandOutOfRange(uint8 band);

    constructor(
        ReviewBook reviewBook_,
        IERC8004ReputationRegistry reputationRegistry_,
        address identityRegistry_,
        uint32 minRealReviews_,
        uint256 publishEvery_
    ) {
        if (
            address(reviewBook_) == address(0) ||
            address(reputationRegistry_) == address(0) ||
            identityRegistry_ == address(0)
        ) revert ZeroAddress();
        if (publishEvery_ == 0) revert ZeroPublishEvery();
        reviewBook = reviewBook_;
        reputationRegistry = reputationRegistry_;
        identityRegistry = identityRegistry_;
        minRealReviews = minRealReviews_;
        publishEvery = publishEvery_;
    }

    /// @notice Computes the encrypted band and makes only the band publicly decryptable. Anyone may call.
    /// A new request replaces an unfinalized one (its proof then no longer matches the pending handle).
    function requestPublish(uint256 agentId) external returns (bytes32 bandHandle) {
        uint256 count = reviewBook.reviewCount(agentId);
        uint256 fresh = count - lastPublishedCount[agentId];
        if (fresh < publishEvery) revert NotEnoughNewReviews(agentId, fresh, publishEvery);
        lastPublishedCount[agentId] = count;

        euint64 weightedSum = reviewBook.weightedSumOf(agentId);
        euint64 totalWeight = reviewBook.totalWeightOf(agentId);
        euint32 realPayerCount = reviewBook.realPayerCountOf(agentId);

        // average >= k/2 stars  <=>  weightedSum * 2 >= totalWeight * k   (totalWeight > 0)
        euint64 twiceSum = FHE.mul(weightedSum, uint64(2));
        euint8[] memory hits = new euint8[](MAX_K - MIN_K + 1);
        for (uint8 k = MIN_K; k <= MAX_K; k++) {
            hits[k - MIN_K] = FHE.asEuint8(FHE.ge(twiceSum, FHE.mul(totalWeight, uint64(k))));
        }
        ebool enoughReal = FHE.ge(realPayerCount, minRealReviews);
        euint8 band = FHE.select(enoughReal, FHE.sum(hits), FHE.asEuint8(0));

        FHE.allowThis(band);
        FHE.makePubliclyDecryptable(band);
        _pendingBand[agentId] = band;
        _pendingReviewCount[agentId] = count;

        bandHandle = FHE.toBytes32(band);
        emit PublishRequested(agentId, bandHandle, count);
    }

    /// @notice Verifies the public decryption of the pending band and posts it. Anyone may call.
    function finalizePublish(uint256 agentId, uint8 cleartextBand, bytes calldata decryptionProof) external {
        euint8 pending = _pendingBand[agentId];
        if (!FHE.isInitialized(pending)) revert NoPendingPublish(agentId);

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(pending);
        // Reverts unless the KMS signed exactly this (handle, cleartext) pair.
        FHE.checkSignatures(handles, abi.encode(cleartextBand), decryptionProof);

        // checkSignatures does not stop replays: clearing the pending handle does.
        _pendingBand[agentId] = euint8.wrap(bytes32(0));
        uint256 count = _pendingReviewCount[agentId];
        delete _pendingReviewCount[agentId];

        if (cleartextBand == 0) {
            emit InsufficientData(agentId, count);
            return;
        }
        if (cleartextBand > MAX_K - MIN_K + 1) revert BandOutOfRange(cleartextBand);

        uint64 previous = liveFeedbackIndex[agentId];
        if (previous != 0) reputationRegistry.revokeFeedback(agentId, previous);

        (string memory uri, bytes32 hash) = BandFeedbackFile.build(
            identityRegistry,
            agentId,
            address(this),
            cleartextBand,
            count,
            TAG1,
            TAG2
        );
        reputationRegistry.giveFeedback(
            agentId,
            int128(int256(BandFeedbackFile.lowerEdge(cleartextBand))),
            BandFeedbackFile.VALUE_DECIMALS,
            TAG1,
            TAG2,
            "",
            uri,
            hash
        );
        uint64 index = reputationRegistry.getLastIndex(agentId, address(this));
        liveFeedbackIndex[agentId] = index;
        publishedBand[agentId] = cleartextBand;
        emit BandPublished(agentId, cleartextBand, index, previous);
    }

    /// @notice The pending band handle (zero when none). Publicly decryptable once requested.
    function pendingBandOf(uint256 agentId) external view returns (euint8) {
        return _pendingBand[agentId];
    }
}
