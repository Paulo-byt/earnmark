# Demo story plan: a new agent, four beats

Status: **plan only, nothing sent.** Written 1 January 2027 for Phase 5. Numbers below come from running this exact story
through the real contracts on the local mock FHEVM ([`scripts/demo-story-sim.ts`](../../scripts/demo-story-sim.ts),
output [`demo-sim.json`](demo-sim.json)); the story's inputs live in one file,
[`scripts/bsc/demo-plan.ts`](../../scripts/bsc/demo-plan.ts), which the testnet run will read too.

Agent 3524 ("Kestrel Trend Agent (demo)") stays as the stress-tested agent. This story runs on a **new** agent.

## The agent

| Field | Value |
|---|---|
| Name | **Wren Market Research (demo)** |
| Description (on chain, in the registration file) | "A demo agent for Earnmark on BNB testnet. It does no real work: its customers are test wallets run by the Earnmark team to show verified-spend reviews." |
| Registry | Official ERC-8004 Identity Registry `0x8004A818…BD9e`, registered by the deployer (so the deployer is the agent's payout wallet, like agent 3524) |
| Expected id | **3534** (the registry's next id when checked; if someone registers first, it will be the next free one) |

## The wallets

All new, made for this run only, keys kept in the git-ignored `.keys/` and **deleted after the run**. Each gets exactly
the tBNB its own transactions need; leftovers are swept back to the deployer.

| Wallet | Role | Test cUSDC | Stars |
|---|---|---|---|
| deployer `0x2C10…fA30` | Registers the agent, mints and wraps test money, publishes | — | — |
| demo-ana | Honest customer | pays **900** | 3★ |
| demo-ben | Honest customer | pays **600** | 4★ |
| demo-cai | Honest customer | pays **500** | 3★ |
| demo-fake-1 … demo-fake-6 | Never pay. Two try Earnmark (beat 2); all six post raw 5★ (beat 3) | — | 5★ |
| demo-whale | Pays **15,000** in three payments of 5,000 (beat 4) | pays 15,000 | 5★ each |

Test cUSDC is free (minted as test USDC, wrapped 1:1). The honest customers are simulated, as on any testnet demo; the
video and site must say "demo customers", never imply real ones.

## The four beats, in order

Raw average = the ERC-8004 registry's own `getSummary` over every client, no tag filter (what the site's "Raw ERC-8004"
score shows). Once Earnmark publishes, its band is one of those entries (it posts the band's lower edge and revokes the
previous one), exactly as on agent 3524. The registry truncates to 2 decimals.

### Setup (3 transactions)

1. Deployer registers "Wren Market Research (demo)" (data-URI registration file, like agent 3524).
2. Deployer mints 17,000 test USDC.
3. Deployer approves cUSDC to wrap it.

### Beat 1: honest customers, first band (20 transactions)

For each of demo-ana, demo-ben, demo-cai, in that order (6 transactions each):

1. Deployer wraps the customer's amount into encrypted cUSDC, straight to the customer.
2. Deployer sends the customer the tBNB for its own gas.
3. Customer pays the agent (amount encrypted) → a receipt.
4. Customer reviews with that receipt (stars encrypted).
5. Customer posts the same stars as plain ERC-8004 feedback.
6. Customer sweeps its leftover tBNB back.

Then the deployer publishes: `requestPublish` → public decryption of the band via the Zama relayer →
`finalizePublish` (2 transactions). Three distinct payers, three new reviews: the first band appears.

**Expected after beat 1:** raw average **3.25** (4 entries: 3, 4, 3 and Earnmark's own 3.00); Earnmark band
**5 = 3.0–3.5★** (true spend-weighted average 3.30, never shown).

### Beat 2: fake reviews bounce (4 transactions)

1. Deployer funds demo-fake-1 and demo-fake-2 (gas for this beat and the next).
2. demo-fake-1 calls `submitReview` with **demo-ana's receipt** → fails with `NotReceiptPayer`.
3. demo-fake-2 calls `submitReview` with **receipt #999999**, which doesn't exist → fails with `UnknownReceipt`.

**My choice: send them as real failing transactions.** Each stops at the receipt check, before any encrypted work, so
it costs about 40–60k gas (≈ 0.000005 tBNB). In exchange there is a transaction anyone can open on BscScan marked
"Fail", which a video can show and a judge can check. Before sending, each is simulated to confirm it fails with
exactly that error, and it is sent with a fixed gas limit of 150,000 so it can never cost more. The decoded error name
is recorded in DEMO_RUN.md (BscScan may only show "execution reverted"). If you prefer free simulations only, say so;
the beat then shows the pre-checks instead of transactions.

**Expected after beat 2:** nothing changes (raw 3.25, band 5, review count 3).

### Beat 3: raw average vs Earnmark, the money shot (12 transactions)

1. Deployer funds demo-fake-3 to demo-fake-6 (exactly one feedback's gas each, +5%).
2. All six fake wallets post **5★** straight to the ERC-8004 Reputation Registry. The registry allows it; none of them
   paid.
3. A publish is then simulated (not sent): it would fail with `NotEnoughNewReviews`, because fake wallets can't add a
   single review to Earnmark.
4. demo-fake-1 and demo-fake-2 sweep their leftover tBNB back. The other four were funded to within ~5% of their one
   transaction, so what's left (~0.000001 tBNB each) is less than a sweep would cost; it stays.

**Expected after beat 3:** raw average **3.25 → 4.30** (10 entries); Earnmark band **still 5 = 3.0–3.5★**.

On the site: "Raw ERC-8004: 4.30★" next to "Earnmark: 3.0–3.5★", for the same agent.

### Beat 4: a whale can't buy the score (14 transactions)

1. Deployer wraps 15,000 cUSDC to demo-whale and funds its gas.
2. demo-whale pays 5,000 three times, reviews each receipt **5★** and posts each raw copy (9 transactions).
3. demo-whale sweeps its leftover tBNB back.
4. Deployer publishes (2 transactions).

The cap is 1,000 cUSDC per payer per agent: of the whale's 15,000 (7.5× what the three honest customers paid together),
only the first 1,000 counts. Its second and third reviews count with weight 0.

**Expected after beat 4:** Earnmark band **5 → 6 = 3.5–4.0★** (one half-star); raw average **4.50** (13 entries).
**Without the cap** the same whale would have set the band to **8 = 4.5–5.0★** (computed with the plain model; the
contracts can't be run without the cap).

Honest note for the video: the cap limits a whale to the weight of one 1,000 cUSDC customer. Here the honest customers
paid 2,000 together, so the whale moves the band one step. Against much smaller honest volume, a capped whale would
still move it further. The cap limits a whale; it doesn't make it irrelevant.

## Cost

Gas per step is the highest measured on testnet so far (Phase 2 and 4), rounded up; gas price now 0.1 gwei.

| Part | Transactions | Gas (estimate) | tBNB |
|---|---|---|---|
| Setup: register (650k), mint, approve | 3 | 750,000 | 0.0000750 |
| Beat 1: 3 × (wrap 387k, fund, pay 1,795k, review 1,050k, raw 190k, sweep) + publish 1,600k | 20 | 11,992,000 | 0.0011992 |
| Beat 2: 2 funds + 2 failing reviews (150k limit each) | 4 | 342,000 | 0.0000342 |
| Beat 3: 4 funds + 6 raw feedbacks + 2 sweeps | 12 | 1,266,000 | 0.0001266 |
| Beat 4: wrap, fund, 3 × (pay, review, raw), sweep + publish | 14 | 11,134,000 | 0.0011134 |
| **Total** | **53** | **25,484,000** | **≈ 0.0025 tBNB** |
| **With a 30% safety margin** | | | **at most 0.0033 tBNB** |

Deployer balance now (read from chain, block 151,793,222): **0.0188814465 tBNB** → about **0.0164** after the run.
Test USDC: 0 now; minting 17,000 is free apart from gas (included above).

The testnet runner will print this batch from live estimates and send nothing until run with `--yes`; if its total is
more than 10% above this table, I stop and tell you.

## If something differs

The run stops and I tell you before continuing if: any band or raw average differs from "Expected" above, a failing
review fails with a different error (or succeeds), any other transaction fails, or the agent id isn't 3534 (then I
re-check nothing else depends on it; only the registration file's self-reference would differ, as the register script
already warns).
