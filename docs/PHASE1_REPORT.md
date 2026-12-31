# Earnmark — Phase 1 report: product contracts in mock mode

**Status: complete.**
- Local mock mode only: no testnet transaction was sent in Phase 1.
- The deployer still holds 0.0196116492 tBNB, as at the end of Phase 0.

Date: 30 Dec 2026.

## 1. What was built

| Piece | File | Notes |
|---|---|---|
| ReviewCheckout | [`contracts/ReviewCheckout.sol`](../contracts/ReviewCheckout.sol) | The ERC-7984 receiver for `confidentialTransferAndCall`; it checks the agent exists and pays the agent and the vault (details below). |
| FeeVault | [`contracts/FeeVault.sol`](../contracts/FeeVault.sol) | Receives every fee. No owner, no grants, no disclosure path, so no person can decrypt a fee or the total. Withdrawal is future work. |
| ReviewBook | [`contracts/ReviewBook.sol`](../contracts/ReviewBook.sol) | `submitReview(agentId, receiptId, encScore, proof)`: one review per receipt, payer only, matching agent only (details below). |
| ScorePublisher | [`contracts/ScorePublisher.sol`](../contracts/ScorePublisher.sol) | `requestPublish` computes the band in one transaction; `finalizePublish` checks the proof and posts to ERC-8004 (details below). |
| Feedback file | [`contracts/lib/BandFeedbackFile.sol`](../contracts/lib/BandFeedbackFile.sol) | A base64 data URI with the ERC-8004 MUST fields (`createdAt` is built on-chain as ISO-8601 UTC), the band range, and a statement that amounts and scores stay encrypted. `feedbackHash` = keccak256(JSON). |
| ERC-8004 interfaces | [`contracts/interfaces/IERC8004.sol`](../contracts/interfaces/IERC8004.sol) | Checked against the deployed v2.0.0 source. |
| Test token | [`contracts/test/ConfidentialTokenMock.sol`](../contracts/test/ConfidentialTokenMock.sol) | Plain OpenZeppelin `ERC7984` (confidential-contracts 0.5.3, the base of cUSDCMock) with an open `mint`. |
| ERC-8004 copies | [`contracts/test/erc8004/`](../contracts/test/erc8004/) | Identity and Reputation registries copied from the deployed v2.0.0 logic, without the proxy code. |
| Model | [`test/helpers/bandModel.ts`](../test/helpers/bandModel.ts) | The plain-number reference model: fee, receipts, caps, distinct payers, band. |
| Tests | [`test/ReviewSystem.ts`](../test/ReviewSystem.ts), [`test/BandEquivalence.ts`](../test/BandEquivalence.ts) | See section 3. |
| Gas script | [`scripts/phase1-gas.ts`](../scripts/phase1-gas.ts) | `npm run phase1-gas` writes [`phase1-gas-mock.json`](phase1-gas-mock.json). |
| Design | [`docs/design/phase1-contracts.md`](design/phase1-contracts.md) | Flow diagram, parameters, band table, encryption/ACL table, known limits. |

More detail on the three main contracts:

- **ReviewCheckout**
  - The callback interface is OpenZeppelin's `onConfidentialTransferReceived(address operator, address from, euint64 amount, bytes data) returns (ebool)`, verified in the installed 0.5.3 source.
  - Pays `getAgentWallet(agentId)`, or `ownerOf(agentId)` when that returns 0.
  - Fee = `FHE.mulDiv(amount, 200, 10000)`. It sends `amount - fee` to the agent and the fee to the FeeVault.
  - Adds the amount to `spend[agent][payer]`, stores a receipt, and emits `Paid` without the amount.
  - An underfunded payment moves an encrypted 0, so the receipt carries 0.
- **ReviewBook**
  - Clamps the score to 1..5. `isReal = amount >= MIN_PAYMENT`. `weight = isReal ? min(amount, capLeft) : 0`, with capLeft shared across the payer's receipts.
  - Keeps encrypted `weightedSum`, `totalWeight` and `realPayerCount` (distinct real payers, through an encrypted `counted` flag), plus a plaintext `reviewCount`.
