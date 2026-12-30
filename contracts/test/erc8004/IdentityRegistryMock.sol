// SPDX-License-Identifier: MIT
pragma solidity ^0.8.27;

import {ERC721} from "@openzeppelin/contracts/token/ERC721/ERC721.sol";

/// @notice TEST ONLY. The ERC-8004 IdentityRegistry v2.0.0 as deployed on BSC testnet
/// (implementation 0x7274e874CA62410a93Bd8bf61c69d8045E399c02), reduced to what this project touches and
/// without the proxy/upgrade code. Kept identical: sequential ids from 0, `_safeMint`, agentWallet set to
/// the registrant on register, agentWallet cleared on every transfer, `getAgentWallet` returning
/// address(bytes20(metadata)) (address(0) when empty, no revert for unknown agents), and
/// `isAuthorizedOrOwner` reverting for unknown agents.
/// Differs: `setAgentWalletForTest` replaces `setAgentWallet`, which needs an EIP-712/ERC-1271 signature.
contract IdentityRegistryMock is ERC721 {
    uint256 private _lastId;
    mapping(uint256 => mapping(string => bytes)) private _metadata;

    event Registered(uint256 indexed agentId, string agentURI, address indexed owner);
    event MetadataSet(uint256 indexed agentId, string indexed indexedMetadataKey, string metadataKey, bytes metadataValue);

    constructor() ERC721("AgentIdentity", "AGENT") {}

    function register() external returns (uint256 agentId) {
        agentId = _lastId++;
        _metadata[agentId]["agentWallet"] = abi.encodePacked(msg.sender);
        _safeMint(msg.sender, agentId);
        emit Registered(agentId, "", msg.sender);
        emit MetadataSet(agentId, "agentWallet", "agentWallet", abi.encodePacked(msg.sender));
    }

    function getMetadata(uint256 agentId, string memory metadataKey) external view returns (bytes memory) {
        return _metadata[agentId][metadataKey];
    }

    function getAgentWallet(uint256 agentId) external view returns (address) {
        bytes memory walletData = _metadata[agentId]["agentWallet"];
        return address(bytes20(walletData));
    }

    /// TEST ONLY stand-in for the deployed `setAgentWallet(agentId, newWallet, deadline, signature)`.
    function setAgentWalletForTest(uint256 agentId, address newWallet) external {
        address owner = ownerOf(agentId);
        require(msg.sender == owner || isApprovedForAll(owner, msg.sender) || msg.sender == getApproved(agentId), "Not authorized");
        require(newWallet != address(0), "bad wallet");
        _metadata[agentId]["agentWallet"] = abi.encodePacked(newWallet);
        emit MetadataSet(agentId, "agentWallet", "agentWallet", abi.encodePacked(newWallet));
    }

    function unsetAgentWallet(uint256 agentId) external {
        address owner = ownerOf(agentId);
        require(msg.sender == owner || isApprovedForAll(owner, msg.sender) || msg.sender == getApproved(agentId), "Not authorized");
        _metadata[agentId]["agentWallet"] = "";
        emit MetadataSet(agentId, "agentWallet", "agentWallet", "");
    }

    /// Same as deployed: clear agentWallet on transfer (not on mint).
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        address from = _ownerOf(tokenId);
        if (from != address(0) && to != address(0)) {
            _metadata[tokenId]["agentWallet"] = "";
            emit MetadataSet(tokenId, "agentWallet", "agentWallet", "");
        }
        return super._update(to, tokenId, auth);
    }

    function isAuthorizedOrOwner(address spender, uint256 agentId) external view returns (bool) {
        address owner = ownerOf(agentId);
        return _isAuthorized(owner, spender, agentId);
    }
}
