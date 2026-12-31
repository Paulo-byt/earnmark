# Earnmark — Phase 1 contracts: design

Four contracts on the Zama FHEVM (BSC testnet in Phase 2, local mock in Phase 1):

| Contract | Job |
|---|---|
| [`ReviewCheckout`](../../contracts/ReviewCheckout.sol) | Receives an ERC-7984 payment for an ERC-8004 agent, sends 98% to the agent and 2% to the FeeVault, and issues a review receipt. |
| [`FeeVault`](../../contracts/FeeVault.sol) | Holds the fees. It is a contract with no owner and no functions that grant decryption, so no person can read a fee or the fee total. |
| [`ReviewBook`](../../contracts/ReviewBook.sol) | Takes one encrypted 1–5 score per receipt, weights it by the encrypted payment (capped per payer per agent), and keeps encrypted running totals per agent, including the number of distinct real payers. |
| [`ScorePublisher`](../../contracts/ScorePublisher.sol) | Turns the totals into a coarse band using comparisons only, makes only the band public, checks the KMS proof, and posts it to the ERC-8004 ReputationRegistry. |

Shared pieces: [`IERC8004.sol`](../../contracts/interfaces/IERC8004.sol) holds the registry interfaces, checked against the deployed v2.0.0 source. [`BandFeedbackFile.sol`](../../contracts/lib/BandFeedbackFile.sol) builds the feedback file as a data URI.

## Flow

```mermaid
sequenceDiagram
  actor P as Payer
  participant T as cUSDC (ERC-7984)
  participant C as ReviewCheckout
  participant AG as Agent payout address
  participant FV as FeeVault (contract)
  participant B as ReviewBook
  participant S as ScorePublisher
  actor X as Anyone (keeper)
  participant K as Zama relayer / KMS
  participant R as ERC-8004 ReputationRegistry

  P->>T: confidentialTransferAndCall(C, enc(amount), proof, abi.encode(agentId))
  T->>C: onConfidentialTransferReceived(operator, from=P, amountMoved, data)
  Note over C: agent must exist (ownerOf)<br/>fee = mulDiv(amount, 200, 10000)<br/>net = amount - fee
  C->>T: confidentialTransfer(AG, net)
  C->>T: confidentialTransfer(FV, fee)
  Note over C: spend[agent][P] += amount<br/>receipt #id = {P, agent, enc(amount), used=false}<br/>event Paid(id, agent, P, AG) has no amount
  C-->>T: ebool(true): keep the funds

  P->>B: submitReview(agentId, id, enc(score), proof)
  B->>C: consumeReceipt(id, P) returns (agent, enc(amount)), marks it used
  Note over B: score = clamp(score, 1, 5)<br/>isReal = amount >= MIN_PAYMENT<br/>weight = isReal ? min(amount, capLeft) : 0, capLeft -= weight<br/>weightedSum += weight*score, totalWeight += weight<br/>newReal = isReal AND NOT counted[agent][P]<br/>realPayerCount += newReal, counted |= isReal<br/>reviewCount++ (plain)

  X->>S: requestPublish(agentId) (needs PUBLISH_EVERY new reviews)
  S->>B: read enc(weightedSum, totalWeight, realPayerCount)
  Note over S: hits = #k in 2..10 with 2*weightedSum >= k*totalWeight<br/>band = realPayerCount >= MIN_REAL_REVIEWS ? hits : 0<br/>makePubliclyDecryptable(band) only
  X->>K: public decrypt (band handle)
  K-->>X: band + KMS decryption proof
  X->>S: finalizePublish(agentId, band, proof)
  Note over S: FHE.checkSignatures against the STORED handle<br/>then clear it (no replay)
  alt band == 0
    S-->>X: event InsufficientData (nothing posted)
  else band 1..9
    S->>R: revokeFeedback(agentId, previousIndex) (if any)
    S->>R: giveFeedback(agentId, (band+1)*50, 2, "verified-spend", "fhe-band-v1", "", dataURI, keccak(json))
  end
```

## Parameters

All are constructor arguments and immutable. These are the defaults used in tests and scripts. Amounts are cUSDC token units with 6 decimals.

| Name | Where | Default | Meaning |
|---|---|---|---|
| `FEE_BPS` | `ReviewCheckout.feeBps` | 200 | 2% checkout fee, sent to the FeeVault. |
| `CAP_PER_PAYER_PER_AGENT` | `ReviewBook.capPerPayer` | 1,000 cUSDC = 1_000_000_000 | The most weight one payer can ever give one agent, summed over all their receipts. |
| `MIN_PAYMENT` | `ReviewBook.minPayment` | 1 cUSDC = 1_000_000 | Smaller payments still give a review right, but zero weight, and they don't make the payer a "real payer". |
| `MIN_REAL_REVIEWS` | `ScorePublisher.minRealReviews` | 3 | Below this many **distinct real payers** the band is 0 and nothing is posted. A real payer is someone who has reviewed at least one payment of `MIN_PAYMENT` or more. |
| `PUBLISH_EVERY` | `ScorePublisher.publishEvery` | 3 | A new band can be requested only after this many new reviews since the last request. |
| fee vault | `ReviewCheckout.feeVault` | constructor arg | Must be a contract: the constructor rejects a wallet with `FeeVaultNotContract`. |