- **ScorePublisher**
  - `requestPublish`: `band = #k∈[2..10] with 2·ws ≥ k·tw`, gated by `realPayerCount ≥ 3`. Only the band is publicly decryptable. It runs in one transaction; no split was needed.
  - `finalizePublish`: `FHE.checkSignatures` against the stored handle, then clears it so the proof can't be replayed. Band 0 emits `InsufficientData`. Otherwise it revokes the previous entry and calls `giveFeedback((band+1)·50, 2, "verified-spend", "fhe-band-v1", "", dataURI, hash)`.

## 2. Deviations from the prompt, and why

Approved by you during Phase 1:

1. **`submitReview` takes the agentId as its first argument.**
   - Without it, "reviewing a different agent than the receipt's" cannot be expressed, so it could not be tested as a rejection.
   - A mismatch now reverts `WrongAgent`.
2. **The fee uses `FHE.mulDiv(amount, FEE_BPS, 10000)`.**
   - This is still an encrypted multiply and a plaintext divide, but in one operation with a wider intermediate result. A plain `mul` then `div` could overflow (and wrap) on amounts above about 9.2·10^16 units.
   - Rounding: the fee rounds down. The split is exactly 98/2 when the amount is a multiple of 50 units. Otherwise the agent gets less than 1 unit (0.000001 cUSDC) extra.

Spec changes you requested mid-phase, now implemented and tested:

3. **`MIN_REAL_REVIEWS` counts DISTINCT real payers.**
   - On each review: `newReal = isReal AND NOT counted[agent][payer]`, then `realPayerCount += newReal`, then `counted = counted OR isReal`.
   - The name `MIN_REAL_REVIEWS` and the getter `minRealReviews` are kept as you named them; the docs say it counts payers.
4. **The treasury wallet was replaced by a `FeeVault` contract.**
   - The checkout's constructor rejects a wallet as fee receiver (`FeeVaultNotContract`).
   - There is no withdrawal function; this is noted as future work.

My own choices, not covered by the prompt:

5. **One-time wiring setters.**
   - The checkout needs the ReviewBook address, and the book needs the publisher's; each is deployed after the other.
   - So `ReviewCheckout.setReviewBook` and `ReviewBook.setScorePublisher` can each be called once, by the deployer only. All parameters remain immutable constructor arguments.
6. **`lastPublishedCount` is updated on `requestPublish`, not on finalize.**
   - This makes "3 new reviews since the last publish" also limit how often anyone can request.
   - A request that is never finalized can be replaced after 3 more reviews. The old proof then no longer matches the stored handle (tested).
7. **`requestPublish` and `finalizePublish` can be called by anyone.** The KMS proof is the gate, not the caller.
8. **Paying an unknown agent reverts the whole token transfer** (`UnknownAgent`), so no money moves and no receipt is made.
9. **`realPayerCount` is a `euint32`.** It is only compared with a small plaintext threshold.
10. **Test doubles and Phase 0 leftovers:**
    - **Test token:** the cUSDCMock pause and blocklist checks are not reproduced. Verified from its source: those checks sit in `_update`, and it has no reentrancy guard, so paying out from inside the callback works the same way.
    - **Reputation registry copy:**
      - string parameters are `memory` (same selectors);
      - `getSummary`'s loop body sits in a helper so it compiles without viaIR;
      - responses and `readAllFeedback` are left out.
    - **Identity registry copy:** `setAgentWalletForTest` stands in for the signature-checked `setAgentWallet`.
    - **Phase 0 mock:** the Phase 0 `MockReputationRegistry` is kept unchanged, so the 32 probe tests still run.

Where the prompt and the ERC-7984 standard differ:

11. **The token can always use the amount.**
    - The prompt says only the payer may decrypt the receipt amount, and only ReviewBook may use it.
    - ERC-7984 also gives the token contract (and the sender) persistent access to every amount it moves. That is unavoidable.
    - The token itself cannot decrypt. The only disclosure path it offers, `requestDiscloseEncryptedAmount`, needs the caller to hold a grant. On the gross amount, only the payer holds one.
