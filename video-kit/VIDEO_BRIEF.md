# Earnmark: demo video brief

Everything needed to make the Earnmark demo video without reading the code. The video is a motion-graphics piece
narrated in Paul Adesola's own voice. Everything in this folder except this file is git-ignored; the assets, screens
and clips sit next to it on Paul's machine.

**Hard limit: 3:00 in total, intro and outro included.** HackQuest asks for a video pitch of about 3 minutes; do not go
over.

## The one-line pitch

> **Earnmark hides how much each customer paid and what they rated, not who they are, and turns real spend into a
> public half-star band that unpaid reviews can't move.**
>
> (Accurate limits: paid self-reviews *can* move it, at a cost, 2% of what the agent pays itself. Don't say "fake
> reviews can't move it".)

Context, if the video mentions other work: Receipt8004 (same hackathon) hides *who* reviewed, using zero-knowledge
proofs; its stars and payer tiers stay public. Earnmark hides *how much* was paid and *what* was rated (Zama FHE),
weights each review by real spend with a per-payer cap, and publishes only a coarse band. The two are different
designs and could be combined. Say that plainly; never knock the other project.

## Links (for the outro and the description)

| What | Link |
|---|---|
| Live app (BSC testnet, test money only) | https://earnmark-app.vercel.app |
| Demo agent page | https://earnmark-app.vercel.app/agent/3534 |
| Code | https://github.com/Paulo-byt/earnmark |
| Every demo transaction | https://github.com/Paulo-byt/earnmark/blob/main/docs/demo/DEMO_RUN.md |

## The story in 6 beats

### 1. The problem: reviews anyone can write for a fraction of a cent

Use this wording from the README, with the source on screen: "Measured on BNB Smart Chain by arXiv 2606.26028"
(https://arxiv.org/abs/2606.26028).

- **59.2%** of reviewers on the ERC-8004 agent registry are Sybil accounts.
- **100.0%** of feedback has neither payment proof nor task linkage (§7.4).
- **$0.0042** is the median cost to fake or wreck an agent's reputation on BNB Chain (introduction).

Closing line (README): "Anyone can post any score about any agent, almost for free."

### 2. What Earnmark is

A review score for ERC-8004 AI agents on BNB Chain that only paying customers can move. Each review is weighted by
what the reviewer actually paid, computed under Zama FHE so nobody sees the amounts or the stars, and only a half-star
band is ever made public, posted to the official ERC-8004 Reputation Registry.

Site headline: **"Only paying customers leave a mark."**

### 3. How it works (four steps, same words as the site)

1. **Pay.** The customer pays the agent in confidential cUSDC. The amount is encrypted in their browser. 98% goes to
   the agent, a 2% fee to a vault, and the customer gets a receipt.
2. **Review, once per receipt.** Only the payer can review with it, once. The stars are encrypted in the browser too.
3. **Weight, privately.** Each review counts by what was paid, capped at 1,000 cUSDC per payer per agent, added to
   encrypted totals.
4. **Publish a band.** After 3 new reviews, anyone can publish. Only the half-star band is decrypted, with Zama's proof
   checked on chain, and posted to the official ERC-8004 registry. Any wallet or marketplace reads it with one call.

### 4. The money shot: Beat 3, real numbers

Recorded on BSC testnet on 1 January 2027 on agent **3534 "Wren Market Research (demo)"**. **Say plainly: the customers
are demo wallets run by Paul.** The agent does no real work.

The headline, word for word:

> **6 unpaid 5★ reviews: raw average 3.25 → 4.30. Earnmark band: unchanged at 3.0–3.5★.**

Then, in this order:

- Before that, **two unpaid wallets tried to review through Earnmark**, one with someone else's receipt, one with a
  made-up receipt. **Both were refused on chain.**
- **The whale, word for word:** "15,000 cUSDC spent, only 1,000 counted — a whale counts as one customer at most.
  Without the cap the band would have jumped to 4.5–5.0★; with it, it moved one step." (It moved from 3.0–3.5★ to
  3.5–4.0★.) Never say a whale changes nothing.

### 5. Privacy: what stays sealed, who can see what

| Data | Who can decrypt it |
|---|---|
| How much each customer paid | The payer only (the agent also sees its own incoming payments) |
| Each review's stars | The reviewer only |
| Each review's weight, the running totals, a payer's remaining cap, the fees in the vault | Nobody |
| That a payment or review happened, and the review count | Public |
| The half-star band | Public, on ERC-8004 |

Proof point: in the evaluation, an outsider and the agent's own owner tried 10 decryptions (stars, totals, cap, vault);
**all 10 were refused** by Zama's relayer, and the reviewer decrypting their own stars worked (**11/11**).

### 6. Proof and close

- Contracts live on BSC testnet, **source verified on BscScan and Sourcify (exact match)**.
- **53 demo transactions**, every one linked in DEMO_RUN.md. Gas cost: **0.0024 tBNB**.
- **92 tests passing**, including 200 random scenarios checked against a plain-number model.
- PageSpeed **100** on mobile and desktop.
- Close on the wordmark, the live URL, and "Built with Zama FHE on BNB Chain".

## Every real number, with its source

All demo numbers are from [DEMO_RUN.md](https://github.com/Paulo-byt/earnmark/blob/main/docs/demo/DEMO_RUN.md); every
transaction opens on testnet.bscscan.com.

| Number | What it is | Source |
|---|---|---|
| 3534 | Demo agent id, "Wren Market Research (demo)" | [register tx](https://testnet.bscscan.com/tx/0x6a076af328a7f13256ff6b66f41b96b4d6da2ac9924b36558c4178d1fb579a87) |
| 900, 600, 500 cUSDC; 3★, 4★, 3★ | Beat 1: the three honest demo customers (public only because Paul ran them; on chain these are encrypted) | DEMO_RUN.md, Beat 1 |
| 3.25 (4 entries) and band 3.0–3.5★ | After Beat 1's publish | [finalize tx](https://testnet.bscscan.com/tx/0x0ab9111f15af144f20d8ed4b48fc7fb89d9a340b87916111257b0cf3a4a072c8) |
| 2 refused reviews | Someone else's receipt (#20): `NotReceiptPayer`; made-up receipt (#999999): `UnknownReceipt` | [tx 1](https://testnet.bscscan.com/tx/0x793b83f880a18bfd052888ee4315ae931d6f3d6503750ecd08a81d8606b4f731), [tx 2](https://testnet.bscscan.com/tx/0x41f6f24784f32f527ae96718944c8a2df23a42a8d1a9303da5312864e3a7e628) |
| 6 unpaid 5★ reviews | Beat 3: posted straight to the ERC-8004 registry | DEMO_RUN.md, Beat 3 (6 txs) |
| 3.25 → 4.30 (10 entries) | Raw ERC-8004 average after Beat 3 | DEMO_RUN.md, Beat 3 reading |
| 3.0–3.5★ unchanged | Earnmark band after Beat 3 (a publish couldn't even run: `NotEnoughNewReviews`) | DEMO_RUN.md, Beat 3 |
| 15,000 cUSDC (3 × 5,000), 1,000 counted | Beat 4: the whale; cap 1,000 per payer per agent | DEMO_RUN.md, Beat 4 |
| 3.5–4.0★ | Band after the whale (one step) | [finalize tx](https://testnet.bscscan.com/tx/0xdaf6209faf1fd2de82a10f8e601af209f77029b09fa975d0fefd38f5e50b2675) |
| 4.5–5.0★ | What the band would have been without the cap | [demo-sim.json](https://github.com/Paulo-byt/earnmark/blob/main/docs/demo/demo-sim.json) |
| 4.50 (13 entries) | Raw average at the end | DEMO_RUN.md, Beat 4 reading |
| 53 transactions, 0.0023995546 tBNB | The whole demo run | DEMO_RUN.md, Cost |
| 2%, 1,000 cUSDC, 1 cUSDC, 3 payers, every 3 reviews | Fee, cap, minimum payment, payers before a band shows, reviews per publish | [README](https://github.com/Paulo-byt/earnmark#deployed-on-bsc-testnet-chain-97) |
| 59.2%, 100.0%, $0.0042 | The problem | [arXiv 2606.26028](https://arxiv.org/abs/2606.26028) |
| 11/11, 12/12, 92 | Privacy checks, rule-breaking attempts rejected, tests | [docs/eval/results.md](https://github.com/Paulo-byt/earnmark/blob/main/docs/eval/results.md), README |

## Scene list (3:00 total)

Narration is Paul's own voice. Each scene's suggested word budget assumes about 140 words a minute with pauses, so the
whole script is about 380 words at most. Keep on-screen text short; it can repeat a number while Paul says the sentence.

| # | Time | Length | Beat | Picture | On-screen text | Words (max) |
|---|---|---|---|---|---|---|
| 0 | 0:00–0:08 | 8 s | Intro | Seal presses onto the ledger (stamp), wordmark settles | "Earnmark" · "Only paying customers leave a mark." | 15 |
| 1 | 0:08–0:35 | 27 s | Problem | Three stats count up one by one on the bg colour; source line small at the bottom | 59.2% · 100.0% · $0.0042 (README wording) | 60 |
| 2 | 0:35–0:55 | 20 s | What it is | `screens/01-hero-*`, or `clips/hero-*.mp4` for live motion | The one-line pitch | 45 |
| 3 | 0:55–1:30 | 35 s | How it works | Four steps as cards: pay → review → weight → publish; cut to `screens/08-app-pay-step-*`, `screens/10-receipt-*` | "Pay · Review · Weight · Publish" | 80 |
| 4 | 1:30–2:05 | 35 s | Beat 3 money shot | `clips/beat3-*.mp4` or `screens/03-two-scores-beat3-*`; then `screens/05b-event-feed-refused-*`; whale line last | The headline, word for word; "Demo wallets run by the author" | 85 |
| 5 | 2:05–2:30 | 25 s | Privacy | The privacy table as three rows: "Only the payer", "Only the reviewer", "Nobody"; ●●●● amounts | "Sealed with Zama FHE" | 55 |
| 6 | 2:30–2:52 | 22 s | Proof | `screens/11-sourcify-*` (Exact Match), `screens/05-event-feed-*`, numbers 53 · 92 · 11/11 | "Verified · 53 testnet transactions · 92 tests" | 45 |
| 7 | 2:52–3:00 | 8 s | Outro | Wordmark, URL, seal slowly turning | earnmark-app.vercel.app · github.com/Paulo-byt/earnmark · "Built with Zama FHE on BNB Chain" | 10 |

Total: 180 s, about 395 words at the very most.

## Brand

### Colours (hex, read from the live site)

Light theme:

| Token | Hex | Use |
|---|---|---|
| bg | `#F6F2EA` | Page background |
| surface | `#FFFDF8` | Cards, seal disc |
| ink | `#1A1712` | Text, band numbers |
| muted | `#5E5648` | Secondary text |
| accent | `#7D5B16` | Gold: ring text, labels, primary button |
| accent-soft | `#C99D4E` | Seal rings in light theme |
| good | `#306B4C` | "Counted", "Reviewed" |
| bad | `#A8372A` | "Rejected", "Refused" |
| hairline | `#5D5744` at 16% | Borders |
| glow | `#CA9C4F` at 30% | Seal glow |

Dark theme:

| Token | Hex | Use |
|---|---|---|
| bg | `#0C0B09` | Page background |
| surface | `#15130F` | Cards, seal disc |
| ink | `#F4EFE6` | Text, band numbers |
| muted | `#B3AA9A` | Secondary text |
| accent | `#DAB16C` | Gold: ring text, labels, seal rings |
| accent-soft | `#A38043` | Secondary gold |
| good | `#8FC9A6` | "Counted", "Reviewed" |
| bad | `#E8907F` | "Rejected", "Refused" |
| hairline | `#F5EBE2` at 10% | Borders |
| glow | `#DCAF6E` at 20% | Seal glow |

The dark "why it matters" band on the light page uses `#1A1712` with text `#F4EFE6` and label gold `#DAB16B`. All
tokens, with their source oklch values: `assets/colour-tokens.json`.

### Fonts

- **Fraunces** (display: headlines, band numbers, wordmark), weight 600 (500 for big numbers):
  https://fonts.google.com/specimen/Fraunces
- **Manrope** (body, labels; labels are 700, uppercase, letter-spacing 0.18em): https://fonts.google.com/specimen/Manrope

### The seal

Ring text, exactly: **`EARNMARK · VERIFIED SPEND · SEALED WITH FHE · ERC-8004 · `** (it loops, so it ends with
" · "). Outer ring, a dashed inner ring, the band in Fraunces in the centre, and "★ VERIFIED BAND" under it.

### Motion notes (as the site does it)

- **Slow ring rotation:** the ring text turns once every **48 s**, linear, forever. Never speed it up.
- **Gold spark, feed → seal:** when a paying customer's review lands, a small gold spark leaves the row's status and
  arcs into the seal's centre: **820 ms**, ease `cubic-bezier(0.65, 0, 0.35, 1)`, with a dimmer trail spark 70 ms
  behind.
- **Stamp press** (when the spark lands): the centre sinks to 90% and back (**560 ms**), the bright outer ring flashes
  (1.2 s), the glow swells (1.3 s), and one impression ring pushes out to 116% and fades (**900 ms**). Ease
  `cubic-bezier(0.23, 1, 0.32, 1)`.
- **Unpaid post:** the row shakes (420 ms) and fades out (460 ms). It never reaches the seal.
- New feed rows slide in (420 ms), one event every 4.6 s. The ticker under the hero scrolls once per 52 s.
- Restraint: one moving idea at a time. Numbers never animate to a value that isn't on chain.

### Must never be shown

- **Private keys, seed phrases, `.env`, API keys**, or a terminal that prints them.
- **A real private amount:** any decrypted payment or star value from a real person's wallet. Amounts on screen are
  always ●●●● (the app's sealed state). The demo numbers above (900, 600, 500, 15,000) may be *said or written as
  demo inputs*, because Paul ran those wallets; never show them as if decrypted from someone else's wallet.
- Wallet addresses other than the demo-story wallets (the screens already hide the deployer's address), your own
  MetaMask accounts, browser UI, notifications, bookmarks, other tabs.
- Claims the project can't back: no "mainnet", no "real customers", no "a whale changes nothing", no "unhackable".

## What's in this folder

### assets/

| File | What |
|---|---|
| `wordmark-light.svg`, `wordmark-dark.svg` (+ `@2x.png`, 978×224) | Mark + "Earnmark" in Fraunces 600, transparent background |
| `seal-ring-light/dark` (.svg, `@2x.png` 800×800) | The seal with an empty centre, for animating the band in |
| `seal-3.0-3.5-light/dark`, `seal-3.5-4.0-light/dark` | The seal with the two real bands of the story |
| `favicon-dark.svg` (the site's icon), `favicon-light.svg` (a light variant made for the video) | + `@2x.png` (128×128) and `-512.png` |
| `colour-tokens.json` | Every colour token, both themes, hex + alpha + source oklch |

The SVGs load Fraunces and Manrope from Google Fonts; a tool that can't load web fonts needs both installed, or use the
PNGs. In the seal SVGs the ring text is in a group with `id="rotor"`, to rotate around the centre (130, 130).

### screens/ (1920×1080 PNG, light and dark)

| File | What |
|---|---|
| `01-hero-*` | Landing hero, full frame |
| `02-seal-and-feed-*` | The seal on the live feed, close-up |
| `03-two-scores-beat3-*` | "Same agent. Two scores." with the Beat 3 headline |
| `04-two-scores-with-live-cards-*` | Beat 3 card plus the live score cards (raw 4.50, band 3.5–4.0★) |
| `05-event-feed-*` | "Every event, on-chain" with the newest rows |
| `05b-event-feed-refused-*` | The two refused Earnmark reviews |
| `06-app-agent-page-*` | App page for agent 3534, before connecting |
| `07-app-wallet-*` | Step I connected as demo wallet "ben" (it has no tBNB left, so the faucet help shows) |
| `08-app-pay-step-*` | Step III with 25 cUSDC typed in (not sent): fee split, "●●●● (sealed)" |
| `09-app-review-step-*` | Step IV: ben's receipt #21, amount sealed, "Reviewed" |
| `10-receipt-*` | The receipt, close-up |
| `11-sourcify-<Contract>-verified-light` | Sourcify "Exact Match" page for ReviewCheckout, ReviewBook, ScorePublisher and FeeVault (Sourcify has no dark mode) |

How they were made: headless browser (no browser UI), the site's still (reduced-motion) state, with close-ups showing
only the framed element. The app screens use a read-only stand-in wallet that reports demo wallet "ben"'s address,
refuses every signature and transaction, and so can never decrypt or send anything.

Not captured, and why:

- **The star picker (the review form before sending).** Every demo wallet has already used its receipts, so the form
  can't be shown honestly from a demo wallet. Either rebuild it in motion graphics (five stars, "Send sealed review"),
  or record it on your own test run of the app.
- **BscScan verified pages.** BscScan shows a "Just a moment…" check to headless browsers. The Sourcify pages show the
  same verification. If you want the BscScan green tick, screenshot it yourself and crop out the "Contract Creator"
  address.

### clips/ (silent MP4, 1920×1080, 30 fps, H.264)

| File | Length | What |
|---|---|---|
| `hero-light.mp4`, `hero-dark.mp4` | 10 s | The real hero motion: ring turning, new rows arriving, a gold spark and the stamp |
| `beat3-light.mp4`, `beat3-dark.mp4` | 8 s | A slow camera move from "Same agent. Two scores." down to the live score cards (1 s hold, glide, 1 s hold) |

Rendered frame by frame on a stepped clock, so the timing is exact. Re-render from the live site if it changes.
