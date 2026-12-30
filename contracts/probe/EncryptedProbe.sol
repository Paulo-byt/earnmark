// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {FHE, ebool, euint8, euint64, externalEuint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaBscConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @notice The subset of the deployed ERC-8004 ReputationRegistry (v2.0.0) that the probe calls.
/// Signatures checked against the verified source on BSC testnet (implementation
/// 0x16e0FA7f7C56B9a767E34B192B51f921BE31dA34 behind proxy 0x8004B663056A597Dffe9eCcC1965A193B7388713).
interface IERC8004ReputationRegistry {
    function giveFeedback(
        uint256 agentId,
        int128 value,
        uint8 valueDecimals,
        string calldata tag1,
        string calldata tag2,
        string calldata endpoint,
        string calldata feedbackURI,
        bytes32 feedbackHash
    ) external;

    function getLastIndex(uint256 agentId, address clientAddress) external view returns (uint64);
}

/// @title EncryptedProbe (Phase 0)
/// @notice Proves the end-to-end chain on BSC testnet:
///         encrypted inputs -> FHE comparison -> public decryption with a KMS proof -> ERC-8004 feedback.
///         `band = select(a >= b, 1, 0)` mirrors how the product will bucket a score without division.
/// @dev One round at a time: Submitted -> Finalized -> Posted. A new round may start once the previous
///      one is Posted, so a failed off-chain step can be retried without resubmitting.
contract EncryptedProbe is ZamaBscConfig {
    enum Stage {
        Empty,
        Submitted,
        Finalized,
        Posted
    }

    string public constant TAG1 = "verified-spend";
    string public constant TAG2 = "phase0-probe";

    IERC8004ReputationRegistry public immutable reputationRegistry;
    address public immutable owner;

    Stage public stage;
    uint256 public round;
    address public submitter;
    uint8 public clearBand;

    euint64 private _a;
    euint64 private _b;
    euint8 private _band;

    event Submitted(uint256 indexed round, address indexed submitter, bytes32 bandHandle);
    event BandFinalized(uint256 indexed round, uint8 band);
    event PostedToRegistry(uint256 indexed round, uint256 indexed agentId, uint8 band, uint64 feedbackIndex);

    error NotOwner();
    error WrongStage(Stage expected, Stage actual);
    error ZeroAddress();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor(address reputationRegistry_) {
        if (reputationRegistry_ == address(0)) revert ZeroAddress();
        reputationRegistry = IERC8004ReputationRegistry(reputationRegistry_);
        owner = msg.sender;
    }

    /// @notice Store two encrypted amounts and compute the encrypted band.
    /// @param aInput encrypted `a`, created by the client for this contract and msg.sender
    /// @param bInput encrypted `b`, from the same encryption call (one shared proof)
    /// @param inputProof the proof returned by the encryption call
    function submit(externalEuint64 aInput, externalEuint64 bInput, bytes calldata inputProof) external {
        if (stage != Stage.Empty && stage != Stage.Posted) revert WrongStage(Stage.Posted, stage);

        euint64 a = FHE.fromExternal(aInput, inputProof);
        euint64 b = FHE.fromExternal(bInput, inputProof);

        ebool aGteB = FHE.ge(a, b);
        euint8 band = FHE.select(aGteB, FHE.asEuint8(1), FHE.asEuint8(0));

        // ACL: the contract keeps access to everything it stores; only the submitter may
        // user-decrypt their own inputs; only the band is made publicly decryptable.
        FHE.allowThis(a);
        FHE.allow(a, msg.sender);
        FHE.allowThis(b);
        FHE.allow(b, msg.sender);
        FHE.allowThis(band);
        FHE.makePubliclyDecryptable(band);

        _a = a;
        _b = b;
        _band = band;
        submitter = msg.sender;
        clearBand = 0;
        stage = Stage.Submitted;
        round += 1;

        emit Submitted(round, msg.sender, FHE.toBytes32(band));
    }

    /// @notice Accept the public decryption of the stored band, checked against the KMS signatures.
    /// @dev Checks the proof against the STORED handle, never one the caller passes, and advances the
    ///      stage so the same proof cannot be replayed.
    function finalize(uint8 cleartext, bytes calldata decryptionProof) external {
        if (stage != Stage.Submitted) revert WrongStage(Stage.Submitted, stage);

        bytes32[] memory handles = new bytes32[](1);
        handles[0] = FHE.toBytes32(_band);
        FHE.checkSignatures(handles, abi.encode(cleartext), decryptionProof);

        clearBand = cleartext;
        stage = Stage.Finalized;
        emit BandFinalized(round, cleartext);
    }

    /// @notice Post the verified band to the ERC-8004 ReputationRegistry. This contract is the client.
    /// @dev value = band (0 or 1) with valueDecimals = 0. The registry reverts if this contract is the
    ///      agent's owner or operator, or if the agent does not exist.
    function postToRegistry(uint256 agentId) external onlyOwner {
        if (stage != Stage.Finalized) revert WrongStage(Stage.Finalized, stage);
        stage = Stage.Posted;

        uint8 band = clearBand;
        reputationRegistry.giveFeedback(agentId, int128(uint128(band)), 0, TAG1, TAG2, "", "", bytes32(0));
        uint64 feedbackIndex = reputationRegistry.getLastIndex(agentId, address(this));
        emit PostedToRegistry(round, agentId, band, feedbackIndex);
    }

    function getA() external view returns (euint64) {
        return _a;
    }

    function getB() external view returns (euint64) {
        return _b;
    }

    function getBand() external view returns (euint8) {
        return _band;
    }
}