12. **The agent sees each payment it receives.**
    - The agent's payout address can decrypt the net amount it receives, its revenue.
    - You confirmed this is expected. It never sees scores, weights or totals.

## 3. Tests

**Full suite (`npm test`): 92 passing, 0 failing** (about 5 minutes on this machine).

| File | Tests | Result |
|---|---:|---|
| `test/ReviewSystem.ts` (Phase 1) | 51 | all pass |
| `test/BandEquivalence.ts` (Phase 1) | 6 (5 configurations + summary) | all pass |
| `test/EncryptedProbe.ts` (Phase 0, unchanged) | 32 | all pass |
| `test/FHECounter.ts` (template) | 3 | all pass |

`test/ReviewSystem.ts` covers:

- **Wiring:** one-time, deployer-only setters; the parameters are stored; a wallet is refused as fee receiver.
- **Happy path:**
  - pay → receipt (payer decrypts their amount and spend) → review (reviewer decrypts their score) → publish → finalize → ERC-8004 feedback;
  - the feedback's value, decimals and tags are right; the data-URI JSON is decoded and its hash checked; `getSummary` filtered by the publisher shows the band;
  - a second publish revokes the first entry;
  - payout goes to agentWallet, and to the owner after a transfer clears the wallet.
- **Fee split:** 12 amounts, including 1, 49, 50, 51, 99, 100, 149 units and up to 987,654,321,987 units:
  - the agent gets `amount − floor(amount·2%)` and the vault gets the fee;
  - exactly 98%/2% for multiples of 50 units;
  - several payments in a row; the checkout keeps 0.
- **Attacks, each rejected:**
  - reusing a receipt (`ReceiptAlreadyUsed`);
  - someone else's receipt (`NotReceiptPayer`);
  - no payment (`UnknownReceipt`, ids 0, 1, 999);
  - a different agent (`WrongAgent`);
  - publishing before `PUBLISH_EVERY` (`NotEnoughNewReviews`, before and after a publish);
  - a forged cleartext, or an empty, corrupted or other-handle proof, including the old proof of a replaced request (`KMSInvalidSigner` / `EmptyDecryptionProof`);
  - replaying a finalize, and finalizing with nothing pending (`NoPendingPublish`);
  - calling the callback directly (`NotToken`);
  - consuming a receipt from outside the ReviewBook (`NotReviewBook`);
  - paying an unknown agent (`UnknownAgent`, nothing moves);
  - a score encrypted for another user (`InvalidSigner`).
- **Weight rules:**
  - scores are clamped;
  - a payment below `MIN_PAYMENT` changes no total and not the band;
  - an underfunded payment moves 0, its receipt carries 0, and it adds zero weight;
  - a whale paying 1,000,000 cUSDC gives exactly the same totals and band as a payer at the cap;
  - capLeft is shared across one payer's receipts and kept separate per agent and per payer.
- **Distinct real payers:**
  - one payer with 4 receipts → band 0, `InsufficientData`, nothing posted, still true with a second payer;
  - a payer whose first receipt is below `MIN_PAYMENT` and second is real is counted exactly once, including later real and tiny receipts and a second payer reviewing twice;
  - three distinct real payers → the band is posted;
  - two real payers plus one sub-minimum → band 0.
- **Privacy:**
  - nobody can decrypt weightedSum, totalWeight, realPayerCount, capLeft or counted, through either contract; that covers outsiders, the deployer, the agent owner and the reviewers themselves. None of these values is publicly decryptable;
  - a payer decrypts only their own amount, spend and score;
  - only the band becomes public;
  - **fees:** the deployer, outsiders, the agent owner and the payers cannot decrypt the vault balance or any single fee, through any of the three contracts. They also can't make one public through the token (`ERC7984UnauthorizedUseOfEncryptedAmount`), and public decryption fails;
  - expected behaviour: the agent sees its incoming payments, never a score.
