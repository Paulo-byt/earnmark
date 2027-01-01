# Earnmark

**Only paying customers leave a mark.**

Earnmark is a review score for ERC-8004 AI agents on BNB Chain that only paying customers can move. Each review is
weighted by what the reviewer actually paid, computed under Zama FHE so nobody sees the amounts or the stars, and only a
half-star band is ever made public, posted to the official ERC-8004 Reputation Registry.

**Live demo (BSC testnet, test money only): <https://earnmark-app.vercel.app>** · built for the BNB Privacy Hackathon,
Zama track.

[![The Earnmark landing page: the hallmark seal shows the live verified band next to the raw ERC-8004 average](docs/design/screens/landing-light-1440-fold.png)](https://earnmark-app.vercel.app)

## The problem

Measured on BNB Smart Chain by [arXiv 2606.26028](https://arxiv.org/abs/2606.26028):

- **59.2%** of reviewers on the ERC-8004 agent registry are Sybil accounts.
- **100.0%** of feedback has neither payment proof nor task linkage (§7.4).
- **$0.0042** is the median cost to fake or wreck an agent's reputation on BNB Chain (introduction).

Anyone can post any score about any agent, almost for free. A score that anyone can write for a fraction of a cent
tells a user nothing about whether to trust an agent with money.

## How it works

1. **Pay.** A customer pays the agent through `ReviewCheckout` in confidential cUSDC (Zama's ERC-7984 wrapper of
   USDC). The amount is encrypted in the customer's browser. 98% goes to the agent, a 2% fee goes to a vault, and the
   customer gets a receipt.
2. **Review, once per receipt.** Only the payer of a receipt can review with it, once, and only for the agent that
   receipt paid. The stars (1 to 5) are encrypted in the browser too.
3. **Weight, privately.** `ReviewBook` weights each review by the encrypted payment, capped at 1,000 cUSDC per payer
   per agent, and adds it to encrypted running totals. A payment under 1 cUSDC counts for nothing.
4. **Publish a band.** Once 3 new reviews exist, anyone can publish. `ScorePublisher` computes the half-star band
   under FHE (no encrypted division: it counts which thresholds the weighted average clears), makes only the band
   publicly decryptable, checks Zama's KMS proof on chain, and posts it to the ERC-8004 Reputation Registry. A band is
   shown only once at least 3 distinct customers have each paid at least 1 cUSDC.

```mermaid
flowchart LR
  C([Customer]) -- "encrypted amount" --> P["Pay<br/>ReviewCheckout<br/>confidential cUSDC, 2% fee"]
  P -- "receipt" --> R["Review<br/>ReviewBook<br/>one per receipt, encrypted stars"]
  R --> W["Weight under FHE<br/>spend-weighted, capped per payer<br/>encrypted totals"]
  W -- "every 3 new reviews" --> B["Publish<br/>ScorePublisher<br/>only the half-star band is decrypted"]
  B -- "band + KMS proof checked on chain" --> E[("Official ERC-8004<br/>Reputation Registry")]
```

Any marketplace, wallet or explorer reads the result with one call: `getSummary(agentId, [ScorePublisher], "verified-spend", "fhe-band-v1")`
on the Reputation Registry. No SDK, no API key, no new contract to trust.

## What stays private

| Data | Encrypted? | Who can decrypt it |
|---|---|---|
| How much each customer paid (the receipt amount) | Encrypted | The payer only. The agent also sees its own incoming payments (see Honest limits) |
| Each review's stars | Encrypted | The reviewer only |
| Each review's weight | Encrypted | Nobody |
| The running totals (weighted sum, total weight, number of distinct real payers) | Encrypted | Nobody. Only `ScorePublisher` may compute on them, and it reveals only the band |
| Whether a payer has hit the 1,000 cUSDC cap, and how much cap is left | Encrypted | Nobody |
| The fees held by the `FeeVault` | Encrypted | Nobody |
| That a payment happened (receipt id, payer address, agent) | Public | Everyone |
| That a review was submitted for a receipt, and the review count | Public | Everyone |
| The published half-star band | Public | Everyone, on ERC-8004 |

## What it costs to review yourself

An agent can still pay itself from fresh wallets and give itself 5 stars. Earnmark doesn't block that; it makes it
cost money, and the cost grows with the agent's real business. The table below comes from the real contracts, run on
the local mock FHEVM by [`scripts/self-review-cost.ts`](scripts/self-review-cost.ts) (no testnet spend; every case
checks the band the contracts actually publish).

Setup: honest customers average exactly 3.0 stars (band 3.0–3.5). The agent pays itself just enough to reach each
higher band, split over at least 3 wallets because a publish needs 3 new reviews. The agent gets 98% of each payment
back, so its cost is the 2% fee (cUSDC wraps USDC 1:1, so on mainnet these would be dollars), plus gas.

| Honest customer volume | +1 half-star (to 3.5★) | +2 half-stars (to 4.0★) | +3 half-stars (to 4.5★) |
|---|---|---|---|
| 10 cUSDC | **0.067** fee (pays itself 3.33) | **0.20** (10) | **0.60** (30) |
| 100 cUSDC | **0.67** (33.33) | **2.00** (100) | **6.00** (300) |
| 1,000 cUSDC | **6.67** (333.33) | **20.00** (1,000) | **60.00** (3,000) |

All figures in cUSDC. Each self-review wallet also pays gas for one payment and one review (about 1.8M + 1.0M gas,
measured on testnet). Results: [`docs/eval/self-review-cost.json`](docs/eval/self-review-cost.json).

For comparison, on today's unprotected registry the median cost to fake or wreck a reputation on BNB Chain is
**$0.0042**, whatever the agent's size. Measured on testnet in the evaluation (scenario 5 below): three owner-funded
wallets moved the band **2 → 6 for 60 cUSDC in fees**.

## Evaluation

Everything below ran on **BSC testnet** against the deployed contracts (details and every transaction:
[`docs/eval/results.md`](docs/eval/results.md)).

| Scenario | Raw ERC-8004 average | Earnmark band | Result |
|---|---|---|---|
| 1. Five honest paying customers | — → 3.66 | 0 → **7** (4.0–4.5★) | The band contains the true weighted average (4.19) |
| 2. Sybil flood: 20 fresh wallets post 5★, no payment | 3.66 → **4.69** | 7 → **7** | The raw score jumped; the band didn't move |
| 3. Three new paying customers give 2★ | 4.69 → 4.37 | 7 → **5** (3.0–3.5★) | The band dropped to the true average (3.33) |
| 4. A whale pays 60× the cap and gives 1★ | 4.37 → 4.01 | 5 → **2** (1.5–2.0★) | Same band as a payer of exactly the cap: the cap holds |
| 5. Wash: the owner pays itself from 3 wallets, 5★ | 4.01 → 4.15 | 2 → **6** (3.5–4.0★) | Moved, at a cost of **60 cUSDC** in fees: priced, not blocked |

- **Rule breaking: 12/12 rejected** with the specific error (reused receipt, someone else's receipt, no payment,
  wrong agent, early publish, finalize with nothing pending, and a false band or tampered proof against each of 3
  real finalizes). Simulation only: no failing transaction was sent.
- **Privacy: 11/11.** An outsider and the agent's own owner each tried to decrypt a review's stars, the agent's total
  weight, its weighted sum, a payer's remaining cap and the FeeVault balance: all 10 attempts were refused by Zama's
  relayer. The positive control (the reviewer decrypting their own stars) worked.
- **Tests: 92 passing** (`npm test`, local mock FHEVM), including 200 random scenarios that check the encrypted
  contracts against a plain-number model of the band.
- **A fresh wallet walked the live app** end to end on testnet in Phase 4 (get cUSDC, pay, review), starting from
  zero tBNB: [`docs/PHASE4_REPORT.md`](docs/PHASE4_REPORT.md).

## Deployed on BSC testnet (chain 97)

Source verified on BscScan and on Sourcify (exact match), compiled with solc 0.8.27, optimizer off, EVM cancun.

| Contract | Address |
|---|---|
| ReviewCheckout | [`0x3b591acf2c6aaa95ae7e836669fbd88f9b29e4e9`](https://testnet.bscscan.com/address/0x3b591acf2c6aaa95ae7e836669fbd88f9b29e4e9#code) |
| ReviewBook | [`0x49455cdb1eec9be6e77dc15f8d3c069b275650fe`](https://testnet.bscscan.com/address/0x49455cdb1eec9be6e77dc15f8d3c069b275650fe#code) |
| ScorePublisher | [`0x06c79919309ed4a5e96e18c5dc29077c919e9642`](https://testnet.bscscan.com/address/0x06c79919309ed4a5e96e18c5dc29077c919e9642#code) |
| FeeVault | [`0xc1a1dd6b2ee238c55055a0934b6ab6e0599362dd`](https://testnet.bscscan.com/address/0xc1a1dd6b2ee238c55055a0934b6ab6e0599362dd#code) |

Used, not deployed by us:

| Contract | Address |
|---|---|
| ERC-8004 Identity Registry | [`0x8004A818BFB912233c491871b3d84c89A494BD9e`](https://testnet.bscscan.com/address/0x8004A818BFB912233c491871b3d84c89A494BD9e) |
| ERC-8004 Reputation Registry | [`0x8004B663056A597Dffe9eCcC1965A193B7388713`](https://testnet.bscscan.com/address/0x8004B663056A597Dffe9eCcC1965A193B7388713) |
| cUSDCMock (Zama's confidential test USDC) | [`0xbD875FBC6048461f703691793049Da082CeF9e78`](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78) |
| USDCMock (public test USDC, free mint) | [`0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC) |

Demo agent: ERC-8004 agent **3524** "Kestrel Trend Agent (demo)". Parameters: 2% fee, 1,000 cUSDC cap per payer per
agent, 1 cUSDC minimum payment, 3 distinct paying customers before a band shows, a publish every 3 new reviews.

## Honest limits

- **Testnet only, not audited.** Test cUSDC on BSC testnet; no real money moves.
- **Wash trading is priced by the fee, not blocked.** See the cost table: a rich agent can still buy a better band.
  The fee, the cap and the minimum number of distinct payers set the price.
- **The agent can see its own incoming amounts.** Payments land in the agent's confidential balance, so the agent can
  decrypt what it was paid. Nobody else can.
- **Reviewers are not anonymous.** Anyone can see which wallet paid which agent and that it reviewed; only the amount
  and the stars are hidden.
- **Wrecking is priced the same way.** A competitor can pay an agent and leave 1 star; each such review costs a real
  payment, capped per wallet like any other.
- **A band says a little.** Comparing the band before and after a publish bounds what the 3 or more new reviews
  averaged. Half-star steps and at least 3 reviews per publish keep it coarse.
- **Demo parameters are small** (3 paying customers, a publish every 3 reviews) so the demo moves quickly.
- **The FeeVault has no withdrawal yet.** Fees are locked by design for now.
- **cUSDCMock is owned and pausable by the Zama DAO.** An own ERC-7984 test token is ready as a fallback
  (`contracts/test/ConfidentialTokenMock.sol`).
- **Scale shortcuts.** "My receipts" reads every receipt with one multicall, and the raw score sums over every client;
  both need an index at scale.
- **Browser encryption is single-threaded** (no COOP/COEP headers, so wallets' in-app browsers keep working): it took
  about 30 s on a laptop in testing, longer on a phone.
- **The raw ERC-8004 registry is unchanged.** Anyone can still post raw feedback there; Earnmark is one client that
  readers choose to filter by.

## Prior work

Earnmark builds on ideas that two earlier projects pioneered:

- **[MARC Protocol](https://github.com/marc-protocol/marc)** ([docs](https://marc-docs.vercel.app/)) is a privacy
  layer for AI agent payments on Zama's FHEVM, live on Ethereum Sepolia. Agents pay each other in confidential cUSDC
  (an ERC-7984 wrapper of USDC), so amounts and balances are encrypted while addresses stay public. MARC also ships its
  own ERC-8004-style identity and reputation registries, where a review is accepted only with a payment nonce that
  MARC's x402 payment verifier has recorded. Earnmark takes from MARC the idea of paying agents in confidential cUSDC
  and tying reviews to proof of payment.
- **[Receipt8004](https://github.com/thanhnhan1311/receipt8004)** ([live demo](https://receipt8004.thanhnhan13.fyi),
  BSC testnet) brings paid, anonymous reviews to ERC-8004 agents on BNB Chain. A review can only come from a
  payment, one per payment. A zero-knowledge proof (Semaphore) shows the reviewer is one of the agent's payers in a
  payment-size tier without saying which. The review is posted to the official ERC-8004 Reputation Registry with
  Receipt8004 as the client, and `scoreOf` gives a paid-only score weighted by tier. Receipt8004 is the closest prior
  work: Earnmark takes from it the idea of payment-gated reviews, one per payment, written back into the official
  registry, with bigger payments counting for more.

The projects hide different things:

| | MARC Protocol | Receipt8004 | Earnmark |
|---|---|---|---|
| Chain | Ethereum Sepolia | BSC testnet | BSC testnet |
| Privacy tool | FHE (Zama) | Zero-knowledge proofs (Semaphore) | FHE (Zama) |
| Payment amount | Encrypted | Public (its size tier is public) | Encrypted |
| Who wrote a review | Public | Hidden among the payers in its tier | Public (the payer of the receipt) |
| Each review's stars | Public | Public | Encrypted |
| Weighting | Plain average, no weights | Public tiers: weight 1, 3, 10 or 30 by payment size | Encrypted spend, capped at 1,000 cUSDC per payer per agent |
| What is published | Each review, in MARC's own registry | Each paid review, in the official ERC-8004 registry | One half-star band per 3 or more new reviews, in the official ERC-8004 registry |

In short: Receipt8004 hides *who* reviewed and shows what each review said and roughly what was paid; Earnmark hides
*what was paid and what was said* and shows who paid and reviewed. Receipt8004 also does things Earnmark does not,
including payments from any rail through ticket addresses, network privacy through the Nym mixnet, and a
post-quantum owner key.

## Run it yourself

Needs Node.js 22 or later.

```bash
git clone https://github.com/Paulo-byt/earnmark.git
cd earnmark
npm install
npm test                      # 92 tests on the local mock FHEVM: no network, no keys (about 5 minutes)
npx hardhat run scripts/self-review-cost.ts   # the self-review cost table above, on the mock

# The web app (reads the deployed testnet contracts; needs no environment variables)
cd web
npm install
npm run dev                   # http://localhost:3000
```

To deploy your own copy on BSC testnet, copy `.env.example` to `.env` (git-ignored) and fill in a **test** wallet key
with some tBNB. Every testnet script prints the batch and its estimated cost first, and sends only with `--yes`:

```bash
npm run env:check                          # checks the key is usable, never prints it
npm run bsc:deploy-product -- --yes        # FeeVault, ReviewCheckout, ReviewBook, ScorePublisher + wiring
npm run bsc:register-agent -- --yes        # a demo agent
npm run export-web                         # copies addresses and ABIs into web/src/generated/
```

Verify on BscScan (needs `ETHERSCAN_API_KEY` in `.env`; the deploy used the default build profile, optimizer off):

```bash
npx hardhat --build-profile default --network bscTestnet verify etherscan <address> <constructor args…>
```

More commands (evaluation, snapshots, the Phase 4 end-to-end run): [`docs/COMMANDS.md`](docs/COMMANDS.md).

### Try it in 5 minutes

You need a browser wallet (MetaMask) or, on a phone, the MetaMask app's built-in browser.

1. **Open <https://earnmark-app.vercel.app/agent/3524>** and press **Connect MetaMask**. It only shares your address.
2. **Get free test BNB (tBNB) for gas.** A full try uses about 0.001 tBNB.
   - No BNB on mainnet? Message BNB Chain's official Telegram bot
     [@bnbchain_official_bot](https://t.me/bnbchain_official_bot):
     `I would like to get tBNB to my wallet 0x…` (your address). It replies with a transaction hash.
   - Holding 0.002 BNB on BSC mainnet? The [BNB Chain testnet faucet](https://www.bnbchain.org/en/testnet-faucet)
     gives up to 0.3 tBNB a day.
3. **Step II, Get test cUSDC.** Your wallet asks three times: mint free test USDC, allow, and wrap it into encrypted
   cUSDC.
4. **Step III, Pay the agent.** One free signature (so the app can decrypt your balance for you), then one payment.
   You get a receipt.
5. **Step IV, Review.** Pick your stars and confirm one transaction.

The band changes when someone publishes (step V, after every 3 new reviews), and only if the spend-weighted average
crosses a half-star line. No wallet? The landing page shows the live band, every real receipt on BscScan, and a real
first-time run.

## Reports

[Phase 0](docs/PHASE0_REPORT.md) (the encrypted probe) · [Phase 1](docs/PHASE1_REPORT.md) (contracts, local tests) ·
[Phase 2](docs/PHASE2_REPORT.md) (testnet deploy, evaluation) · [Phase 3](docs/PHASE3_REPORT.md) (design) ·
[Phase 4](docs/PHASE4_REPORT.md) (ready for strangers).

---

Built with Zama FHEVM on BNB Chain · author: Paul Adesola · [MIT license](LICENSE). Started from Zama's
[fhevm-hardhat-template](https://github.com/zama-ai/fhevm-hardhat-template); its files keep their BSD 3-Clause Clear
license ([`LICENSE-ZAMA-TEMPLATE`](LICENSE-ZAMA-TEMPLATE)).
