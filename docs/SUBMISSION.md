# HackQuest submission: paste-ready text

BNB Privacy Hackathon · Zama track "Confidential Onchain Finance" · deadline 15 January 2027, 23:59 UTC.

Each block below is meant to be pasted into one form field. Character counts are noted where the form has a limit.
The X post must be published before the form is submitted, because the form asks for its link
([`docs/demo/X_THREAD.md`](demo/X_THREAD.md)).

---

## Project name

```
Earnmark
```

## Tagline (≤ 80 characters)

```
Hides what customers paid and rated, not who: agent reviews weighted by spend
```

(77 characters.)

## Short description (≤ 280 characters)

```
Earnmark hides how much each customer paid an AI agent and what they rated, with Zama FHE on BNB Chain. Reviews count by real spend, capped per payer; only a half-star band goes public on ERC-8004. Demo: 6 unpaid 5★ reviews moved the raw average 3.25 → 4.30; the band didn't move.
```

(280 characters.)

## Full description

```
Earnmark hides how much each customer paid and what they rated, not who they are. The closest prior work in this hackathon, Receipt8004, hides who reviewed with zero-knowledge proofs, while each review's stars and the payer's tier stay public. Earnmark protects the other side: amounts and ratings stay encrypted under Zama FHE, each review is weighted by real spend with a per-payer cap, and only a coarse half-star band is ever published. The two designs answer different questions and could be combined.

THE PROBLEM
ERC-8004 gives AI agents an on-chain reputation registry, but anyone can write to it. Measured on BNB Smart Chain (arXiv 2606.26028): 59.2% of reviewers are Sybil accounts, 100.0% of feedback has neither payment proof nor task linkage, and the median cost to fake or wreck an agent's reputation is $0.0042. A score anyone can write for a fraction of a cent tells a user nothing about whether to trust an agent with money.

THE SOLUTION
Only paying customers can move an Earnmark score.
1. Pay: the customer pays the agent in confidential cUSDC (Zama's ERC-7984 token). The amount is encrypted in the browser; 98% goes to the agent, a 2% fee to a vault with no owner, and the customer gets a receipt.
2. Review: one review per receipt, by its payer only. The stars are encrypted in the browser too.
3. Weight: each review counts by what was paid, capped at 1,000 cUSDC per payer per agent, added to encrypted running totals.
4. Publish: after 3 new reviews, anyone can publish. Only the half-star band is decrypted, Zama's KMS proof is checked on chain, and the band is posted to the official ERC-8004 Reputation Registry. Any wallet or marketplace reads it with one call; no SDK, no API key.

HOW ZAMA FHE IS USED
- The payment amount arrives as an encrypted euint64 through the ERC-7984 transfer callback; the 2% fee is computed on the ciphertext (FHE.mulDiv), and fee and net are sent as encrypted transfers.
- The stars are an encrypted euint8 with an input proof. The review weight is min(payment, cap left) under FHE, so nobody learns whether a payer hit the cap.
- The weighted sum, total weight and count of distinct real payers are encrypted totals that only the ScorePublisher contract may compute on.
- The band is computed without encrypted division: the contract counts which half-star thresholds the weighted average clears (2·sum ≥ weight·k for k = 2..10), adds a "at least 3 distinct payers" gate, and marks only that one value publicly decryptable. finalizePublish verifies Zama's KMS signatures before posting it.
- Access control is explicit: the payer may decrypt their own amount, the reviewer their own stars; everything else is decryptable by nobody.

WHAT'S ON CHAIN (BSC testnet, chain 97, all source-verified on BscScan and Sourcify)
ReviewCheckout (payments and receipts), ReviewBook (encrypted reviews, weights and totals), ScorePublisher (band computation, KMS-checked publish to ERC-8004) and FeeVault (holds encrypted fees; no owner, no withdrawal). It uses the official ERC-8004 Identity and Reputation registries and Zama's cUSDCMock.

RESULTS (real BSC testnet transactions)
Demo story on agent 3534 "Wren Market Research (demo)", 1 January 2027. The customers are demo wallets run by the author.
- Three demo customers paid and reviewed; first band 3.0–3.5★.
- Two unpaid wallets tried to review through Earnmark, one with someone else's receipt and one with a made-up receipt: both refused on chain.
- 6 unpaid 5★ reviews: raw average 3.25 → 4.30. Earnmark band: unchanged at 3.0–3.5★.
- A whale: 15,000 cUSDC spent, only 1,000 counted — a whale counts as one customer at most. Without the cap the band would have jumped to 4.5–5.0★; with it, it moved one step.
53 transactions, 0.0024 tBNB in gas, every one linked.
Evaluation on a second agent (3524): a 20-wallet Sybil flood moved the raw score 3.66 → 4.69 and the band not at all; 12/12 rule-breaking attempts rejected; 11/11 privacy checks (10 decryptions by an outsider and by the agent's owner refused, the reviewer's own worked); 92 tests passing, including 200 random scenarios checked against a plain-number model; a brand-new wallet walked the live app end to end.

LIMITS, STATED PLAINLY
- Self-reviews are priced, not blocked: an agent can pay itself from several wallets. It costs the 2% fee on the weight it needs, which grows with its real business (measured on testnet: 60 cUSDC of fees moved the band from 1.5–2.0★ to 3.5–4.0★).
- The agent can decrypt what it was paid (it receives the payments). Reviewer addresses and review counts are public: Earnmark hides amounts and ratings, not identities.
- A band change says a little about the newest group of reviews; at least 3 new reviews per publish and half-star steps limit that.
- Testnet only, unaudited, parameters sized for a demo. See "Mainnet readiness".
```

