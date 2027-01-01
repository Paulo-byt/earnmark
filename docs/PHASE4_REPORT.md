# Phase 4 report: ready for strangers, public, frozen

> **Code freeze (from 1 January 2027, tag `v1.0.0-hackathon`): from now on only bug fixes.** No new features, no
> contract logic changes, no redeploys. A bug fix gets its own small commit that says what it fixes. Documentation may
> be corrected where it is wrong.

Date: 1 January 2027 · Chain: BSC testnet (97) · Repo: <https://github.com/Paulo-byt/earnmark> (public) · Live app:
<https://earnmark-app.vercel.app>

Goal of this phase: a judge who has never heard of Earnmark understands it in 60 seconds and can try it in 5 minutes
with an empty wallet; the code is verified, documented, secret-free, public and frozen. No contract was changed or
redeployed in this phase.

## 1. Secret scan

Two scans, run first at the start of the phase and again on the final state just before the repo went public. Both
read the **whole history**, including commits reachable only through the reflog and objects no branch points to.

| Scan | What it checks | Final result (61 commits, 1,212 git objects) |
|---|---|---|
| [gitleaks](https://github.com/gitleaks/gitleaks) v8.30.1 (official build, SHA-256 checked), `gitleaks git . --log-opts="--all --reflog" --redact` | ~200 secret patterns | 2 findings, both false positives: the rule `generic-api-key` matched `token: "0xbD87…"`, the **public contract address** of cUSDCMock, in `deployments/bscTestnet.json` and `web/src/generated/deployment.ts` |
| Own full-object scan (every blob, commit and binary git holds) | The real deployer key and all 36 test-wallet keys; every `.env` value of 16+ characters (the deployer key and the **Etherscan API key**) as plain text; every 64-hex string (is it a private key of any address in the repo?); seed phrases; API-key patterns; secret-looking assignments; private file paths; the owner's email | **0** key hits, **0** `.env` value hits (Etherscan key included), 182 64-hex strings of which **0** derive to any of the 58 addresses in the repo, **0** seed phrases, **0** API-key patterns, **0** personal-data hits, 1 assignment hit that is prose ("well-formed" in `scripts/env-check.ts`) |

- `.env` and `.keys/` have never been committed. `.env.example` lists all 6 variables, empty, one comment each.
- `.gitignore` now also covers Python virtual environments, caches and `.claude/settings.local.json`.
- Every commit is authored as "Juwonlo" with GitHub's noreply address. The owner's email is in no file and no commit.
- The only binary that is not an image, `docs/design/UI-UX-Reference-v1.0.docx`, holds the author name "Paul Adesola"
  and nothing else personal.
- The throwaway wallet key used in section 4 was deleted after the run; the scan checked the key while it existed.

## 2. Source verification

All four Earnmark contracts are source-verified on **BscScan** and on **Sourcify**.

| Contract | BscScan |
|---|---|
| ReviewCheckout | <https://testnet.bscscan.com/address/0x3b591acf2c6aaa95ae7e836669fbd88f9b29e4e9#code> |
| ReviewBook | <https://testnet.bscscan.com/address/0x49455cdb1eec9be6e77dc15f8d3c069b275650fe#code> |
| ScorePublisher | <https://testnet.bscscan.com/address/0x06c79919309ed4a5e96e18c5dc29077c919e9642#code> |
| FeeVault | <https://testnet.bscscan.com/address/0xc1a1dd6b2ee238c55055a0934b6ab6e0599362dd#code> |

- **Checked by hand on 1 January 2027 by Paul: all four pages show the green tick and "Source Code Verified".**
- Etherscan API v2 (`getsourcecode`, chain 97) returns for all four: compiler `v0.8.27+commit.40a35a09`, optimizer
  off, EVM `cancun`, the full source, and constructor arguments identical to `deployments/bscTestnet.json` (decoded and
  compared).
- Command: `npx hardhat --build-profile default --network bscTestnet verify etherscan --contract <file>:<name> <address> <args>`.
  `--build-profile default` is needed because hardhat-verify 3 defaults to the `production` profile, which turns
  the optimizer on and would not match the deployed bytecode. The API key was read from `.env` and never printed.

## 3. Stranger-journey fixes (commit `eb19280`, plus `204ad46`)

Walking the app as someone with an empty wallet who has never used it:

| Moment | Before | After |
|---|---|---|
| Landing page | Explained Earnmark, but had no "how do I try it" path | New **Try it** section (nav link "Try it", `/#try`): 5 steps with times, "When does the band change?", an **Open the app** button, and a card showing a real first-time run with every transaction linked |
| Wallet has no tBNB | One link to the web faucet, which needs 0.002 BNB on BSC mainnet | Whenever the balance is under 0.001 tBNB: BNB Chain's official Telegram bot first, with the exact message prefilled with the user's own address and a copy button, then the web faucet |
| Pressing a button with no gas | The wallet opened, then failed | The app checks the balance first. Wallet never opens: "Your wallet has 0.000000 tBNB, and this step needs about 0.000006 tBNB for gas. Get free test BNB (step I explains how), then try again. Nothing was sent." |
| Saying no in the wallet | "You rejected the request in your wallet." | "You said no in your wallet, so nothing was sent…" |
| Other errors | The library's raw message, cut at 300 characters | Plain sentences for: wrong network, RPC down or slow, a transaction not confirmed in time, a reused or someone else's receipt, and Zama relayer failures (encrypt, decrypt, publish; decrypt stops after 2 minutes and publish after 5, each with "try again") |
| Wallet prompts | Not announced | Each step says beforehand how many times the wallet will ask, and what each prompt is |
| Waiting | No timer | A running timer on each step, the time the finished step took, and honest notes ("encryption runs in your browser, no wallet prompt: often 10–30 s on a laptop, longer on a phone") |
| After a review | "Review counted" disappeared when the receipt list refreshed (found by the test in section 4) | The confirmation stays |

Checked after the changes: web build, 12 layout checks (no overflow, no touch target under 44 px, a visible focus
ring on all 35 landing and 28 app tab stops, layout shift ≤ 0.0087, no console errors), and the nav at 900–1,100 px
and the Try section at 1,440 px (light, dark) and 375 px.

## 4. Fresh-wallet end-to-end test on testnet

`scripts/e2e/stranger-journey.mjs` drove the **real web app** (headless Edge) with a **brand-new wallet** that started
at 0 tBNB. The wallet was injected into the page and signed in Node; nothing was mocked on the chain side.

Approved batch: 7 transactions, about 0.00034 tBNB, at most 0.0004. **Spent: 0.0003271791 tBNB** (3,271,791 gas at
0.1 gwei). The deployer funded 0.001 tBNB and the leftover 0.0006749209 tBNB was swept back; the throwaway wallet
ends at 0 and its key file is deleted.

Throwaway wallet: [`0x495e49E6b4FC085FF8DC30A6eD9E5e8C5F47b2C8`](https://testnet.bscscan.com/address/0x495e49E6b4FC085FF8DC30A6eD9E5e8C5F47b2C8)

| # | Step | Transaction | Gas | tBNB |
|---|---|---|---|---|
| 1 | Deployer funds the new wallet with 0.001 tBNB | [`0x67e2507a…212c49a`](https://testnet.bscscan.com/tx/0x67e2507aef347c6db6954c9f5c082b39c4edbe4d44965b4ac3127f96f212c49a) | 21,000 | 0.0000021 |
| 2 | Mint 100 test USDC (app step II) | [`0xc6a4c418…0ef2da`](https://testnet.bscscan.com/tx/0xc6a4c418747d3a8d84490c4449f6325219f4f7588ef8b0436b42bb07fb0ef2da) | 52,575 | 0.0000052575 |
| 3 | Allow cUSDC to take it | [`0xdf5694e9…241e8`](https://testnet.bscscan.com/tx/0xdf5694e9087c9553c193993892866bca24b9535aea8ac130c36704d1688241e8) | 46,892 | 0.0000046892 |
| 4 | Wrap into encrypted cUSDC | [`0xe0bf8ecd…eedf92`](https://testnet.bscscan.com/tx/0xe0bf8ecd2fec4ebc7640bdeeea000a04f6c8232ae0f37aa92febfe77ebeedf92) | 374,961 | 0.0000374961 |
| 5 | Pay 5 cUSDC to agent 3524 (app step III) → receipt #19 | [`0x742d580e…634792`](https://testnet.bscscan.com/tx/0x742d580ec57e2672e1ccadd627b817ec5a1f6db257cfb859ed070f20ec634792) | 1,794,981 | 0.0001794981 |
| 6 | Review receipt #19 (app step IV) | [`0x474a157d…f0c75`](https://testnet.bscscan.com/tx/0x474a157d57eabc4391d46d156a0e4d41fc7d56fee018bb474bd2fe5b74ff0c75) | 960,382 | 0.0000960382 |
| 7 | Sweep the leftover tBNB back to the deployer | [`0x8f125143…53c9d`](https://testnet.bscscan.com/tx/0x8f1251434c5f529cbdb9ac550bc1948ef05c483cf52c7ba462036b2934553c9d) | 21,000 | 0.0000021 |

What the run checked, all passed:

- **Empty wallet:** the app showed how to get free tBNB, naming the Telegram bot and the wallet's own address.
- **No gas:** pressing "Get test cUSDC" with 0 tBNB gave the plain error above, and the wallet was asked **0** times.
- **Saying no:** a forced rejection gave "You said no in your wallet, so nothing was sent…".
- **Get cUSDC:** 3 transactions, 13 s. **Pay:** balance decrypted for the payer only, then 42 s in total, of which
  29 s was encryption in the browser.
- **Review:** on chain afterwards, receipt #19 is marked used and the agent's review count went from 17 to 18. The stars
  are sealed; the landing card does not show them.

Two honest notes:

- A first attempt stopped at "Connect" before sending anything (the script compared text case-sensitively while the
  page shows it in capitals). Cost: nothing.
- In the recorded run the review landed, but the script timed out waiting for the on-page confirmation, because the
  receipt list refreshed and replaced it. That was a real app bug and is fixed (the confirmation now stays). The review
  transaction was found by reading the chain.

Evidence: [`docs/qa/e2e-stranger.jsonl`](qa/e2e-stranger.jsonl) (every step, hash and timing; its last line's totals
were re-read from the chain) and screenshots in [`docs/design/screens/journey/`](design/screens/journey/).

## 5. Self-review cost

`scripts/self-review-cost.ts` runs the **real contracts** on the local mock FHEVM (no testnet spend) to find the fee an
agent pays to lift its own band by 1, 2 and 3 half-stars against 10, 100 and 1,000 cUSDC of honest volume. Each case
checks the band the contracts publish, and that one micro-cUSDC less falls short. Result: fee =
2% × honest volume × (target − 3) / (5 − target), for example 0.67 cUSDC for +1 half-star at 100 cUSDC of honest
volume and 60 cUSDC for +3 at 1,000. Table in the README; data in
[`docs/eval/self-review-cost.json`](eval/self-review-cost.json).

## 6. README

[`README.md`](../README.md) was rewritten for a judge reading cold, in this order:

1. Name, pitch ("Only paying customers leave a mark."), live link and a landing screenshot.
2. The problem in three lines from arXiv 2606.26028: 59.2% Sybil reviewers, 100.0% of feedback without payment proof
   or task linkage (§7.4), $0.0042 median cost to fake or wreck a reputation on BNB Chain.
3. How it works in 4 steps, with a Mermaid diagram.
4. A privacy table: what is encrypted, what is public, who can decrypt what.
5. The self-review cost table, compared with $0.0042 and the measured 2 → 6 for 60 cUSDC.
6. Evaluation: scenarios 1–5, rule breaking 12/12, privacy 11/11, 92 tests.
7. Deployed contracts with BscScan links, plus the ERC-8004 registries and tokens.
8. Honest limits (testnet only, wash trading priced not blocked, the agent sees its incoming amounts, reviewers are not
   anonymous, and more).
9. Prior work: MARC Protocol and Receipt8004, credited by name and link after reading their own READMEs (and MARC's
   reputation contract), with a table comparing what each keeps public or encrypted.
10. Run it yourself, and "Try it in 5 minutes" with the Telegram bot message.
11. Built with Zama FHEVM on BNB Chain · author: Paul Adesola · MIT license.

Also: the command list and repo layout moved to [`docs/COMMANDS.md`](COMMANDS.md); the project is now **MIT licensed**
(© Paul Adesola), with Zama's BSD 3-Clause Clear license kept as `LICENSE-ZAMA-TEMPLATE` for the files that came from
their template; the landing's credits say "source-verified on BscScan and Sourcify".

## 7. Final checks, visibility and tag

- `npm test`: **92 passing**. Web build: passes. Secret scans: as in section 1, on the final state.
- All commits pushed to `main`; Vercel reported **success**; the live landing shows the Try it section, the real-run
  card (receipt #19) and the Telegram bot. The old address <https://verified-spend-reviews.vercel.app> serves the same.
- **The repository is public** since 1 January 2027: <https://github.com/Paulo-byt/earnmark>. Checked logged out (plain
  requests with no GitHub credentials): the repo page, the raw README and the API all answer 200.
- **Tag `v1.0.0-hackathon`** points at the commit that adds this report, and is pushed.

## 8. What you must check or do by hand

1. **Open the repo logged out.** In a private browser window, go to <https://github.com/Paulo-byt/earnmark>. Check that
   the README shows the landing screenshot and that the "How it works" diagram draws as boxes and arrows.
2. **Check the tag.** On that page, click the branch menu (it says `main`), pick the **Tags** tab, and check
   `v1.0.0-hackathon` is there.
3. **Optional, make a Release** (makes the tag easier to find):
   1. On the repo page, click **Releases** (right side), then **Draft a new release**.
   2. Choose the tag `v1.0.0-hackathon`.
   3. Title: `Earnmark v1.0.0 (hackathon)`.
   4. Press **Publish release**.
4. **Try the app once yourself like a judge would**, on a phone or a laptop, following "Try it in 5 minutes" in the
   README. If anything is confusing, tell me; a fix counts as a bug fix under the freeze.
5. **Submit on the hackathon page** before 15 January 2027, with: the repo link, the live app link
   <https://earnmark-app.vercel.app>, and the demo agent **3524**. The README's first two sections work as the
   short description.
6. **Nothing to top up.** Judges pay their own gas with free tBNB. The deployer wallet's test tBNB is only needed if
   you run more testnet scripts.
7. **Never commit `.env` or `.keys/`.** They stay on your computer only. If you ever think a key leaked, tell me and
   move the test funds to a new wallet.
