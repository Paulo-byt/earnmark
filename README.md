# Earnmark

**Only paying customers leave a mark.** A review score for ERC-8004 AI agents on BNB Smart Chain.
(Earnmark: a mark you earn by paying. Formerly "Verified-Spend Agent Reviews".)

- Only paying customers can review, one review per payment.
- Each review is weighted by the reviewer's encrypted spend, capped per payer, and computed with
  Zama FHE.
- Only a coarse score band is publicly decrypted and posted to the ERC-8004 Reputation Registry.

Built for the BNB Privacy Hackathon, Zama track ("Confidential Onchain Finance"), on BSC testnet
(chain 97).

**Phase 0** proves the risky chain on BSC testnet. It is complete; the results are in
[`docs/PHASE0_REPORT.md`](docs/PHASE0_REPORT.md).

```text
encrypt -> compute on ciphertexts -> public decryption with Zama's KMS proof -> ERC-8004 feedback
```

**Phase 1** builds the product contracts and tests them in local mock mode. It is complete; the
results are in [`docs/PHASE1_REPORT.md`](docs/PHASE1_REPORT.md) and the design is in
[`docs/design/phase1-contracts.md`](docs/design/phase1-contracts.md).

**Phase 2** deploys the contracts to BSC testnet (source-verified on Sourcify), registers the demo
agent 3524 "Kestrel Trend Agent (demo)", adds a plain functional web app (`web/`), and runs the
evaluation on testnet: results in [`docs/eval/results.md`](docs/eval/results.md), report in
[`docs/PHASE2_REPORT.md`](docs/PHASE2_REPORT.md), hosting steps in
[`docs/DEPLOY_VERCEL.md`](docs/DEPLOY_VERCEL.md).

**Phase 3** renames the product Earnmark and gives it its design: the hallmark seal, a landing page
that tells the story with real testnet activity, light and dark themes, and the restyled app (every
wallet flow unchanged; no contract changes). Report, scorecard and Lighthouse results in
[`docs/PHASE3_REPORT.md`](docs/PHASE3_REPORT.md); the ticked design checklist is
[`docs/design/phase3-checklist.md`](docs/design/phase3-checklist.md).

**Live (testnet, test money only): <https://earnmark-app.vercel.app>**. The old address
<https://verified-spend-reviews.vercel.app> still works and shows the same site.

## Layout

| Path                                        | What it is                                                     |
| ------------------------------------------- | -------------------------------------------------------------- |
| `contracts/ReviewCheckout.sol`              | Pays an agent in cUSDC (98% agent, 2% fee vault), issues receipts |
| `contracts/FeeVault.sol`                    | Holds fees; nobody can decrypt them                            |
| `contracts/ReviewBook.sol`                  | One encrypted, spend-weighted review per receipt              |
| `contracts/ScorePublisher.sol`              | Reveals only the band and posts it to ERC-8004                 |
| `contracts/test/`                           | Test-only token and ERC-8004 registry copies                   |
| `contracts/probe/EncryptedProbe.sol`        | The Phase 0 probe                                              |
| `test/ReviewSystem.ts`                      | Phase 1 tests: flows, attacks, weights, privacy                |
| `test/BandEquivalence.ts`                   | 200 random scenarios vs a plain-number model                   |
| `test/EncryptedProbe.ts`                    | Phase 0 mock-mode tests                                        |
| `scripts/bsc/`                              | BSC testnet scripts                |
| `deployments/bscTestnet.json`               | Testnet addresses and transactions |
| `deployments/eval.json`                     | Evaluation state: customers, receipts, tx hashes (no keys) |
| `web/`                                      | Next.js app (wagmi + Zama SDK in the browser), deployable on Vercel |
| `docs/`                                     | Reports, evaluation results, gas log, notes |

## Commands

```powershell
npm install
npm test                                   # all mock FHEVM tests (no network, no key), ~5 min
npm run test:phase1                        # only the Phase 1 tests
npm run phase1-gas                         # Phase 1 gas + HCU in mock mode
                                           # -> docs/phase1-gas-mock.json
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

npm run export-web                         # copy addresses + ABIs into web/src/generated/
cd web; npm install; npm run dev           # the app on http://localhost:3000
```

Every testnet script:

- prints the balance, the estimated cost and the Phase 2 budget line first, and sends only with `--yes`;
- aborts if the balance is below the estimate plus a 30% margin;
- test-runs each transaction off-chain (`eth_call`) before sending it.

Generated test wallets (customers, sybils) keep their keys only in `.keys/` (git-ignored; the scripts
refuse to write a key unless `git check-ignore` confirms it).

## Secrets

1. Copy `.env.example` to `.env`; `.env` is git-ignored.
2. Paste a **test** key after `DEPLOYER_PRIVATE_KEY=`.

## Credits

Built on [zama-ai/fhevm-hardhat-template](https://github.com/zama-ai/fhevm-hardhat-template)
(BSD-3-Clause-Clear, see `LICENSE`).
