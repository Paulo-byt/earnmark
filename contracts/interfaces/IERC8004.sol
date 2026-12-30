// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @notice The subset of the deployed ERC-8004 IdentityRegistry (v2.0.0) that this project calls.
/// Checked against the verified source on BSC testnet: proxy 0x8004A818BFB912233c491871b3d84c89A494BD9e,
/// implementation 0x7274e874CA62410a93Bd8bf61c69d8045E399c02 (IdentityRegistryUpgradeable).
interface IERC8004IdentityRegistry {
    /// @dev ERC-721 ownerOf. Reverts with ERC721NonexistentToken(agentId) for an unknown agent.
    function ownerOf(uint256 agentId) external view returns (address);

    /// @dev Returns `address(bytes20(metadata["agentWallet"]))`. Set to the registrant on register,
    /// cleared to empty bytes (so address(0)) on every transfer, settable only with the wallet's
    /// EIP-712/ERC-1271 signature. Does NOT revert for an unknown agent: it returns address(0).
    function getAgentWallet(uint256 agentId) external view returns (address);

    /// @dev True for the owner, an approved address or an operator. Reverts for an unknown agent.
    function isAuthorizedOrOwner(address spender, uint256 agentId) external view returns (bool);
}

/// @notice The subset of the deployed ERC-8004 ReputationRegistry (v2.0.0) that this project calls.
/// Checked against the verified source on BSC testnet: proxy 0x8004B663056A597Dffe9eCcC1965A193B7388713,
/// implementation 0x16e0FA7f7C56B9a767E34B192B51f921BE31dA34 (ReputationRegistryUpgradeable).
interface IERC8004ReputationRegistry {
    /// @dev Reverts "Self-feedback not allowed" when msg.sender is the agent's owner, approved address
    /// or operator. Stores value, valueDecimals, tag1, tag2; endpoint, feedbackURI and feedbackHash are
    /// only emitted. Feedback indexes are 1-based per (agentId, msg.sender).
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

    /// @dev Marks msg.sender's own entry as revoked. Does not reuse or lower the index counter.
    /// Reverts "index must be > 0", "index out of bounds" or "Already revoked".
    function revokeFeedback(uint256 agentId, uint64 feedbackIndex) external;

    function getLastIndex(uint256 agentId, address clientAddress) external view returns (uint64);
}
