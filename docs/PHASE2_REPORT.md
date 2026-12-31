# Phase 2 report — one complete journey live on BSC testnet

Status: **all on-chain work done; two gate items wait for the user's own checks** (browser journey, Vercel).
Functional only: plain screens with browser default styles. Design is Phase 3.

## 1. Deployed contracts (BSC testnet, chain 97)

All four are **source-verified on Sourcify with an exact match** (creation and runtime bytecode), default build profile
(solc 0.8.27, cancun, no optimizer), the same artifacts the Phase 1 tests ran against.

| Contract | Address | Sourcify |
|---|---|---|
| FeeVault | [0xc1a1dd6b2ee238c55055a0934b6ab6e0599362dd](https://testnet.bscscan.com/address/0xc1a1dd6b2ee238c55055a0934b6ab6e0599362dd) | [exact match](https://sourcify.dev/server/repo-ui/97/0xc1a1dd6b2ee238c55055a0934b6ab6e0599362dd) |
| ReviewCheckout | [0x3b591acf2c6aaa95ae7e836669fbd88f9b29e4e9](https://testnet.bscscan.com/address/0x3b591acf2c6aaa95ae7e836669fbd88f9b29e4e9) | [exact match](https://sourcify.dev/server/repo-ui/97/0x3b591acf2c6aaa95ae7e836669fbd88f9b29e4e9) |
| ReviewBook | [0x49455cdb1eec9be6e77dc15f8d3c069b275650fe](https://testnet.bscscan.com/address/0x49455cdb1eec9be6e77dc15f8d3c069b275650fe) | [exact match](https://sourcify.dev/server/repo-ui/97/0x49455cdb1eec9be6e77dc15f8d3c069b275650fe) |
| ScorePublisher | [0x06c79919309ed4a5e96e18c5dc29077c919e9642](https://testnet.bscscan.com/address/0x06c79919309ed4a5e96e18c5dc29077c919e9642) | [exact match](https://sourcify.dev/server/repo-ui/97/0x06c79919309ed4a5e96e18c5dc29077c919e9642) |

Wired: `checkout.setReviewBook` ([tx](https://testnet.bscscan.com/tx/0x2e05d3da02c308fb65ebe4626c37ba4f5fe1734e07f85019b631381d601d6676)),
`book.setScorePublisher` ([tx](https://testnet.bscscan.com/tx/0x3de8ead48c0f1dcef9f2714ac8de3b7ca8fe1e51e21342141a00bcdcc89fec35)).
Parameters (Phase 1 defaults): fee 200 bps, cap 1,000 cUSDC per payer per agent, minimum payment 1 cUSDC, 3 distinct real payers, publish every 3 reviews.

External contracts used: cUSDCMock [0xbD875FBC6048461f703691793049Da082CeF9e78](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78),
USDCMock [0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC](https://testnet.bscscan.com/address/0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC),
ERC-8004 IdentityRegistry [0x8004A818…4BD9e](https://testnet.bscscan.com/address/0x8004A818BFB912233c491871b3d84c89A494BD9e),
ReputationRegistry [0x8004B663…88713](https://testnet.bscscan.com/address/0x8004B663056A597Dffe9eCcC1965A193B7388713).

**Demo agent:** ERC-8004 agent **3524 “Kestrel Trend Agent (demo)”**, owned by the deployer
([register tx](https://testnet.bscscan.com/tx/0xf2a055c8808784e8fc57e04619502bd426eba44c98082dea6ffbb2004886d4c0)). Its registration file is a
base64 data URI on chain; `docs/demo-agent-registration.json` is a byte-identical readable copy (`npm run bsc:show-demo-agent` checks it).
Agent 3523 (Phase 0 probe feedback) was not reused.

## 2. Token decision: keep Zama's cUSDCMock

Step 1 made one real payment with cUSDCMock through our contracts: mint 2 USDCMock → approve → wrap → pay 1 cUSDC to agent 3523
([pay tx](https://testnet.bscscan.com/tx/0x7d70ffe6c19e5855ae802a0e8de4b201d35567c229ba226dfbfb1a6ae03d744f)).
`paused()` was false. The receipt's encrypted amount user-decrypted to exactly **1,000,000** (1 cUSDC) and the deployer's balance to exactly
**1,980,000** (the deployer owns agent 3523, so 98% came back). Encrypted handles pass correctly from cUSDCMock (`@fhevm/solidity` 0.13)
into our checkout (0.14). **Decision: use cUSDCMock.** The fallback (our own OpenZeppelin ERC-7984 test token with a public mint,
`contracts/test/ConfidentialTokenMock.sol`, `npm run bsc:deploy-product -- --token own`) stays ready in case the Zama DAO pauses cUSDCMock.

## 3. Web app (`web/`)

Next.js 16 + wagmi 3 + viem 2.58 + `@zama-fhe/sdk` 3.10 with the `web()` relayer in the browser (versions pinned to Zama's official
Next.js + wagmi example). One agent page (`/` = demo agent, `/agent/<id>` = any agent):

- **Scores side by side.** Raw ERC-8004 score = the registry's `getSummary` over every client from `getClients`, with entry and client counts.
  Verified-spend score = our ScorePublisher's band as a star range, or "Not enough verified customers yet".
- **Wallet:** MetaMask (injected) connect, "Switch to BSC testnet" prompt (adds the network if the wallet lacks it), tBNB balance, faucet link.
- **Get test cUSDC:** mint → approve (skipped if already allowed) → wrap, each step's status and tx link; "Decrypt my cUSDC balance".
- **Pay:** checks your encrypted balance first (a short balance would silently move 0), encrypts the amount in the browser, pays, shows the receipt id.
- **My receipts:** every receipt of the connected wallet, decrypt amount, leave a 1–5★ encrypted review on unused receipts, decrypt your own score.
- **Publish score:** request → public decryption via the relayer (retries while not ready) → finalize, each step's status.
- Every contract call is **simulated before the wallet sees it**; errors are turned into plain sentences (e.g. "Receipt #2 was already used").

Checked: `next build` clean; headless Edge render of the live page shows agent name, raw score 4.15 (35 entries, 33 clients) next to
"3.5 to 4.0 stars, band 6 of 9", and the no-wallet state. Wallet flows: see gate item 2 (user check).

## 4. Evaluation (full table with tx links: [`docs/eval/results.md`](eval/results.md))

| Scenario | Raw ERC-8004 average | Our band | Truth (plain model) | Result |
|---|---|---|---|---|
| 1. Five honest paying customers | — → 3.66 | 0 → **7** (4.0–4.5★) | 4.190 → band 7 | PASS |
| 2. Sybil flood, 20 wallets, 5★, no payment | 3.66 → **4.69** | 7 → **7** | unchanged | PASS |
| 3. Three new 2★ paying customers | 4.69 → 4.37 | 7 → **5** (3.0–3.5★) | 3.327 → band 5 | PASS |
| 4. Whale 3 × 20,000 cUSDC, 1★ | 4.37 → 4.01 | 5 → **2** (1.5–2.0★) | 1.577 → band 2 = capped payer's band (uncapped: 1) | PASS |
| 5. Wash from 3 owner-funded wallets, 3 × 1,000 cUSDC, 5★ | 4.01 → 4.15 | 2 → **6** (3.5–4.0★) | 3.949 → band 6; **fees paid 60 cUSDC** | PASS (priced, not blocked) |
| 6. Rule breaking (simulation only) | — | — | 12/12 rejected with the specific error | PASS |
| 7. Privacy via the relayer | — | — | 10/10 refused + reviewer positive control | PASS |

Nothing in the table is mock-only. Scenario 6 is simulation (eth_call) against testnet, as required: reused receipt → `ReceiptAlreadyUsed`,
someone else's → `NotReceiptPayer`, no payment → `UnknownReceipt`, wrong agent → `WrongAgent`, early publish → `NotEnoughNewReviews`,
finalize with nothing pending → `NoPendingPublish`, and before each of 3 real finalizes a false band with the real proof → `KMSInvalidSigner`
and a tampered proof → `InvalidKmsContext`.

## 5. Deviations from the prompt, and why

1. **Agent name** "Kestrel Trend Agent (demo)" instead of "Demo Trading Agent" — the user's change (3523 already had that name).
2. **Step 1 had to deploy the contracts first.** The checkout's callback reverts until the review book is wired, so the token check
   included the full deploy + wiring (approved as one batch). The test payment went to agent 3523 (deployer-owned) to keep agent 3524's history clean.
3. **Scripted customers also post their stars publicly to ERC-8004** (value = stars × 100, 2 decimals, tag1 "stars"), so the "raw" column
   shows what a plain ERC-8004 score says. Without it, raw would only contain our own band entry and the sybils.
4. **The deployer wraps cUSDC straight to each scripted customer** (`wrap(to, amount)`) instead of each customer minting/approving/wrapping
   itself: saves 2 transactions per customer. The app's own flow does the full mint → approve → wrap.
5. **Whale used 3 receipts** (PUBLISH_EVERY = 3), all 1★; only the first 1,000 cUSDC counted, which also shows the cap holds across receipts.
6. **Source verification on Sourcify only.** BscScan verification needs an Etherscan API key from the user; not needed for the gate.
7. **No COOP/COEP headers**, so browser encryption runs single-threaded (as in Zama's example app); wallets and in-app browsers keep working.
8. **The ERC-8004 registry sets `agentWallet` to the registering address** on `register()`; payouts for agent 3524 go to the deployer either way.
9. **Two helper reviews and the user's own review come after the evaluation** so the user's Publish button has 3 new reviews; they are
   not part of the evaluation table.
10. No doc contradicted the prompt.

Problems met and fixed (no transaction reverted on chain in Phase 2):
- The public RPC (`bsc-testnet.bnbchain.org`) is load-balanced; a node can lag a block. A balance read right after a transaction twice gave
  a stale value and the sweep of a customer's leftover tBNB was refused **before sending**. Sweeps now compute the leftover exactly from the
  funded amount minus the wallet's own recorded gas. Snapshots now wait for the node to reach the last recorded block. The "balance after"
  printed after the S1 publish was stale for the same reason (missed 0.0000735 tBNB); the totals below use the deployer's true balance.
- One DNS failure reaching `relayer.testnet.zama.org` during the free checks; re-run worked.

## 6. tBNB spent

| Item | tBNB |
|---|---:|
| Deploy 4 contracts + 2 wiring calls | 0.000832 |
| Token check (mint, approve, wrap, pay) | 0.000231 |
| Register demo agent | 0.000053 |
| Evaluation S1–S5 incl. 20 sybils (134 txs, customers' own gas, leftovers swept back) | 0.005593 |
| Dust left in 20 sybil wallets (5% gas margin, not worth sweeping) | 0.000023 |
| Two helper customers | 0.000646 |
| Sent to the user's browser-test wallet (its gas for the journey) | 0.000802 |
| **Total Phase 2** | **0.008179 of the 0.012 budget** |

Deployer balance: 0.0196116 at the start → **0.0114323 tBNB now** (0.0038 of the budget unused, kept for the demo recording).
Measured gas: pay ≈ 1.79M, encrypted review ≈ 0.96M, wrap ≈ 0.39M, requestPublish ≈ 0.76–0.78M, finalizePublish ≈ 0.65–0.74M,
raw giveFeedback ≈ 0.17–0.19M. Real FHE gas came in at 0.5–0.95× of the Phase 1 mock numbers (review is about half).

## 7. Open risks for Phase 3

- **Public RPC lag**: reads can be a block behind for a few seconds. The app re-reads on "Refresh" and after each action; a dedicated RPC
  (e.g. a free provider key) would remove it. Never a key in the frontend: use a key-less public endpoint or a server-side proxy.
- **Browser encryption speed on phones** (single-threaded WASM): measured in the user's phone check (gate 6). COOP/COEP would enable threads
  but can break wallets' in-app browsers.
- **cUSDCMock is owned and pausable by the Zama DAO.** Fallback token is ready (section 2).
- **Wash trading is priced, not blocked**: 3 × 1,000 cUSDC moved the band 2 → 6 for 60 cUSDC in fees. A higher fee, a smaller cap, or
  more required distinct payers raise the price; this is a product decision for Phase 3.
- **The agent learns its total income** (it can decrypt its own cUSDC balance); never individual scores or weights.
- **FeeVault has no withdrawal** (by design for now; future work).
- **"My receipts" scans every receipt with one multicall**: fine for a demo, needs an index (events or a per-payer list) at scale. Likewise
  the raw score's `getSummary` over all clients grows with the number of clients.
- **Demo parameters are small** (3 distinct payers, publish every 3 reviews) so the demo moves quickly.

## 8. Gate checklist

| Gate | Status | Evidence |
|---|---|---|
| All contracts deployed and source-verified on BSC testnet | **PASS** | Section 1: 4 × Sourcify `exact_match` (API `match/creationMatch/runtimeMatch = exact_match`) |
| I can complete get cUSDC → pay → review → publish myself in a normal browser | **PENDING (user)** | Wallet 0xCe04…Ee5f funded with 0.0008 tBNB; 2 helper reviews in place so the user's review makes 3 new |
| Sybil flood raised the raw score while our band stayed the same | **PASS** | Raw 3.66 → 4.69 (6 → 26 entries), band 7 → 7, reviews 5 → 5 |
| Three new 2-star paying customers moved our band down | **PASS** | Band 7 → 5, [publish tx](https://testnet.bscscan.com/tx/0xb0117d29d179e37b9babdcc2f9c13adc40893ecbed87bd6e062a73f9be157bf4) |
| Evaluation table exists with real testnet results (mock-only items labelled) | **PASS** | `docs/eval/results.md`, all rows on testnet, none mock-only |
| App deployed on Vercel and works in an incognito window and on my phone | **PENDING (user)** | Steps in `docs/DEPLOY_VERCEL.md`; no environment variables needed |
| Spent within the 0.012 tBNB budget; generated keys not in git | **PASS** | 0.008179 tBNB spent. `git check-ignore -v .keys/bscTestnet-wallets.json` → `.gitignore:58:.keys/`; 0 tracked files and 0 commits in the whole history touch `.keys/` or `*.keys.json`; the key file (35 wallets) exists only locally |