## Bands

`band = number of k in 2..10 with average >= k/2 stars`, computed as `weightedSum * 2 >= totalWeight * k`, so no encrypted division is needed. Scores are clamped to 1..5, so the average is at least 1.0 and every published band is 1..9:

| band | spend-weighted average | posted `value` (valueDecimals 2) |
|---|---|---|
| 0 | fewer than `MIN_REAL_REVIEWS` distinct real payers | nothing posted (`InsufficientData`) |
| 1 | 1.0 ≤ avg < 1.5 | 100 |
| 2 | 1.5 ≤ avg < 2.0 | 150 |
| 3 | 2.0 ≤ avg < 2.5 | 200 |
| 4 | 2.5 ≤ avg < 3.0 | 250 |
| 5 | 3.0 ≤ avg < 3.5 | 300 |
| 6 | 3.5 ≤ avg < 4.0 | 350 |
| 7 | 4.0 ≤ avg < 4.5 | 400 |
| 8 | 4.5 ≤ avg < 5.0 | 450 |
| 9 | avg = 5.0 | 500 |

The ERC-8004 entry carries tag1 `verified-spend` and tag2 `fhe-band-v1`. Its `feedbackURI` is a `data:application/json;base64,` file with:
- the ERC-8004 MUST fields: agentRegistry, agentId, clientAddress, createdAt, value, valueDecimals;
- a `verifiedSpendBand` object: the band, its star range, the review count, and a note that amounts and individual scores stay encrypted.

`feedbackHash` is keccak256 of that JSON. Each new post first revokes this publisher's previous entry for the agent. So `getSummary(agentId, [publisher], "verified-spend", "fhe-band-v1")` always returns exactly one entry: the current band.

## Distinct real payers

The privacy threshold counts people, not reviews. `ReviewBook` keeps an encrypted flag `counted[agent][payer]`, which starts false. On every review:

```
newReal                = isReal AND NOT counted
realPayerCount[agent] += newReal ? 1 : 0
counted                = counted OR isReal
```

So a payer adds 1 exactly once per agent, on their first review backed by a real payment:
- A payer whose first receipt is below `MIN_PAYMENT` gets counted on their first real one.
- Later receipts from the same payer, real or not, never add again.
- One payer with any number of receipts can't unlock a band alone.

The tests cover all three cases.

## What stays encrypted, and who can decrypt it

"Decrypt" means user decryption through the Zama relayer, which needs an ACL grant to both the user and the contract, or public decryption. A contract holding a grant can compute with a value, but it can never read it. No contract here hands out grants beyond what this table lists.

| Value | Type | Stored in | Can decrypt | Contracts that may compute with it |
|---|---|---|---|---|
| Payment amount (receipt amount) | euint64 | ReviewCheckout receipt | the payer only | ReviewCheckout, ReviewBook, the token (ERC-7984 grants itself every amount it moves) |
| Total spend per (agent, payer) | euint64 | ReviewCheckout | the payer only | ReviewCheckout |
| Net payment to the agent (98%) | euint64 | token (transfer amount, agent balance) | the agent's payout address (its own revenue) | token, ReviewCheckout |
| **Each fee (2%)** | euint64 | token (transfer amount) | **nobody** | token, ReviewCheckout, FeeVault |
| **FeeVault balance** | euint64 | token | **nobody** | token, FeeVault |
| Score (clamped) | euint8 | ReviewBook, per receipt | the reviewer only | ReviewBook |
| capLeft per (agent, payer) | euint64 | ReviewBook | nobody | ReviewBook |
| counted per (agent, payer) | ebool | ReviewBook | nobody | ReviewBook |
| weight (per review) | euint64 | not stored | nobody | ReviewBook, inside the transaction |
| weightedSum, totalWeight | euint64 | ReviewBook, per agent | nobody | ReviewBook, ScorePublisher |
| realPayerCount | euint32 | ReviewBook, per agent | nobody | ReviewBook, ScorePublisher |
| band | euint8 | ScorePublisher (pending) | everyone (publicly decryptable, by design) | ScorePublisher |

### Why fees go to a contract

