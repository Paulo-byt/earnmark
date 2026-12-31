# Phase 0 report: Earnmark (then named Verified-Spend Agent Reviews)

BNB Privacy Hackathon, Zama track. BSC testnet (chain 97). Completed 30 Dec 2026.

**Goal:** prove the risky chain end to end on BSC testnet:

1. encrypt input
2. compute on encrypted values in a contract
3. publicly decrypt one result with Zama's proof
4. post it to the ERC-8004 Reputation Registry

**Result:** all four steps worked on BSC testnet on the first run. All six gate items pass (see the
checklist at the end).

## What was built

| Path                                        | What it is                                                                                                                                                                                                      |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| (whole project)                             | Created from [zama-ai/fhevm-hardhat-template](https://github.com/zama-ai/fhevm-hardhat-template) at commit `6243e61`: Hardhat 3, viem, `node:test`, `@fhevm/hardhat-plugin-v3` 0.14.1, `@fhevm/solidity` 0.14.9 |
| `hardhat.config.ts`                         | Adds a `bscTestnet` network (chain 97). Keys come from `.env` through `dotenv`. Mock FHEVM mode is kept for tests.                                                                                              |
| `contracts/probe/EncryptedProbe.sol`        | The probe. Inherits `ZamaBscConfig`.                                                                                                                                                                            |
| `contracts/test/MockReputationRegistry.sol` | A test-only copy of the deployed ERC-8004 `giveFeedback`/`readFeedback`/`getLastIndex` behaviour                                                                                                                |
| `test/EncryptedProbe.ts`                    | 32 mock-mode tests                                                                                                                                                                                              |
| `scripts/bsc/*.ts`                          | Testnet scripts: `deploy-probe`, `register-agent`, `probe-run`, `read-registry`, `estimate-extras`, `check-registries`, `check-cusdc`                                                                           |
| `scripts/env-check.ts`                      | Confirms the key is set without printing it                                                                                                                                                                     |
| `scripts/mock-gas.ts`                       | Measures gas in mock mode                                                                                                                                                                                       |
| `deployments/bscTestnet.json`               | Every testnet address, transaction, gas figure and run                                                                                                                                                          |
| `docs/notes/erc8004-on-bsc-testnet.md`      | The deployed ERC-8004 signatures, events, spec differences, and how `getSummary` filtering works                                                                                                                |
| `docs/notes/cusdc-route.md`                 | The test cUSDC route (confirmed) and a fallback own-token plan                                                                                                                                                  |
| `docs/gas-log.md`                           | Real gas and cost of every transaction, plus the estimates for Phase 1                                                                                                                                          |
| `docs/agent-registration.json`              | A readable copy of the demo agent's on-chain registration file                                                                                                                                                  |

The off-chain client is the Zama SDK `@zama-fhe/sdk` 3.10.0 (Node transport `node()`, preset
`bscTestnet`, relayer `https://relayer.testnet.zama.org`, no API key on testnet).

### How the probe works

The probe moves through one round at a time: `Empty → Submitted → Finalized → Posted`. A new round
can start after `Posted`.

1. `submit(aInput, bInput, inputProof)`:
   - imports both `euint64` inputs (one shared proof);
   - computes `aGteB = FHE.ge(a, b)` and `band = FHE.select(aGteB, 1, 0)` as `euint8`;
   - ACL: `allowThis` on a, b and band. `allow(a, msg.sender)` and `allow(b, msg.sender)` only. Only
     `band` gets `makePubliclyDecryptable`.
2. `finalize(uint8 cleartext, bytes decryptionProof)`:
   - calls `FHE.checkSignatures([storedBandHandle], abi.encode(cleartext), proof)`. It uses the
     **stored** handle, never one passed in by the caller;
   - stores the clear band, moves to the next stage (so the proof cannot be replayed) and emits
     `BandFinalized`.
3. `postToRegistry(agentId)`, owner only:
   - calls `giveFeedback(agentId, int128(band), 0, "verified-spend", "phase0-probe", "", "", 0x0)`
     on `0x8004B663…8713`. The probe contract itself is the feedback client;
   - emits `PostedToRegistry` with the registry's `feedbackIndex`.

## Tests (mock mode)

`npm test` gives **35 passing, 0 failing**: 32 `EncryptedProbe` tests plus the template's 3
`FHECounter` tests. Final run on 30 Dec 2026.

| Group                     | Tests | What is covered                                                                                                                                                                                                                                                                                       |
| ------------------------- | ----: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Deployment                |     2 | owner and registry set; zero registry address rejected                                                                                                                                                                                                                                                |
| Input encryption          |     3 | a and b stored and user-decryptable by the submitter; an input proof made for another user is rejected (`InvalidSigner`); no second submit while a round is open                                                                                                                                      |
| ACL                       |     3 | an outsider cannot user-decrypt a or b; a and b are not publicly decryptable but the band is; a second submitter gets access to their own inputs only                                                                                                                                                 |
| Comparison                |    11 | equal, greater and smaller; 0/0, 0/1, 1/0; max/max, max/max−1, max−1/max, 0/max, max/0 (max = 2^64−1)                                                                                                                                                                                                 |
| Public decrypt + finalize |     6 | genuine proof accepted and `BandFinalized` emitted; forged cleartext rejected (`KMSInvalidSigner`); empty proof rejected (`EmptyDecryptionProof`); corrupted proof rejected; a valid proof for a _different_ handle rejected; finalize before submit and replayed finalize rejected (`WrongStage`)    |
| postToRegistry            |     7 | band 1 and band 0 posted and read back with the right tags; owner only; no post before finalize and no double post; a registry revert (unknown agent) rolls back and leaves the round `Finalized`; the registry refuses feedback when the probe owns the agent; a second round gets `feedbackIndex` 2 |

Mock mode limits: the mock signs real KMS-style signatures and the host contracts check them, so
proof rejection is tested for real. But the mock computes in cleartext. Ciphertext computation,
relayer latency and testnet gas were only proven by the testnet run below.

## Testnet run (BSC testnet, 30 Dec 2026)

- Deployer and agent owner: `0x2C10309b391779D764e620e2eec2F0E8609ffA30`
- Probe: [`0x5b1658e83c61a05dc39da41f20851801634f0b74`](https://testnet.bscscan.com/address/0x5b1658e83c61a05dc39da41f20851801634f0b74)
- Demo agent: **agentId 3523**, "Demo Trading Agent", in IdentityRegistry `0x8004A818…4BD9e`

| #   | Step                                              | Transaction                                                                                                                                                             |     Block |           Gas |             tBNB |
| --- | ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------: | ------------: | ---------------: |
| 1   | Deploy EncryptedProbe                             | [0x9330fc123c014ba93741d6d7c815be9d62e414d71069f9441f3a3215aa815f67](https://testnet.bscscan.com/tx/0x9330fc123c014ba93741d6d7c815be9d62e414d71069f9441f3a3215aa815f67) | 151536607 |     2,025,612 |     0.0002025612 |
| 2   | Register agent 3523                               | [0x675cd516d61afcc42cd9dead13042d3b89469b0b515b4bdc3324f83377f0183c](https://testnet.bscscan.com/tx/0x675cd516d61afcc42cd9dead13042d3b89469b0b515b4bdc3324f83377f0183c) | 151536663 |       592,224 |     0.0000592224 |
| 3   | `submit`: encrypted a=1500, b=1000                | [0x2f44bfaf74ff0599d15a8e2d980c9ea68cfc88a5560d8a27864a69ec6999c9d6](https://testnet.bscscan.com/tx/0x2f44bfaf74ff0599d15a8e2d980c9ea68cfc88a5560d8a27864a69ec6999c9d6) | 151536816 |       648,300 |     0.0000648300 |
| 4   | `finalize(1, proof)`: KMS proof accepted on chain | [0x8dae4a654aca453703dc53a92ddfc0157c5a211d966f7ccf370d5dc53dd1ef27](https://testnet.bscscan.com/tx/0x8dae4a654aca453703dc53a92ddfc0157c5a211d966f7ccf370d5dc53dd1ef27) | 151536837 |       389,569 |     0.0000389569 |
| 5   | `postToRegistry(3523)` → `giveFeedback`           | [0x88656c7495a15fb24aa753e0b305c269dfbdc4d69aa081d66d7e75f4549d6955](https://testnet.bscscan.com/tx/0x88656c7495a15fb24aa753e0b305c269dfbdc4d69aa081d66d7e75f4549d6955) | 151536842 |       227,803 |     0.0000227803 |
|     | **Total**                                         |                                                                                                                                                                         |           | **3,883,508** | **0.0003883508** |

Off-chain parts of the run:

- The relayer encrypted a and b in 19.3 s.
- The band handle was `0x540029281054251066f3fd620af5bb4f2395fded2dff00000000000000610200`.
- Public decryption returned **band = 1** (1500 ≥ 1000) with a 489-byte KMS proof on the first try.
- The submitter's user-decryption of `a` returned **1500**: the ACL works on the real network,
  gaslessly.

Read-back (`npm run bsc:read-registry`), verbatim:

```text
ReputationRegistry 0x8004B663056A597Dffe9eCcC1965A193B7388713
agentId 3523  (owner 0x2C10309b391779D764e620e2eec2F0E8609ffA30)
agentURI decodes to "Demo Trading Agent", registrations [{"agentId":3523,"agentRegistry":"eip155:97:0x8004A818BFB912233c491871b3d84c89A494BD9e"}]
client filter = probe 0x5b1658e83c61a05dc39da41f20851801634f0b74
  https://testnet.bscscan.com/address/0x5b1658e83c61a05dc39da41f20851801634f0b74

getSummary(agentId, [probe], "verified-spend", "phase0-probe") -> count 1, summaryValue 1, decimals 0
getSummary(agentId, [probe], "", "")                          -> count 1, summaryValue 1, decimals 0
getLastIndex(agentId, probe) -> 1
readFeedback(agentId, probe, 1) -> value 1, valueDecimals 0, tag1 "verified-spend", tag2 "phase0-probe", isRevoked false
getClients(agentId) -> [0x5b1658E83c61a05Dc39DA41f20851801634F0b74]
NewFeedback in block 151536842: agentId 3523, client 0x5b1658E83c61a05Dc39DA41f20851801634F0b74, index 1, value 1, decimals 0, tag1 "verified-spend", tag2 "phase0-probe"
```

### Where the agent registration file is hosted, and why

It is on chain. The `agentURI` is a 613-byte `data:application/json;base64,…` URI holding the
registration file. EIP-8004 recommends exactly this form for fully on-chain files.

Why: nothing to host, no server or IPFS pin to keep alive, it cannot change behind our back, and it
needed only the one `register` transaction. `npm run bsc:read-registry` decodes it from `tokenURI`.

The file's `registrations` entry must contain its own agentId. The script predicted the id (3523)
from the registry's storage before registering, and the `Registered` event confirmed it.

## Problems and how they were solved

1. **Your prompt said "Zama's relayer SDK", but the docs differ.** Zama's skills and SDK docs say
   `@zama-fhe/relayer-sdk` is deprecated in favour of `@zama-fhe/sdk`. Used `@zama-fhe/sdk` 3.10.0,
   which still goes through the Zama relayer.
2. **The template moved on.** It is now Hardhat 3 + viem + `node:test` and suggests Hardhat's
   encrypted keystore for keys. Kept the template's stack, but used `.env` for the key as you asked.
3. **Zama's BSC testnet docs list no RPC.** Used `https://bsc-testnet.bnbchain.org`, the RPC in the
   SDK's own `bscTestnet` preset. It can be overridden with `BSC_TESTNET_RPC_URL`.
4. **BscScan blocks automated reads (Cloudflare).** Confirmed the registries' and cUSDCMock's source
   through Sourcify (exact matches). Diffed the deployed source against GitHub: identical.
5. **The selector check falsely reported `getAgentWallet` missing.** solc stores a selector that
   starts with `00` as a 3-byte push. Fixed the check.
6. **The mock registry hit "stack too deep".** The upstream registry builds with `viaIR`. Switched
   the mock's string parameters to `memory`, which keeps the same ABI.
7. **Bad-proof reverts come from Zama's protocol contracts, not the probe.** They are `InvalidSigner`,
   `KMSInvalidSigner(address)` and `EmptyDecryptionProof`. The tests assert them by name or selector.
   Note: the probe's own `InvalidKMSSignatures` path is never reached, because `KMSVerifier` reverts
   first.
8. **Two viem copies** (template pin 2.55.19, SDK 2.58.16) broke type checks. Aligned the project to
   2.58.16, which the Hardhat plugin allows (`^2.55.19`). Tests re-run: 35 passing.
9. **The `probe-run` process did not exit** after `sdk.terminate()`: the SDK's Node worker threads
   stayed alive. All three transactions had already been mined and recorded. Stopped the process,
   and every script now exits explicitly when done (`scripts/lib/chain.ts`, `main()`).
10. **The cUSDC route's underlying token has no verified source.** Checked its bytecode selectors and
    dry-ran `mint` with `eth_call` from a fresh, unfunded address instead. See
    `docs/notes/cusdc-route.md`.
11. **The wallet held 0.02 tBNB, not the ~0.03 expected.** This was enough: the batch used 0.00039.

## Open risks for Phase 1

1. **ERC-8004 does not stop self-reviews by itself.** The registry rejects feedback only from the
   agent's owner and operators. This Phase 0 probe was deployed by the agent's owner and posted
   feedback to the owner's own agent without trouble. Payment-gating, the per-payer cap and the 2%
   fee in our checkout contract must carry this. Plain sybil feedback costs ~0.00002 tBNB per wallet
   (`docs/gas-log.md`). It is excluded only because consumers filter `getSummary` by our contract's
   address; make that filter the documented way to read the score.
2. **No encrypted division.** `FHE.div` needs a plaintext divisor, so a spend-weighted average cannot
   be computed on encrypted totals. Compute bands by comparison instead, as the probe does. For
   example, the band is 1 where `scoreSum ≥ k × weightSum`, using `FHE.mul` by a plaintext k, `ge`
   and `select`; several thresholds give several bands. Measure HCU per threshold. The limits are
   20M HCU per transaction and 5M depth (`docs/gas-log.md`).
3. **Privacy leakage from per-review posts.** Posting a band after every review lets observers
   difference consecutive bands and the timing of payments. Prefer revealing an aggregate band
   periodically or after N reviews, and keep the bands coarse.
4. **Overflow.** `euint64` arithmetic wraps. Cap per-payer spend (`FHE.min`) before weighting, and
   bound sums by design.
5. **cUSDCMock interop.** It was built with `@fhevm/solidity` 0.13.0, and we use 0.14.9. The ACL and
   executor are shared host contracts, so `allowTransient` + `confidentialTransferFrom` should work,
   but test it on testnet early. Remember from v0.14 that `fromExternal` no longer grants the caller
   transient access. Credit the _returned_ transfer handle, because an underfunded transfer moves an
   encrypted 0.
6. **External dependencies we do not control.**
   - The ERC-8004 proxies are upgradeable by `0x1611E27B…64DC`.
   - The Zama DAO can pause cUSDCMock.
   - The underlying USDCMock is unverified.
   - The shared testnet relayer is a single service: encryption took 19 s, and an outage would
     block a live demo.
   - The SDK checks the FHE key against Sepolia through a public RPC.
   - The public BSC RPC may rate-limit.

   Mitigation: record a demo video early, keep `--dry-run` checks in the runbook, and re-run
   `bsc:check-registries` and `bsc:check-cusdc` before demos.

7. **Mock gas is not testnet gas.** `submit` measured 1.01M in mock and 648k on testnet; `finalize`
   280k in mock and 390k on testnet. Always estimate on chain; the scripts already do.
8. **The probe is not a product contract.** Anyone may start a round, and only one round runs at a
   time. Phase 1 contracts need per-agent and per-payment state, reentrancy guards around token
   calls, and the checkout fee logic.
9. **Process hang in the SDK's Node transport.** It is worked around with an explicit exit. Keep it
   in mind for any long-running backend.

## Gate checklist

- [x] **Local tests pass in mock mode (count shown): PASS.**
      `npm test` gives 35 passing, 0 failing (32 probe + 3 template).
- [x] **Probe deployed on BSC testnet (address + link): PASS.**
      [`0x5b1658e83c61a05dc39da41f20851801634f0b74`](https://testnet.bscscan.com/address/0x5b1658e83c61a05dc39da41f20851801634f0b74),
      deploy transaction [0x9330fc12…5f67](https://testnet.bscscan.com/tx/0x9330fc123c014ba93741d6d7c815be9d62e414d71069f9441f3a3215aa815f67).
- [x] **One encrypted comparison publicly decrypted and accepted on chain (tx link): PASS.**
      `submit` [0x2f44bfaf…c9d6](https://testnet.bscscan.com/tx/0x2f44bfaf74ff0599d15a8e2d980c9ea68cfc88a5560d8a27864a69ec6999c9d6),
      then `finalize(1, proof)` [0x8dae4a65…ef27](https://testnet.bscscan.com/tx/0x8dae4a654aca453703dc53a92ddfc0157c5a211d966f7ccf370d5dc53dd1ef27),
      status success. `FHE.checkSignatures` accepted the KMS proof, and the logs include
      `PublicDecryptionVerified` and `BandFinalized(1, 1)`.
- [x] **Feedback from the probe visible on the ERC-8004 ReputationRegistry for the demo agent
      (tx link + read-back output): PASS.**
      `postToRegistry(3523)` [0x88656c74…6955](https://testnet.bscscan.com/tx/0x88656c7495a15fb24aa753e0b305c269dfbdc4d69aa081d66d7e75f4549d6955).
      The read-back above shows `getSummary(3523, [probe], "verified-spend", "phase0-probe")` = count 1,
      value 1, decimals 0, and `readFeedback(3523, probe, 1)` = value 1, tags as expected, not revoked.
- [x] **Gas log with real numbers: PASS.**
      `docs/gas-log.md`: 5 mined transactions, 3,883,508 gas, 0.0003883508 tBNB in total, matching the
      wallet balance change, plus the sybil and encrypted-review estimates.
- [x] **Route to test cUSDC confirmed, or own-token plan written: PASS.**
      Route confirmed with `eth_call` dry runs: `USDCMock.mint` is open to anyone up to 1,000,000 per
      call, then approve and `cUSDCMock.wrap` at rate 1. A fallback own-token plan is also written. See
      `docs/notes/cusdc-route.md`.
