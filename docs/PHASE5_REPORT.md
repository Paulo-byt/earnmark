# Phase 5 report: the demo story, video kit and submission drafts

Status: **done, except the steps only Paul can do** (video, X thread, form), listed at the end.

The freeze held: no contract logic or app logic changed, and nothing was redeployed. This phase registered one new
demo agent, sent the planned demo transactions, pointed the site at the new story (config and data), added docs and
assets, and fixed one real layout bug.

## 1. Plan (Step 1)

[`docs/demo/DEMO_PLAN.md`](demo/DEMO_PLAN.md): four beats on a new agent, checked first on the local mock FHEVM
([`demo-sim.json`](demo/demo-sim.json)); approved by Paul with the wording rules for the customers, the whale and the
Beat 3 headline.

## 2. Demo run on BSC testnet (Step 2)

[`docs/demo/DEMO_RUN.md`](demo/DEMO_RUN.md) logs every transaction.

- Agent **3534 "Wren Market Research (demo)"**, registered in
  [`0x6a076af3…579a87`](https://testnet.bscscan.com/tx/0x6a076af328a7f13256ff6b66f41b96b4d6da2ac9924b36558c4178d1fb579a87).
  The customers are demo wallets run by Paul.
- **53 transactions** (51 succeeded, 2 failed on purpose), **0.0023995546 tBNB** (plan ≈ 0.0025, stop rule 10% over).
- Every beat, read back from the chain, matched the simulation:

| After | Raw ERC-8004 average | Earnmark band | Earnmark reviews |
|---|---|---|---|
| Beat 1 (3 paying customers, publish) | 3.25 (4 entries) | 3.0–3.5★ | 3 |
| Beat 2 (2 refused Earnmark reviews) | 3.25 | 3.0–3.5★ | 3 |
| Beat 3 (6 unpaid 5★ raw posts) | **4.30** (10 entries) | **3.0–3.5★** | 3 |
| Beat 4 (whale, 3 × 5,000 cUSDC, publish) | 4.50 (13 entries) | 3.5–4.0★ (4.5–5.0★ without the cap) | 6 |

- Leftover tBNB swept back; 4 wallets kept about 0.0000011 tBNB each (less than a sweep costs). The demo keys file
  was deleted. Deployer balance: **0.0164773595 tBNB**, unchanged since the run.
- One script error after the last transaction (the report step crashed on a variable used before it was defined). No
  transaction was affected; fixed, and the report was regenerated with `--report`.

## 3. The site features the new story (Step 3), tag `v1.0.1-demo`

Commit `7f868b9`, deployed by Vercel (status: success), live on both https://earnmark-app.vercel.app and the old
https://verified-spend-reviews.vercel.app.

- **"Same agent. Two scores."** now opens with the recorded Beat 3 result ("6 unpaid 5★ reviews: raw average 3.25 →
  4.30. Earnmark band: unchanged at 3.0–3.5★."), with the raw and Earnmark columns, the refused attempts and the whale
  line word for word, then the live cards read from the chain. The lede says the customers are demo wallets run by the
  Earnmark author.
- The event feed and the live proof are for agent 3534 and include the two refused reviews as "Refused" rows.
- Agent **3524** stays reachable as the **stress-tested agent**: a line under the feed on the landing, and a note on
  its agent page. Agent 3534's page says it is a demo agent with demo-wallet customers.
- The "No wallet?" card links the demo story and DEMO_RUN.md. The README has a demo-story section, the agents, the
  Try link on 3534, and the new **Mainnet readiness** section.
- **Bug fixed:** on phones, the seal on the verified-band card covered the "LIVE" badge (a later phone rule removed the
  room reserved for it). It was already on the live site before this phase.
- Checks: 92 tests passing, production build clean, no page overflow at 375 and 1440 px in both themes, no console
  errors.
- Tag `v1.0.1-demo` → `7f868b9`, pushed.

## 4. Video kit (Step 4)

`C:\Users\User\code\verified-spend-reviews\video-kit\` (git-ignored, except
[`VIDEO_BRIEF.md`](../video-kit/VIDEO_BRIEF.md)):

- **VIDEO_BRIEF.md**: the one-line pitch (leading with the difference from Receipt8004), the story in 6 beats with the
  README's exact problem wording, every demo number with its source link, colour tokens in hex for both themes, fonts,
  the seal ring text, motion notes taken from the site's code, what must never be shown, and a scene list that totals
  **exactly 3:00** with a word budget per scene for Paul's narration.
- **assets/** (23 files): wordmark, seal (empty, 3.0–3.5, 3.5–4.0) and favicon in light and dark, as SVG and 2x PNG,
  plus `colour-tokens.json`. The light favicon is a variant made for the video; the site uses the dark one.
- **screens/** (26 PNGs, all 1920×1080): hero, seal and feed, "Same agent. Two scores." after Beat 3 (with and
  without the live cards), the event feed and the refused rows, the app page, wallet, pay and review steps, a receipt
  close-up (all light and dark), and the Sourcify "Exact Match" page of each of the 4 contracts.
  - App screens use a read-only stand-in wallet with demo wallet "ben"'s address: it refused every signature and
    transaction (none were asked for), so nothing was sent or decrypted.
  - The deployer's address is hidden wherever it appeared (agent page "Owner", Sourcify "Deployer").
  - **Not captured:** BscScan pages (it serves a "Just a moment…" check to headless browsers; Sourcify shows the
    same verification) and the star picker (every demo receipt is already used, so it can't be shown honestly from a
    demo wallet). The brief says how to cover both.
- **clips/** (4 silent MP4s, 1920×1080, 30 fps, H.264): the hero motion (10 s, light and dark: ring turning, rows
  arriving, spark, stamp) and a slow camera move over the Beat 3 section (8 s, light and dark). Rendered frame by frame
  on a stepped clock, so the timing matches the site.

## 5. Submission drafts (Step 5)

- [`docs/SUBMISSION.md`](SUBMISSION.md): name, tagline (77 characters), short description (280), full description
  (problem → solution → how FHE is used → what's on chain → results → limits, opening with the Receipt8004
  difference), one section per Zama judging criterion with evidence links, the Mainnet readiness section, and every
  form field (track, tech stack, repo, site, demo agent, contracts, key transactions, video and X placeholders, team:
  Paul Adesola, solo).
- [`docs/demo/X_THREAD.md`](demo/X_THREAD.md): 8 posts (hook, the problem stat, how it works, the Beat 3 result, the
  whale, privacy, links, credit), tagging @zama and @BNBCHAIN with #ZamaDeveloperProgram. Each post is within X's 280
  limit counted X's way (longest 271).
- **GitHub Release** from `v1.0.1-demo`: https://github.com/Paulo-byt/earnmark/releases/tag/v1.0.1-demo
- Requirements read on 1 January 2027 from the HackQuest page and Zama's Season 6 post: 4 links per submission
  (codebase, app website, X post, video pitch); for the Zama track a working BSC testnet deployment, code, docs, a
  3-minute video and an X thread or article. No team-size or open-source rule is stated.

## 6. Mainnet readiness (extra ask)

In the [README](../README.md#mainnet-readiness) and in SUBMISSION.md: what changes for mainnet, measured gas and HCU
per action with rough USD, the parameter choices and why, who can change what, what an audit should focus on, and the
known risks with mitigations. Checked against the code and the chain while writing it:
- The weight is `min(payment, cap left)` under FHE, and the 3-payer gate sits inside the encrypted band computation.
- `finalizePublish` checks Zama's KMS signatures.
- Every parameter is `immutable`, and the two wiring calls revert when called a second time.
- The official ERC-8004 registries on testnet are upgradeable EIP-1967 proxies with an owner (read from the chain).

## Numbers at a glance

| | |
|---|---|
| Testnet spend this phase | 0.0023995546 tBNB (53 transactions, all in Step 2) |
| Deployer balance now | 0.0164773595 tBNB |
| Tests | 92 passing |
| Commits | `5a6298f` (demo run), `7f868b9` (site, tagged `v1.0.1-demo`), `f1365c3` (submission, thread, brief), plus this report |

## What Paul must do by hand

1. **Look at the live site once**, on a phone and a laptop: https://earnmark-app.vercel.app (the "Same agent. Two
   scores." section) and https://earnmark-app.vercel.app/agent/3534. Tell Claude if any wording should change.
2. **Make the video** in the Claude desktop app with the kit at
   `C:\Users\User\code\verified-spend-reviews\video-kit\`: give that session `VIDEO_BRIEF.md` first. Record the
   narration in your own voice. Keep it **3:00 or less**, intro and outro included.
3. *(Optional)* If you want the BscScan green tick in the video, screenshot the 4 contract pages yourself (links in
   SUBMISSION.md, "Contracts") and crop out the "Contract Creator" address.
4. **Upload the video** (for example YouTube, "Unlisted" or "Public") and copy its link.
5. **Post the X thread** from your own account, exactly as in `docs/demo/X_THREAD.md`, with the images it names.
   Copy the link of post 1. If the video is ready, reply to post 1 with its link.
6. **Send both links to Claude** (or paste them yourself into `docs/SUBMISSION.md` in place of `VIDEO_LINK_HERE` and
   `X_THREAD_LINK_HERE`).
7. **Fill in the HackQuest form** at https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon, pasting from
   `docs/SUBMISSION.md`: choose the Zama track, and make sure all four links are there (code, app website, X post,
   video). Aim for 8–10 January; the hard deadline is **15 January 2027, 23:59 UTC**.
8. **After submitting**, open each of the four links once from a private browser window to check they work for
   someone who isn't logged in.
9. **Keys, your call:** `.keys/bscTestnet-wallets.json` (the 35 Phase 2 evaluation wallets) is still on your computer.
   It is git-ignored and was never committed. Keep it if you might rerun the evaluation; otherwise delete it (those
   wallets hold only test dust).