ERC-7984 gives the recipient of a transfer decryption rights on the amount moved and on its new balance. With a treasury wallet, that person could have decrypted every fee, every gross payment (fee × 50) and the running total. With the FeeVault as recipient, the only parties granted access are contracts: the token, the checkout and the vault.
- None of them grants access onward.
- None of them can make a value public: the token's `requestDiscloseEncryptedAmount` needs the caller to hold a grant, and only those three contracts hold one.
- The test `fees: the deployer/owner (or anyone) cannot decrypt the FeeVault balance or any single fee` checks this:
  - The deployer, outsiders, the agent owner and the payers all fail to decrypt the vault balance and each fee.
  - Each of them also fails to call `requestDiscloseEncryptedAmount`, which reverts with `ERC7984UnauthorizedUseOfEncryptedAmount`.
  - Public decryption fails too.

**Future work: withdrawal.** The vault has no withdrawal function, which is out of scope for the hackathon, so the fees stay locked there. A later version needs a governed, delayed path. It should move an encrypted amount to a fixed address without revealing per-payment fees, or reveal only an aggregate taken over many payments.

### What is public anyway

- Who paid which agent, and when:
  - the `Paid` event has receiptId, agentId, payer and payout address;
  - the token's `ConfidentialTransfer` events show the addresses.
  - No amount is public.
- Who reviewed which agent: `ReviewSubmitted(agentId, receiptId)`, and the receipt names its payer. No score or weight is public.
- `reviewCount` per agent, in plaintext. The published band and when it changed.

### Known limits

1. **The agent sees its own incoming payment amounts.** This is expected: it is the merchant, and its revenue is its own business.
   - Its payout address can decrypt the net amount of each payment, so it can also work out the gross amount and that payment's fee. The fee is a fixed formula of the amount.
   - The agent **never** sees a score, a weight, any per-agent total or the vault's balance.
   - The test `expected: the agent sees its own incoming payments, but never a score` checks this.
   - A payer, likewise, knows their own amount and therefore their own fee. No one can read the fee total.
2. **The band changes after a small batch.**
   - A band change after `PUBLISH_EVERY` (3) new reviews says something about those 3 reviews as a group.
   - Raising `PUBLISH_EVERY` makes this coarser.
3. **The payer can reveal their own amount.**
   - ERC-7984 lets anyone holding a grant on an amount request its public disclosure.
   - The payer holds the grant on the amount they moved, so they can choose to reveal it.
4. **The fee vault has no withdrawal yet.** See above.

## Who stops owner self-reviews

The ScorePublisher contract is the ERC-8004 client.
- The ReputationRegistry only refuses feedback whose sender is the agent's owner or an approved operator ("Self-feedback not allowed"). Here the sender is always the ScorePublisher, so that check never touches reviewers.
- **The payment requirement and the 2% fee are what stop the owner reviewing their own agent.**
  - The owner can pay their own agent from fresh wallets, and those reviews count.
  - Because the payout goes back to the owner, each review costs them only the 2% fee, plus gas.
  - Unlocking a first band alone would also need `MIN_REAL_REVIEWS` distinct funded wallets.
- The test `owner self-review through fresh wallets` shows this works and prints the cost:

| Honest spend at 3.0 stars | Owner spend at 5 stars to reach 3.5 | Fresh wallets needed (cap 1,000) | Fee the owner loses |
|---:|---:|---:|---:|
| 300 cUSDC | 100 cUSDC | 3 | 2 cUSDC |
| 3,000 cUSDC | 1,000 cUSDC | 3 | 20 cUSDC |
| 30,000 cUSDC | 10,000 cUSDC | 10 | 200 cUSDC |
| 300,000 cUSDC | 100,000 cUSDC | 100 | 2,000 cUSDC |

At least 3 wallets are needed, because a new band needs `PUBLISH_EVERY` new reviews.

The general rule: to lift the band by one step to threshold `k/2` stars with score-5 reviews, the owner needs weight `x >= (k*T - 2*S)/(10 - k)`. Here `T` is the honest total weight and `S` the honest weighted sum. The cost is 2% of `x`.

## Payout address

The checkout pays `getAgentWallet(agentId)` from the IdentityRegistry.
- That getter exists on the deployed v2.0.0 registry.
- When it returns `address(0)`, the checkout pays `ownerOf(agentId)` instead. That happens after an agent transfer, which clears the wallet, or after `unsetAgentWallet`.
- An unknown agent makes `ownerOf` revert. The checkout turns that into `UnknownAgent(agentId)`, and the whole token transfer reverts, so nothing moves.

## Fee rounding

`fee = floor(amount * 200 / 10000)` uses `FHE.mulDiv`: an encrypted multiply and a plaintext divide, with a wider intermediate so it cannot overflow. `net = amount - fee`.
- When `amount` is a multiple of 50 units, the split is exactly 98% / 2%.
- Otherwise the fee rounds down by less than 1 unit (0.000001 cUSDC), in the agent's favour.
- The checkout never keeps anything.

## Not in Phase 1

- No frontend.
- No testnet deployment.
- No relayer or keeper bot: anyone can call `requestPublish` and `finalizePublish`.
- No fee withdrawal.