- **Owner self-review:** see section 6.
- **Gas/HCU:** every call stays within the BSC testnet limits.

## 4. Equivalence result

`test/BandEquivalence.ts` checks the contracts against the plain-number model.

**Run with seed 20261230:**
- 5 deployments with caps of 1,000, 250, 37.5, 5 and 2.5 cUSDC, 40 random scenarios each.
- **200 scenarios, 258 band checks** (about 30% of scenarios ran a second publish round on the same agent).
- **mismatches = 0**.

How the scenarios were built:
- Payers are drawn from 14 funded wallets and 2 poor wallets (whose later payments move 0).
- Amounts mix:
  - below the minimum;
  - the edges (min−1, min, min+1, cap−1, cap, cap+1);
  - normal amounts;
  - above the cap, and whale amounts up to 40× the cap.
- Scores include out-of-range values (0, 6, 7, 255) to exercise clamping. Reviews are submitted in random order.

What was checked:
- The published band equals the model's band in all 258 checks.
- The hidden totals equal the model's after every round, read through the mock's test-only cleartext store: weightedSum, totalWeight, realPayerCount, capLeft and counted for each payer.
- Each receipt's moved amount.
- What the registry posted (value, decimals, not revoked, `getSummary` showing only the current band), or that nothing was posted for band 0.
- Payer balances and the FeeVault balance at the end.

Band histogram: 0:129, 1:3, 2:7, 3:16, 4:30, 5:32, 6:19, 7:15, 8:5, 9:2. Every band was exercised.

An earlier run of the first 3 configurations, before the distinct-payer change, also had 0 mismatches. I stopped it to switch the model to the new rule.

## 5. Gas and HCU (mock mode)

