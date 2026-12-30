# ERC-8004 on BSC testnet (chain 97): what is actually deployed

Checked on 30 Dec 2026 with read-only calls (`npm run bsc:check-registries`), Sourcify, and the
source in [erc-8004/erc-8004-contracts](https://github.com/erc-8004/erc-8004-contracts) (commit
`b9e466c`, 15 Aug 2026). Spec compared: [EIP-8004](https://eips.ethereum.org/EIPS/eip-8004),
`ethereum/ERCs` master, status **Draft**.

## Contracts

| Registry           | Proxy (use this)                             | Implementation                               | `getVersion()` | Verified source                                                     |
| ------------------ | -------------------------------------------- | -------------------------------------------- | -------------- | ------------------------------------------------------------------- |
| IdentityRegistry   | `0x8004A818BFB912233c491871b3d84c89A494BD9e` | `0x7274e874CA62410a93Bd8bf61c69d8045E399c02` | `2.0.0`        | Sourcify exact match, `IdentityRegistryUpgradeable` (solc 0.8.24)   |
| ReputationRegistry | `0x8004B663056A597Dffe9eCcC1965A193B7388713` | `0x16e0FA7f7C56B9a767E34B192B51f921BE31dA34` | `2.0.0`        | Sourcify exact match, `ReputationRegistryUpgradeable` (solc 0.8.24) |

- Both are ERC-1967 UUPS proxies (130 bytes of code). The implementation is read from slot
  `0x3608…2bbc`.
- The verified implementation source is the same as `contracts/*Upgradeable.sol` on GitHub `main`.
  The only difference is a byte-order mark at the top of the file.
- `ReputationRegistry.getIdentityRegistry()` returns `0x8004A818…4BD9e`.
- Both proxies are owned by the contract `0x1611E27BE13feb93242Bf57914872eA63f9E64DC`, which can
  upgrade them. Our code relies on the 2.0.0 behaviour described below.
- The ERC-721 collection is named `AgentIdentity` and its symbol is `AGENT`.

## Signatures we rely on (present in the deployed bytecode)

Each selector below was found in the implementation's dispatcher.

IdentityRegistry

```solidity
function register() external returns (uint256 agentId);                        // 0x1aa3a008
function register(string agentURI) external returns (uint256 agentId);         // 0xf2c298be  <- used
function register(string agentURI, (string metadataKey, bytes metadataValue)[] metadata)
    external returns (uint256 agentId);                                        // 0x8ea42286
function setAgentURI(uint256 agentId, string newURI) external;                 // 0x0af28bd3
function tokenURI(uint256 agentId) external view returns (string);             // 0xc87b56dd
function ownerOf(uint256 agentId) external view returns (address);             // 0x6352211e
function getMetadata(uint256 agentId, string metadataKey) external view returns (bytes);
function setMetadata(uint256 agentId, string metadataKey, bytes metadataValue) external;
function getAgentWallet(uint256 agentId) external view returns (address);      // 0x00339509
function setAgentWallet(uint256 agentId, address newWallet, uint256 deadline, bytes signature) external;
function unsetAgentWallet(uint256 agentId) external;
function isAuthorizedOrOwner(address spender, uint256 agentId) external view returns (bool); // not in the spec
event Registered(uint256 indexed agentId, string agentURI, address indexed owner);
event MetadataSet(uint256 indexed agentId, string indexed indexedMetadataKey, string metadataKey, bytes metadataValue);
event URIUpdated(uint256 indexed agentId, string newURI, address indexed updatedBy);
```

ReputationRegistry

```solidity
function giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals, string tag1, string tag2,
    string endpoint, string feedbackURI, bytes32 feedbackHash) external;      // 0x3c036a7e  <- used
function revokeFeedback(uint256 agentId, uint64 feedbackIndex) external;      // 0x4ab3ca99
function appendResponse(uint256 agentId, address clientAddress, uint64 feedbackIndex,
    string responseURI, bytes32 responseHash) external;                       // 0xc2349ab2
function getLastIndex(uint256 agentId, address clientAddress) external view returns (uint64);   // used
function readFeedback(uint256 agentId, address clientAddress, uint64 feedbackIndex) external view
    returns (int128 value, uint8 valueDecimals, string tag1, string tag2, bool isRevoked);      // used
function getSummary(uint256 agentId, address[] clientAddresses, string tag1, string tag2) external view
    returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals);                    // used
function readAllFeedback(uint256 agentId, address[] clientAddresses, string tag1, string tag2, bool includeRevoked)
    external view returns (address[] clients, uint64[] feedbackIndexes, int128[] values,
    uint8[] valueDecimals, string[] tag1s, string[] tag2s, bool[] revokedStatuses);
function getResponseCount(uint256 agentId, address clientAddress, uint64 feedbackIndex, address[] responders)
    external view returns (uint64);
function getClients(uint256 agentId) external view returns (address[]);
function getIdentityRegistry() external view returns (address);
event NewFeedback(uint256 indexed agentId, address indexed clientAddress, uint64 feedbackIndex,
    int128 value, uint8 valueDecimals, string indexed indexedTag1, string tag1, string tag2,
    string endpoint, string feedbackURI, bytes32 feedbackHash);
event FeedbackRevoked(uint256 indexed agentId, address indexed clientAddress, uint64 indexed feedbackIndex);
event ResponseAppended(uint256 indexed agentId, address indexed clientAddress, uint64 feedbackIndex,
    address indexed responder, string responseURI, bytes32 responseHash);
```

The selector for an older draft shape, `giveFeedback(uint256,uint8,bytes32,bytes32,string,bytes32,bytes)`,
is not present. Old tutorials that use a `uint8 score` plus a `feedbackAuth` signature do not
apply to this deployment.

## Differences between the spec and the deployed code

The ABI matches the EIP draft exactly. These differences are in behaviour the spec does not pin down:

1. **agentIds start at 0 and are sequential** (`_lastId++`). On 30 Dec 2026 the next id was 3523.
   It is stored as the first field at ERC-7201 slot
   `0xa040f782729de4970518741823ec1276cbcd41a0c7493f62d173341566a04e00`.
   `register-agent` reads it to predict the id.
2. **`register` uses `_safeMint`.** A contract that registers must implement `onERC721Received`.
   We register from an EOA.
3. **The self-feedback check is `isAuthorizedOrOwner(msg.sender, agentId)`.** It covers the owner,
   `approve`d addresses and `setApprovalForAll` operators, and reverts with
   `"Self-feedback not allowed"`. It does not stop a contract the owner deployed. Our probe was
   deployed by the agent's owner and can still post feedback.
   **This matters for the product:** ERC-8004 alone does not stop self-reviews. Our payment-gating
   and the 2% fee have to.
4. **An unknown agentId** makes `giveFeedback` revert with `ERC721NonexistentToken` (from `ownerOf`).
5. **Value bound:** `|value| <= 1e38` (`"value too large"`) and `valueDecimals <= 18`
   (`"too many decimals"`).
6. **What is stored:** `value`, `valueDecimals`, `tag1`, `tag2` and `isRevoked`. `endpoint`,
   `feedbackURI` and `feedbackHash` are only emitted in `NewFeedback`. This matches the spec.
7. **`NewFeedback` carries `tag1` twice:** once as an indexed topic (`keccak256(tag1)`) and once as
   plain data.
8. **Feedback indexes are 1-based per (agentId, client).** `readFeedback(…, 0)` reverts with
   `"index must be > 0"`.
9. **`readAllFeedback` with an empty client list falls back to every client**
   (`_clients[agentId]`). `getSummary` does not; see below.
10. **`isAuthorizedOrOwner`** is an extra public view that the spec does not define.

## How `getSummary` client filtering works

```text
getSummary(agentId, clientAddresses, tag1, tag2)
```

- `clientAddresses` **must be non-empty**: an empty list reverts with `"clientAddresses required"`.
  The registry never averages "everyone": the caller chooses whose feedback counts. The spec gives
  sybil resistance as the reason.
- For each listed client, it loops over that client's feedback for the agent, from index 1 to
  `getLastIndex`, and skips:
  - revoked entries;
  - entries whose `tag1` differs, when `tag1` is not `""`;
  - entries whose `tag2` differs, when `tag2` is not `""`. Matching is exact, by `keccak256`.
    `""` means no filter.
- Every kept value is scaled to 18 decimals, summed and divided by `count` (integer division,
  truncated). The average is then returned at the **most frequent** `valueDecimals` among the kept
  entries (`summaryValueDecimals`). On a tie, the lower number of decimals wins.
- It returns `(count, summaryValue, summaryValueDecimals)`, and `(0, 0, 0)` if nothing matches.
- Cost grows with the number of feedback entries per client. It is a `view`, so callers pay nothing,
  but a very active client could hit an RPC's `eth_call` gas cap.

**What this means for Verified-Spend reviews:** if the product contract is the only client posting
our verified bands, then `getSummary(agentId, [productContract], "verified-spend", "")` returns only
payment-verified, spend-weighted scores. Anyone else can post plain feedback (see the sybil estimate
in `docs/gas-log.md`), but it never enters that filtered summary. In Phase 0 the probe contract plays
that role:

```text
getSummary(agentId, [probe], "verified-spend", "phase0-probe")
```

See the real read-back in `docs/PHASE0_REPORT.md`.
