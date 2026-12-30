# Verified-Spend Agent Reviews: Phase 0

A review score for ERC-8004 AI agents on BNB Smart Chain.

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

## Layout

| Path                                        | What it is                         |
| ------------------------------------------- | ---------------------------------- |
| `contracts/probe/EncryptedProbe.sol`        | The Phase 0 probe                  |
| `contracts/test/MockReputationRegistry.sol` | Test-only ERC-8004 registry mock   |
| `test/EncryptedProbe.ts`                    | Mock-mode tests                    |
| `scripts/bsc/`                              | BSC testnet scripts                |
| `deployments/bscTestnet.json`               | Testnet addresses and transactions |
| `docs/`                                     | Report, gas log, notes             |

## Commands

```powershell
npm install
npm test                                   # mock FHEVM tests (no network, no key)
npm run env:check                          # is the key in .env usable? (never prints it)

npm run bsc:check-registries               # read-only
npm run bsc:check-cusdc                    # read-only
npm run bsc:deploy-probe -- --dry-run      # estimate only
npm run bsc:deploy-probe                   # 1 transaction
npm run bsc:register-agent                 # 1 transaction
npm run bsc:probe-run -- --a 1500 --b 1000 # 3 transactions (submit, finalize, post)
npm run bsc:read-registry                  # read-only
npm run bsc:estimate-extras                # read-only
```

Every testnet script:

- prints the balance and the estimated cost first;
- aborts if the balance is below the estimate plus a 30% margin;
- test-runs each transaction off-chain (`eth_call`) before sending it.

## Secrets

1. Copy `.env.example` to `.env`; `.env` is git-ignored.
2. Paste a **test** key after `DEPLOYER_PRIVATE_KEY=`.

## Credits

Built on [zama-ai/fhevm-hardhat-template](https://github.com/zama-ai/fhevm-hardhat-template)
(BSD-3-Clause-Clear, see `LICENSE`).
