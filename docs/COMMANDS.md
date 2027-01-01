# Earnmark: commands and layout

## Layout

| Path | What it is |
|---|---|
| `contracts/ReviewCheckout.sol` | Pays an agent in cUSDC (98% agent, 2% fee vault), issues receipts |
| `contracts/FeeVault.sol` | Holds fees; nobody can decrypt them |
| `contracts/ReviewBook.sol` | One encrypted, spend-weighted review per receipt |
| `contracts/ScorePublisher.sol` | Reveals only the band and posts it to ERC-8004 |
| `contracts/test/` | Test-only token and ERC-8004 registry copies |
| `contracts/probe/EncryptedProbe.sol` | The Phase 0 probe |
| `test/ReviewSystem.ts` | Flows, attacks, weights, privacy |
| `test/BandEquivalence.ts` | 200 random scenarios vs a plain-number model |
| `test/EncryptedProbe.ts` | Phase 0 mock-mode tests |
| `scripts/bsc/` | BSC testnet scripts |
| `scripts/self-review-cost.ts` | Self-review cost table on the mock FHEVM |
| `scripts/e2e/stranger-journey.mjs` | Phase 4 end-to-end run of the web app with a brand-new wallet |
| `deployments/bscTestnet.json` | Testnet addresses, constructor arguments and transactions |
| `deployments/eval.json` | Evaluation state: customers, receipts, tx hashes (no keys) |
| `web/` | Next.js app (wagmi + Zama SDK in the browser), deployed on Vercel |
| `docs/` | Reports, evaluation results, design, QA evidence |

## Commands

```powershell
npm install
npm test                                   # all mock FHEVM tests (no network, no key), ~5 min
npm run test:phase1                        # only the Phase 1 tests
npm run phase1-gas                         # gas + HCU in mock mode -> docs/phase1-gas-mock.json
npx hardhat run scripts/self-review-cost.ts   # self-review cost table -> docs/eval/self-review-cost.json
npm run env:check                          # is the key in .env usable? (never prints it)

npm run bsc:check-registries               # read-only
npm run bsc:check-cusdc                    # read-only
npm run bsc:read-registry                  # read-only
npm run bsc:show-demo-agent                # read-only: the demo agent as stored on chain
npm run bsc:snapshot -- "label"            # read-only: raw score, our band, review count
npm run bsc:eval-checks                    # rule-breaking simulations + privacy refusals (no transactions)
npm run bsc:eval-report                    # writes docs/eval/results.md (no transactions)

# These send transactions ONLY with --yes; without it they print the batch and its cost.
npm run bsc:deploy-product -- --yes        # FeeVault, ReviewCheckout, ReviewBook, ScorePublisher + wiring
npm run bsc:token-check -- --yes           # one real cUSDCMock payment through the checkout
npm run bsc:register-agent -- --yes        # the demo agent
npm run bsc:customers -- s1 --yes          # a plan from scripts/bsc/eval-plan.ts
npm run bsc:sybil -- --count 20 --yes      # sybil flood of raw ERC-8004 feedback
npm run bsc:publish -- s1 --yes            # request -> public decrypt -> finalize

# Verify on BscScan (ETHERSCAN_API_KEY in .env; the deploy used the default profile, optimizer off)
npx hardhat --build-profile default --network bscTestnet verify etherscan --contract contracts/FeeVault.sol:FeeVault <address> <args…>

npm run export-web                         # copy addresses + ABIs into web/src/generated/
cd web; npm install; npm run dev           # the app on http://localhost:3000

# Phase 4 end-to-end run (sends 7 testnet transactions from the deployer and a throwaway wallet; the app must be
# served on APP_URL, default http://localhost:3000)
node scripts/e2e/stranger-journey.mjs <outDir>
```

Every testnet script in `scripts/bsc/`:

- prints the balance and the estimated cost first, and sends only with `--yes`;
- aborts if the balance is below the estimate plus a 30% margin;
- test-runs each transaction off-chain (`eth_call`) before sending it.

Generated test wallets (customers, sybils, the e2e throwaway) keep their keys only in `.keys/` (git-ignored).

## Secrets

1. Copy `.env.example` to `.env`; `.env` is git-ignored.
2. Paste a **test** key after `DEPLOYER_PRIVATE_KEY=` (and, to verify contracts, an Etherscan API v2 key after
   `ETHERSCAN_API_KEY=`). Never commit either.
