// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

/// @notice TEST ONLY. Mirrors the giveFeedback / readFeedback / getLastIndex behaviour of the deployed
/// ERC-8004 ReputationRegistry v2.0.0 (erc-8004-contracts, ReputationRegistryUpgradeable.sol):
/// same signatures, same NewFeedback event, same checks (valueDecimals <= 18, |value| <= 1e38,
/// no feedback from the agent's owner, unknown agent reverts), 1-indexed feedback per client.
/// The identity registry is replaced by a simple agentId => owner map.
contract MockReputationRegistry {
    int128 private constant MAX_ABS_VALUE = 1e38;

    struct Feedback {
        int128 value;
        uint8 valueDecimals;
        bool isRevoked;
        string tag1;
        string tag2;
    }

    event NewFeedback(
        uint256 indexed agentId,
        address indexed clientAddress,
        uint64 feedbackIndex,
        int128 value,
        uint8 valueDecimals,
        string indexed indexedTag1,
        string tag1,
        string tag2,
        string endpoint,
        string feedbackURI,
        bytes32 feedbackHash
    );

    error UnknownAgent(uint256 agentId);

    mapping(uint256 => address) public agentOwner;
    mapping(uint256 => mapping(address => mapping(uint64 => Feedback))) private _feedback;
    mapping(uint256 => mapping(address => uint64)) private _lastIndex;

    function setAgentOwner(uint256 agentId, address owner_) external {
        agentOwner[agentId] = owner_;
    }

    function giveFeedback(
        uint256 agentId,
        int128 value,
        uint8 valueDecimals,
        string memory tag1,
        string memory tag2,
        string memory endpoint,
        string memory feedbackURI,
        bytes32 feedbackHash
    ) external {
        // `memory` (not `calldata`) keeps the same ABI and avoids "stack too deep" without viaIR.
        require(valueDecimals <= 18, "too many decimals");
        require(value >= -MAX_ABS_VALUE && value <= MAX_ABS_VALUE, "value too large");
        address owner_ = agentOwner[agentId];
        if (owner_ == address(0)) revert UnknownAgent(agentId);
        require(msg.sender != owner_, "Self-feedback not allowed");

        uint64 currentIndex = ++_lastIndex[agentId][msg.sender];
        _feedback[agentId][msg.sender][currentIndex] = Feedback(value, valueDecimals, false, tag1, tag2);
        emit NewFeedback(agentId, msg.sender, currentIndex, value, valueDecimals, tag1, tag1, tag2, endpoint, feedbackURI, feedbackHash);
    }

    function getLastIndex(uint256 agentId, address clientAddress) external view returns (uint64) {
        return _lastIndex[agentId][clientAddress];
    }

    function readFeedback(uint256 agentId, address clientAddress, uint64 feedbackIndex)
        external
        view
        returns (int128 value, uint8 valueDecimals, string memory tag1, string memory tag2, bool isRevoked)
    {
        require(feedbackIndex > 0, "index must be > 0");
        require(feedbackIndex <= _lastIndex[agentId][clientAddress], "index out of bounds");
        Feedback storage f = _feedback[agentId][clientAddress][feedbackIndex];
        return (f.value, f.valueDecimals, f.tag1, f.tag2, f.isRevoked);
    }
}