---

## Judging criteria, with evidence

### 1. Use case: would it break if the data were public?

**Yes.** If payment amounts were public, every customer's spending with every agent would be on display, and an agent
could see which wallets carry the most weight and target or pressure those reviewers. If individual ratings were
public, reviewers would face retaliation and agents could contest or buy off single reviews. Hiding both is what lets
the score be weighted by money without exposing the money.

Evidence: [README, The problem](https://github.com/Paulo-byt/earnmark#the-problem) ·
[What stays private](https://github.com/Paulo-byt/earnmark#what-stays-private).

### 2. Confidentiality design: what stays encrypted, and who can decrypt it?

| Data | Encrypted? | Who can decrypt it |
|---|---|---|
| Each payment amount | Yes | The payer only (the agent also sees its own incoming payments) |
| Each review's stars | Yes | The reviewer only |
| Each review's weight | Yes | Nobody |
| Weighted sum, total weight, distinct-payer count | Yes | Nobody; only `ScorePublisher` may compute on them, and it reveals only the band |
| A payer's cap left | Yes | Nobody |
| Fees in the `FeeVault` | Yes | Nobody |
| That a payment or review happened, the review count | No | Everyone |
| The half-star band | Decrypted on purpose | Everyone, on ERC-8004, with Zama's KMS proof checked on chain |

Evidence: 11/11 privacy checks on testnet (an outsider and the agent's own owner each tried 5 decryptions; all 10 were
refused by Zama's relayer; the reviewer's own decryption worked):
[docs/eval/results.md](https://github.com/Paulo-byt/earnmark/blob/main/docs/eval/results.md) ·
[contract design](https://github.com/Paulo-byt/earnmark/blob/main/docs/design/phase1-contracts.md).

### 3. Functionality: does it work end to end on BSC testnet?

Yes. The demo story ran on agent **3534** on 1 January 2027: 53 transactions, all linked in
[DEMO_RUN.md](https://github.com/Paulo-byt/earnmark/blob/main/docs/demo/DEMO_RUN.md). The customers are demo wallets
run by the author.

| Step | Transaction |
|---|---|
| Register agent 3534 | [0x6a076af3…579a87](https://testnet.bscscan.com/tx/0x6a076af328a7f13256ff6b66f41b96b4d6da2ac9924b36558c4178d1fb579a87) |
| A customer pays 900 cUSDC (amount encrypted) | [0x74f8e0f1…fcc4ec](https://testnet.bscscan.com/tx/0x74f8e0f1cc46898808604d5ae5b6af6bee3d8c7400379b421891d0af8cfcc4ec) |
| The same customer reviews receipt #20 (stars encrypted) | [0x59d842b5…fb5f0b](https://testnet.bscscan.com/tx/0x59d842b589e07fd832088b6ac3e98bed121de9cb7045276486bbc61266fb5f0b) |
| First band published: 3.0–3.5★ | [0x0ab9111f…a072c8](https://testnet.bscscan.com/tx/0x0ab9111f15af144f20d8ed4b48fc7fb89d9a340b87916111257b0cf3a4a072c8) |
| Refused: review with someone else's receipt (`NotReceiptPayer`) | [0x793b83f8…b4f731](https://testnet.bscscan.com/tx/0x793b83f880a18bfd052888ee4315ae931d6f3d6503750ecd08a81d8606b4f731) |
| Refused: review with a made-up receipt (`UnknownReceipt`) | [0x41f6f247…a7e628](https://testnet.bscscan.com/tx/0x41f6f24784f32f527ae96718944c8a2df23a42a8d1a9303da5312864e3a7e628) |
| One of 6 unpaid 5★ posts to the raw registry (raw 3.25 → 4.30 after all 6) | [0xa4f4ae1c…6f79c7](https://testnet.bscscan.com/tx/0xa4f4ae1ca66597b0eaa7730646544e02aa398a3c0ea52dcfacb524a2826f79c7) |
| Whale pays 5,000 cUSDC (1 of 3) | [0x00d9c5c2…abe0af](https://testnet.bscscan.com/tx/0x00d9c5c21dabc310b97ab75644c90aaa50434d2d0d391861e2b717b25babe0af) |
| Band published after the whale: 3.5–4.0★ (one step; 4.5–5.0★ without the cap) | [0xdaf6209f…0b2675](https://testnet.bscscan.com/tx/0xdaf6209faf1fd2de82a10f8e601af209f77029b09fa975d0fefd38f5e50b2675) |

Also: a brand-new wallet walked the live web app from zero tBNB through get cUSDC, pay and review
([Phase 4 report](https://github.com/Paulo-byt/earnmark/blob/main/docs/PHASE4_REPORT.md)), and the full evaluation
ran on agent 3524 ([results](https://github.com/Paulo-byt/earnmark/blob/main/docs/eval/results.md)). 92 tests pass
locally on the mock FHEVM (`npm test`).

### 4. UX: does it make encrypted state feel simple?

- One page per agent with five numbered steps (connect, get test cUSDC, pay, review, publish). Before paying, the app
  lists what the wallet will ask, in order; every step shows live progress for encryption and confirmations, and
  errors come in plain words (wrong network, no gas, a reused receipt, a slow relayer with automatic retries).
- Sealed values look sealed (●●●●) and decrypt only for their owner, with one free signature.
- The landing explains the idea in one screen: the hallmark seal next to the raw average, and a live feed of real
  testnet events.
- Scores: **PageSpeed Insights 100/100/100/100 on mobile and desktop** (mobile LCP 0.9 s). Design review on a 4-part
  rubric by three scorers: landing **8.40**, app **8.33** (benchmarks Stripe 9.20, Linear 9.03); lowest single score 8.
  Evidence: [Phase 3 report](https://github.com/Paulo-byt/earnmark/blob/main/docs/PHASE3_REPORT.md).
- Accessibility: keyboard and screen-reader labels throughout, reduced-motion respected, light and dark themes.

### 5. Mainnet readiness: clean, tested, documented?

See the next section. In short: immutable contracts with no admin after setup, 92 tests including property tests, a
public evaluation and demo run, measured costs, and a written audit focus and risk list. Not audited yet; testnet only.

---

## Mainnet readiness

Full version: [README, Mainnet readiness](https://github.com/Paulo-byt/earnmark#mainnet-readiness).

**What changes for mainnet.** The payment token becomes a real ERC-7984 confidential stablecoin instead of cUSDCMock
(a constructor argument: new deployment, no code change). The contracts inherit `ZamaBscConfig` from
`@fhevm/solidity`, which already routes chain 56 (BNB mainnet) to Zama's mainnet addresses; Zama says BNB mainnet
follows in 2027, and those addresses must be checked against Zama's docs before deploying. The ERC-8004 registries
become the official mainnet ones (constructor arguments). The web app takes its addresses from one generated file and
switches the relayer SDK to its mainnet preset.

**Measured cost per action.** Gas from our testnet runs; HCU exact from mock mode (limits: 20M HCU and 5M depth per
transaction). USD at BNB ≈ $460 and 0.05 gwei (BscScan, 28 December 2026); at 0.1 gwei, double it. Zama protocol fees
on mainnet are not included (not yet known).

| Action | Gas | HCU (depth) | ≈ USD |
|---|---|---|---|
| Pay | 1.77–1.79 M | 4.81 M (3.09 M) | $0.041 |
| Review | 0.91–1.05 M | 1.82 M (1.03 M) | $0.021–0.024 |
| Publish (request + finalize) | 0.76–0.77 M + 0.65–0.74 M | 5.25 M (0.66 M) | $0.035 |

**Parameters and why.** 2% fee: the price of a self-review (0.67 cUSDC per 100 cUSDC of honest volume to move one
half-star). Cap 1,000 cUSDC per payer per agent: one wallet weighs at most one cap (the demo whale paid 15,000, counted
1,000). 1 cUSDC minimum: dust buys nothing. 3 distinct payers before a band shows, and 3 new reviews per publish:
demo-sized floors on what a band (or a change in it) can reveal; mainnet should raise both. Half-star bands: a coarse
public signal leaks less. All are constructor arguments or constants.

**Who can change what.** No owner after setup: the deployer makes two one-time wiring calls, then has no power. All
parameters are `immutable`; no proxy, no upgrade, no pause; the `FeeVault` has no owner and no withdrawal. A fix means
a new deployment with a new `ScorePublisher` address that readers filter by. Keys: deploy from a fresh key or hardware
wallet used only for deployment and wiring. Dependencies keep their own admins: the token's issuer (cUSDCMock is
owned and pausable by the Zama DAO), Zama's protocol governance, and the ERC-8004 registries, which on testnet are
upgradeable proxies with an owner (read from the chain).

**What an audit should focus on.** FHE access control (every `allow`, and only the band made publicly decryptable);
the ERC-7984 callback (token-only, and a 0 transfer on a short balance must carry no weight); receipt rules under any
ordering; `finalizePublish` (proof matches the pending handle, state cleared, previous ERC-8004 entry revoked,
reentrancy around the registry call); `euint64` arithmetic and HCU if parameters grow; payout routing (`agentWallet`
vs owner, after a transfer).

**Known risks and mitigations.**

| Risk | Today | Next step |
|---|---|---|
| Wash trading is priced, not blocked | Fee, cap, minimum, 3 payers; counts are public | Higher fee or payer floor on mainnet |
| The agent sees its own incoming amounts | Only its own | Settle through a contract instead of the agent's wallet |
| Reviewer addresses are public | Stated | Combine with reviewer anonymity (the Receipt8004 approach) |
| A band change hints at the newest reviews | ≥ 3 new reviews per publish, half-star steps | Larger batches on mainnet |
| Relayer or KMS down | Publishing waits; a wrong band can't be posted (proof checked) | Anyone can retry the publish |
| Token paused by its admin | Payments stop; reviews of existing receipts still work | Pick a stablecoin with clear admin rules |
| Immutable contracts can't be patched | 92 tests, verified source, public evaluation | External audit before mainnet |

---

## Form fields

| Field | Paste |
|---|---|
| Track | Zama: Confidential Onchain Finance |
| Tech stack | Solidity 0.8.27 · Zama FHEVM (`@fhevm/solidity` 0.14, `ZamaBscConfig`) · Zama relayer SDK (`@zama-fhe/sdk` 3.10) · OpenZeppelin Confidential Contracts 0.5.3 (ERC-7984) · ERC-8004 Identity and Reputation registries · Hardhat 3 with the FHEVM mock · viem · Next.js 16 · React 19 · wagmi · Vercel · BNB Smart Chain testnet |
| Codebase | https://github.com/Paulo-byt/earnmark |
| App website | https://earnmark-app.vercel.app |
| Demo agent | ERC-8004 agent **3534** "Wren Market Research (demo)" on BSC testnet: https://earnmark-app.vercel.app/agent/3534 (stress-tested agent: 3524) |
| Video pitch | `VIDEO_LINK_HERE` (3:00 at most) |
| X post | `X_THREAD_LINK_HERE` (post the thread first) |
| Team | Paul Adesola (solo) |
| Release | https://github.com/Paulo-byt/earnmark/releases/tag/v1.0.1-demo |

### Contracts (BSC testnet, chain 97)

| Contract | Verified source |
|---|---|
| ReviewCheckout | https://testnet.bscscan.com/address/0x3b591acf2c6aaa95ae7e836669fbd88f9b29e4e9#code |
| ReviewBook | https://testnet.bscscan.com/address/0x49455cdb1eec9be6e77dc15f8d3c069b275650fe#code |
| ScorePublisher | https://testnet.bscscan.com/address/0x06c79919309ed4a5e96e18c5dc29077c919e9642#code |
| FeeVault | https://testnet.bscscan.com/address/0xc1a1dd6b2ee238c55055a0934b6ab6e0599362dd#code |
| ERC-8004 Identity Registry (used) | https://testnet.bscscan.com/address/0x8004A818BFB912233c491871b3d84c89A494BD9e |
| ERC-8004 Reputation Registry (used) | https://testnet.bscscan.com/address/0x8004B663056A597Dffe9eCcC1965A193B7388713 |
| cUSDCMock, Zama's confidential test USDC (used) | https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78 |

Key transactions: the table under criterion 3, and every transaction of the demo in
[DEMO_RUN.md](https://github.com/Paulo-byt/earnmark/blob/main/docs/demo/DEMO_RUN.md).