Full table, method and Phase 2 estimates: [`docs/gas-log.md`](gas-log.md#phase-1-mock-mode-measurements-and-phase-2-estimates).

| Call | Mock gas | HCU | HCU depth |
|---|---:|---:|---:|
| pay, first payer | 3,277,630 | 4,806,320 | 3,093,000 |
| submitReview, first review by this payer | 2,072,515 | 1,819,258 | 1,032,032 |
| submitReview, repeat payer | 1,773,836 | 1,819,098 | 1,032,000 |
| requestPublish | 2,318,582 | 5,248,220 | 662,932 |
| finalizePublish, first post | 637,869 | 0 | 0 |
| finalizePublish, revoke + re-post | 531,072 | 0 | 0 |

The BSC testnet limits are 20,000,000 HCU per transaction and 5,000,000 depth. The largest use is requestPublish at 26% of the HCU limit, and payment at 62% of the depth limit. The publish fits in one transaction, so no split was needed.

Phase 2 estimates at 0.1 gwei:

| Item | tBNB |
|---|---:|
| One payment | 0.00021–0.00033 |
| One review | 0.00012–0.00021 |
| One publish request | 0.00015–0.00023 |
| One finalize | 0.000065–0.000083 |
| One fresh-wallet sybil giveFeedback (Phase 0 estimate) | 0.0000197 |
| A 20-wallet sybil demo | 0.00039 |
| Deploying the four contracts | 0.00082 |
| **A full Phase 2 demo** | **about 0.005** |

## 6. Owner self-review cost (for the README)

On-chain test:
- Honest reviewers paid 3 × 100 cUSDC with score 3, giving band 5 (3.0 stars).
- The owner then paid 3 × 33.333334 cUSDC with score 5 from fresh wallets, giving band 6 (3.5 stars).
- The owner got 98.000004 back as the agent's payout. Their net cost was the fee, 1.999998 cUSDC, plus gas.

From the same model:

| Honest spend at 3.0 | Owner spend needed for +0.5 star | Fresh wallets (cap 1,000) | Fee lost |
|---:|---:|---:|---:|
| 300 cUSDC | 100 cUSDC | 3 | 2 cUSDC |
| 3,000 cUSDC | 1,000 cUSDC | 3 | 20 cUSDC |
| 30,000 cUSDC | 10,000 cUSDC | 10 | 200 cUSDC |
| 300,000 cUSDC | 100,000 cUSDC | 100 | 2,000 cUSDC |

Honest conclusion: for a young agent with little honest volume, buying half a star is cheap. The defence grows with honest volume, and the per-wallet cap forces many funded wallets. The ERC-8004 registry itself only blocks the owner and operators as feedback senders; here the sender is the ScorePublisher, so that check never touches reviewers.

## 7. Open risks for Phase 2

1. **Real gas differs from mock.** Phase 0 measured about ×0.64 for FHE-heavy calls and about ×1.4 for finalize. The scripts will estimate on chain and show the cost before every batch.
2. **cUSDCMock is controlled by the Zama DAO.** It is pausable and has a blocklist. If it is paused, payments fail. The fallback (our own ERC-7984 token) is written up in [`notes/cusdc-route.md`](notes/cusdc-route.md).
3. **Version mix.** cUSDCMock was compiled with `@fhevm/solidity` 0.13.0, and our contracts with 0.14.9. The ACL and executor are protocol contracts, so handles should interoperate. But a cross-contract handle passed from a 0.13 token to a 0.14 receiver has not been tested on chain yet. Phase 2 should try it first with one small payment.
4. **Payment HCU depth is at 62% of the per-transaction limit**, so there is little room to add encrypted logic to the payment path.
5. **Relayer latency.** Phase 0 encryption took about 19 s. Each payment and each review needs one encryption, so a 6-review demo spends minutes on encryption alone.
6. **Funding demo wallets.** Each demo payer needs tBNB, plus USDCMock mint → approve → wrap (3 transactions) before paying. That adds roughly 0.0001–0.0002 tBNB per wallet; estimate it before sending.
7. **Contract size and gas.** Contracts are compiled without the optimizer: ScorePublisher is 16.7 kB, under the 24 kB limit. Deploying with the `production` profile (optimizer on) should lower the deployment gas; tests should be re-run against it.
8. **FeeVault withdrawal does not exist.** Fees are locked until a governed withdrawal is designed (future work).
9. **Band timing leaks a little.** With `PUBLISH_EVERY = 3`, a band change says something about the last 3 reviews as a group. Consider a larger value for the demo.
10. **Keeper.** Someone must call `requestPublish`, fetch the public decryption and call `finalizePublish`. Phase 2 needs a script for this.
11. **The ERC-8004 registries are upgradeable proxies,** owned by 0x1611E27B…64DC. Re-check the interfaces before deploying.
12. **The data-URI feedback file** is emitted in full as event data, roughly 1 kB (not measured exactly). Its cost on the real registry has only been measured with the mock.

## 8. Gate checklist

| Gate | Result | Evidence |
|---|---|---|
| All tests pass (count shown) | **PASS** | `npm test`: **92 passing, 0 failing**. Phase 1 alone: 51 + 6 = 57 tests. |
| Every attack test is rejected | **PASS** | The "attacks are rejected" group: 15 tests, each asserting the specific revert (section 3), plus the wiring test refusing a wallet as fee receiver. |
| Band equals the plain-number model in every random scenario (count shown) | **PASS** | **200 scenarios, 258 band checks, 0 mismatches** (seed 20261230); hidden totals also equal. |
| Privacy tests pass: no one decrypts what they shouldn't | **PASS** | 5 privacy tests and 4 distinct-payer tests pass, including the FeeVault test. |
| Fee split exactly 98/2 | **PASS** | 13 fee tests: exact 98%/2% for every multiple of 50 units; the fee rounds down by less than 1 unit otherwise (approved). |
| Pushed to GitHub, .env not tracked | **PASS** | Pushed `04b5955..a8176ef` to https://github.com/Paulo-byt/verified-spend-reviews (`main`). `git ls-tree -r origin/main` shows only `.env.example`. `git check-ignore -v .env` gives `.gitignore:5:*.env`. The key's value is in 0 tracked files and 0 history lines (checked without printing it). This report line was added in the next commit. |
