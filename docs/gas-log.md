# Gas log: BSC testnet (chain 97), Phase 0

Every row below comes from a mined receipt recorded by the scripts in `deployments/bscTestnet.json`.
All transactions were sent on 30 Dec 2026 from `0x2C10309b391779D764e620e2eec2F0E8609ffA30` at a gas
price of 0.1 gwei (`eth_gasPrice`; BSC testnet base fee is 0).

## Transactions sent

| #   | Transaction                                                       | Estimate before sending |      Gas used |        tBNB cost | Tx                                                                                                                   |
| --- | ----------------------------------------------------------------- | ----------------------: | ------------: | ---------------: | -------------------------------------------------------------------------------------------------------------------- |
| 1   | Deploy `EncryptedProbe`                                           |               2,042,856 | **2,025,612** |     0.0002025612 | [0x9330fc12…5f67](https://testnet.bscscan.com/tx/0x9330fc123c014ba93741d6d7c815be9d62e414d71069f9441f3a3215aa815f67) |
| 2   | `IdentityRegistry.register(agentURI)`, 613-byte data URI          |                 603,960 |   **592,224** |     0.0000592224 | [0x675cd516…183c](https://testnet.bscscan.com/tx/0x675cd516d61afcc42cd9dead13042d3b89469b0b515b4bdc3324f83377f0183c) |
| 3   | `probe.submit` (2 × euint64 in, `ge`, `select`, ACL, public mark) |                 654,612 |   **648,300** |     0.0000648300 | [0x2f44bfaf…c9d6](https://testnet.bscscan.com/tx/0x2f44bfaf74ff0599d15a8e2d980c9ea68cfc88a5560d8a27864a69ec6999c9d6) |
| 4   | `probe.finalize` (`FHE.checkSignatures` on the KMS proof)         |                 393,828 |   **389,569** |     0.0000389569 | [0x8dae4a65…ef27](https://testnet.bscscan.com/tx/0x8dae4a654aca453703dc53a92ddfc0157c5a211d966f7ccf370d5dc53dd1ef27) |
| 5   | `probe.postToRegistry` → ERC-8004 `giveFeedback`                  |                 230,778 |   **227,803** |     0.0000227803 | [0x88656c74…6955](https://testnet.bscscan.com/tx/0x88656c7495a15fb24aa753e0b305c269dfbdc4d69aa081d66d7e75f4549d6955) |
|     | **Total**                                                         |                         | **3,883,508** | **0.0003883508** |                                                                                                                      |

The wallet balance went from 0.02 to 0.0196116492 tBNB, a difference of exactly 0.0003883508.

Off-chain steps cost no gas:

| Step                                                         |          Time | Note                          |
| ------------------------------------------------------------ | ------------: | ----------------------------- |
| Relayer encryption of a and b, one shared proof of 262 bytes |        19.3 s |                               |
| Relayer public decryption of the band, proof of 489 bytes    | first attempt | no retry needed               |
| User decryption of `a` by the submitter                      |             — | EIP-712 permit signed locally |

## Estimates (read-only, `npm run bsc:estimate-extras`)

| Case                                                                                                                             |       Gas | tBNB at 0.1 gwei |
| -------------------------------------------------------------------------------------------------------------------------------- | --------: | ---------------: |
| (a) One plain ERC-8004 `giveFeedback` from a fresh wallet (first feedback from that client, which also appends it to `_clients`) |   175,794 |     0.0000175794 |
| (a) Funding that wallet first (plain transfer)                                                                                   |    21,000 |     0.0000021000 |
| (a) **Per sybil wallet**                                                                                                         |   196,794 | **0.0000196794** |
| (a) **20 sybil wallets**                                                                                                         | 3,935,880 |  **0.000393588** |
| (b) One encrypted review submission (`probe.submit` with a fresh 2 × euint64 encryption)                                         |   551,424 | **0.0000551424** |

Notes:

- (b) is lower than the real first `submit` (648,300) because the probe's storage slots are now
  non-zero, so rewriting them is cheaper.
- The product's review will do more FHE work: cap the spend with `FHE.min`, weight the score, and
  add to the agent's running totals. Expect roughly 1–1.5M gas, about 0.0001–0.00015 tBNB. Measure
  it in Phase 1.
- (a) shows the sybil attack ERC-8004 alone allows: 20 fake reviewers cost about 0.0004 tBNB. Their
  feedback stays out of `getSummary(agentId, [ourContract], …)`, which is the point of the product.

## Mock mode vs testnet

`npm run mock-gas` uses the plugin's mock host contracts.

| Call           |                Mock gas |             Testnet gas |
| -------------- | ----------------------: | ----------------------: |
| deploy         |               2,025,635 |               2,025,612 |
| submit         |               1,011,629 |                 648,300 |
| finalize       |                 279,515 |                 389,569 |
| postToRegistry | 145,462 (mock registry) | 227,803 (real registry) |

Mock numbers are good enough as an order of magnitude, but `submit` and `finalize` differ by 35–40%
in opposite directions. Always re-estimate on chain before sending, as the scripts do.

## HCU limits on BSC testnet

Read from `HCULimit` `0x7bDfa66E82659de3e47C6bc69E97B82f7142441E`:

| Limit                     |                               Value |
| ------------------------- | ----------------------------------: |
| `getMaxHCUPerTx`          |                          20,000,000 |
| `getMaxHCUDepthPerTx`     |                           5,000,000 |
| `getGlobalHCUCapPerBlock` | 2^48 − 1 (effectively no block cap) |

The probe's HCU use was not measured in Phase 0. `submit` (2 input imports, 1 `ge`, 2 trivial
encryptions, 1 `select`) was accepted on chain, so it is under these limits. Measure the HCU of the
product's review function in Phase 1, before adding more thresholds.
