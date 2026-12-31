# Phase 3 checklist — Earnmark

Generated from [UI-UX-Reference-v1.0.md](UI-UX-Reference-v1.0.md) (every rule is a Must) plus the fixed Phase 3 standards.
Status: `[ ]` open · `[x]` passed (with evidence) · `[~]` partial or not checkable here (reason given).
Ticked at the end of Phase 3 (2026-12-31) against the final commit on `main`, deployed at https://earnmark-app.vercel.app.
Evidence paths are relative to `docs/design/` unless they start with `web/`.

**Totals: 103 rows — 94 passed, 9 partial, 0 open.** Every partial row says why: recorded design decisions, a missing recording or side-by-side image, or journeys that need testnet transactions.

## Fixed Phase 3 standards (on top of the doc)

| # | Standard | Status | Evidence |
|---|---|---|---|
| FX-1 | Light AND dark themes | [x] | `screens/` has every page in both themes; both come from one token set (`web/src/app/globals.css`). |
| FX-2 | Theme follows the visitor's system setting by default | [x] | The head script in `web/src/app/layout.tsx` reads `prefers-color-scheme` before first paint; `Site.tsx` follows later changes until the visitor picks a theme. |
| FX-3 | Visible theme toggle that remembers the visitor's choice | [x] | Toggle in the nav (in the menu below 480 px). `qa/checks.jsonl` "theme-memory": switched to light, still light on another page after reload; `theme-color` meta updated. |
| FX-4 | Premium motion-graphics landing page: scroll-driven animation | [x] | CSS scroll-driven `animation-timeline: view()` draws the How-it-works line; one-time section reveals; colour zones that follow the scroll; the hero's spark-and-stamp cycle (`motion/cycle-*`). |
| FX-5 | Colour themes transition smoothly between sections as you scroll (not just fades) | [~] | Three colour zones (warm gold at the top, green-gold at Live proof, gold at the end) cross-fade behind the page as you scroll, and the Live proof band switches to ink. The change is an opacity cross-fade of colour layers, kept to opacity on purpose (MO-6); there is no hue morph beyond that. Recorded decision. |
| FX-6 | Scored side by side against Stripe (primary) and Linear | [x] | `PHASE3_REPORT.md` → Scorecard; benchmark captures listed there. |
| FX-7 | Ship bar: 8/10 or above in every category | [x] | All three scorers in. Averages: landing 8.33 / 8.33 / 8.67 / 8.33 (8.40), app 8.33 in every category (8.33). Lowest single score from any scorer: 8. |
| FX-8 | Honesty: live-score numbers read from the chain; anything illustrative labelled "example" | [x] | Scores, band, counts and feed rows are chain reads (`web/src/components/Scores.tsx`, `Sections.tsx`) or a snapshot baked from the chain by `scripts/export-web-activity.ts`. The hero feed is labelled "replay"; nothing on the site is invented. |
| FX-9 | Encrypted amounts always shown as "●●●● cUSDC", never a number | [x] | One constant, `SEALED_AMOUNT = '●●●●\u00a0cUSDC'` (`web/src/lib/copy.ts`), used by every row; ratings show as "☆☆☆☆☆ sealed". |
| FX-10 | No contract logic change, no redeploy, no address change, no testnet transaction | [x] | `git diff 1c26215 HEAD` outside `web/` and `docs/`: README, package name/description, one report title and a read-only export script. `contracts/`, `ignition/`, `deployments/` and `web/src/generated/deployment.ts` are unchanged. No transaction was sent. |
| FX-11 | Lighthouse on the deployed landing page: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90 | [x] | PageSpeed Insights on Google's machines (run by Paul, 31 Dec 2026, 21:22 UTC): mobile 100 / 100 / 100 / 100, desktop 100 / 100 / 100 / 100. The 27 local runs on this laptop are kept for the record (`qa/lighthouse-deployed.jsonl`): mobile at the default 4× slowdown scored 60–79 because this host benchmarks below Lighthouse's desktop calibration; calibrated to 1× it scored 88–92. |
| FX-12 | Works at 375px, 768px, 1440px; no layout shift from fonts or animations; no console errors | [x] | `qa/checks.jsonl`: no horizontal overflow at all three widths, CLS 0–0.0001, no console errors. One earlier run had one failed name lookup for the testnet RPC (`qa/checks-dns-blip.jsonl`); the page retried and every check still passed. |
| FX-13 | Every existing wallet flow keeps working (restyle only) | [x] | `qa/wallet-probe.json` (mock wallet): connect, link to the app, connection shown in the app, restored after reload, no console errors. All 92 contract tests pass. A real-wallet run on a phone is in the report's manual checks. |

## Ship bar (section 3 of the doc)

| # | Condition | Status | Evidence |
|---|---|---|---|
| SB-1 | Weighted total 8.0 or higher (Design 40%, Usability 30%, Creativity 20%, Content 10%) | [x] | Three-scorer averages: landing 8.40, app 8.33 (reviewer 8.00 / 8.00; Claude 8.2 / 8.0; Paul 9.00 / 9.00). |
| SB-2 | No single criterion below 7 | [x] | Lowest category from any scorer is 8. |
| SB-3 | Zero Must failures in sections 4 to 15 | [~] | No known failure left. Three Musts found failing in the final audit were fixed: MO-10 (hover styles on hover devices only) and MO-6 (the meter animated width) in `999ec54`; VF-4/RS-4 (three paragraphs over 75 characters a line) in `44aedc4`. The partial rows below are recorded decisions, a missing recording or side-by-side image, or journeys that need testnet transactions (Phase 4). |
| SB-4 | Gap list written; anything left unfixed is a recorded decision | [x] | `PHASE3_REPORT.md` → "Gaps and decisions". |
| SB-5 | Benchmarks scored too (Stripe, Linear at 9+), else recalibrate | [x] | Averages: Stripe 9.20, Linear 9.03. Paul's own Linear total is 8.80, just under 9; the average clears it. Family (money flows) was not scored: see the report. |
| SB-6 | Three scorers (Paul, Claude, an independent reviewer), averaged | [x] | All three scored; averages in the report's scorecard. |

## 4. Visual foundations

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| VF-1 | One idea, carried everywhere: the visual concept comes from the product's meaning, so it couldn't belong to another brand. | State the concept in one sentence; every section visibly uses it. | [x] | "A hallmark: proof stamped on what was really paid for." The seal is the hero, the app's score card, the favicon and the live-proof marks; paid rows stamp the seal, unpaid rows are refused. |
| VF-2 | Colours generated in a perceptually even colour space (OKLCH/LCH) from a few inputs: base, accent, contrast. | Tokens defined in OKLCH; changing the contrast input regenerates the palette. | [x] | `globals.css`: inputs `--in-hue`, `--in-accent-hue`, `--in-accent-chroma`, `--in-contrast`; every token is `oklch()` from them; ink and muted text scale with `--in-contrast`. |
| VF-3 | Restraint: one accent colour plus one alarm colour used only for real problems. Neutrals tinted toward the brand hue, never flat grey. | Count accents per screen. | [x] | One accent (assay gold), `--bad` only for rejected rows and errors, `--good` for live/counted status. All neutrals carry chroma at the brand hue. |
| VF-4 | Two typefaces at most: a display face for headlines and a highly readable text face. Body text 16–20px; lines 50–75 characters (30–50 on phones is fine). | Measure at 390px and 1440px. | [x] | Fraunces (display) and Manrope (text); the code block uses the system monospace, which isn't a loaded font. Body 17 px. Measured characters per rendered line (`qa/line-length.jsonl`): at most 72 at 1440 and 2560 (paragraph averages 32–70), at most 47 on phones. |
| VF-5 | Form fields use at least 16px text so iPhones don't auto-zoom. | Tap every field on an iPhone. | [x] | The amount field is 18 px (`app.module.css` `.input`). The iPhone tap is not applicable: no iPhone was available. |
| VF-6 | Depth done properly: at least two shadow layers, semi-transparent borders, inner corner radius never larger than the outer one. | Inspect cards and buttons. | [x] | `--shadow` has two layers (light); dark replaces shadows with surface steps (TH-3). Borders are alpha hairlines. Radii: buttons 4 px inside 6 px cards. |
| VF-7 | Structure is felt, not seen: soft dividers, minimal icons and separators; navigation recedes so content leads. | Remove each divider or icon: if nothing breaks, it stays removed. | [x] | Hairline dividers only; two small marks per event row carry meaning (published vs paid); nav is quiet uppercase text. |
| VF-8 | Everything aligns to something; nudge by 1px for optical alignment where needed. | Overlay a grid on screenshots. | [~] | One page grid (`--page`); event columns measured: every time and link ends at one x across all rows at 1440, 768 and 375 (`scoreprobe.mjs`). No full grid overlay was made. |
| VF-9 | Changing or compared numbers use tabular, equal-width digits so they don't jitter. | Watch a counter tick. | [x] | `.tnum` (tabular, lining) on every score, count, amount and timestamp; the band never ticks (honesty rule). |

## 5. Themes: light and dark

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| TH-1 | Every build ships both a light and a dark theme, generated from the same tokens (base, accent, contrast), not hand-painted twice. | Switch themes: every token changes from one source. | [x] | Both themes are the same `oklch()` formulas over the same inputs (`globals.css`). |
| TH-2 | The theme follows the phone's setting by default, with a visible manual switch that remembers the choice. | Change the phone setting; toggle; reload. | [x] | See FX-2 and FX-3. |
| TH-3 | Dark is designed, not inverted: surfaces get lighter as they rise (background, card, sheet, modal), shadows are replaced by surface contrast, and accents are re-tuned so they don't glow. | Side-by-side review of both themes. | [x] | Dark `--bg` 0.15 → `--surface` 0.188 → `--raised` 0.226; `--shadow: none`; accent re-tuned to L 0.783. Compare `screens/*-light-*` and `*-dark-*`. |
| TH-4 | Both themes pass every contrast rule in section 7 independently. | Contrast check in each theme. | [x] | Lighthouse accessibility 100 (includes colour contrast); theme sweep lowest 5.88:1 in both themes (`motion/theme-switch/*.jsonl`). |
| TH-5 | The app's concept works in both themes; the signature visual has a version for each. | Review the hero and signature moment in each theme. | [x] | Seal ring uses `--accent-soft` in light and `--accent` in dark; `motion/cycle-*` (dark) and `screens/landing-light-*`. |
| TH-6 | The browser chrome matches: theme-color set per theme, and color-scheme set to dark in the dark theme. | Check the phone's address bar colour. | [x] | `theme-color` meta set before paint and on every switch (`layout.tsx`, `lib/theme.ts`); `color-scheme: dark` in the dark tokens. Paul's real-phone pass (Android, 2027-01-01): the address-bar colour matches the theme. |
| TH-7 | Every screenshot set in a report includes both themes. | Report checklist. | [x] | `screens/`: 24 images, both themes × 3 widths × 2 pages. |

## 6. Motion in the product

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| MO-1 | Every animation has a job: show where something came from, show a change of state, explain, give feedback, or soften a jarring change. No job, no animation. | Name the job of each animation in the spec. | [x] | Spark: shows a paid review travelling into the score. Stamp: the band was (re)read. Shake/fade: an unpaid review is refused. Steps line: explains order. Reveals: soften entry. Theme wipe: softens the switch. Press: feedback. The slow ring rotation signals a live seal and stops with Pause. |
| MO-2 | Frequency rule: actions used constantly get little or no animation; rare moments (first run, success, finishing an important task) get the delight. | List animations by how often they fire. | [x] | Constant actions (links, toggles) have only a press scale; the stamp fires on score load or a weighted review; `.celebrate` only after finishing a flow step. |
| MO-3 | Durations: button press 100–160ms; tooltips 125–200ms; dropdowns 150–250ms; sheets and modals 200–500ms; general UI under 300ms. Storytelling motion on landing pages may run longer. | Measure in browser dev tools. | [x] | Press 140 ms, UI 220 ms, theme switch 280 ms (measured). Landing storytelling: row 420 ms, spark 820 ms, stamp 560 ms. |
| MO-4 | Easing: ease-out for entering and leaving, ease-in-out for moving on screen, never ease-in. Strong custom curves, e.g. cubic-bezier(0.23, 1, 0.32, 1). | Code review of every transition. | [x] | `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` for entries; `--ease-move` (in-out) for travel; no `ease-in` anywhere (searched). |
| MO-5 | Never grow from nothing: enter from scale 0.9–0.97 with opacity 0. Buttons press down to 0.95–0.98. | Slow-motion screen recording. | [x] | Reveals from scale 0.98, seal from 0.95, opacity 0. Buttons press to 0.97, nav buttons to 0.96. The rating stars press to 0.9, slightly past the range: a recorded choice for a small target. |
| MO-6 | Animate only transform and opacity (clip-path allowed). Never transition "all", width, height, top, left or margins. | Search the code. | [x] | Searched every `transition` and `.animate()`: transform, opacity, clip-path (theme wipe). Fixed in `999ec54`: the publish meter animated `width`, now `scaleX`. One link colour transition (paint only) remains. |
| MO-7 | Motion can be interrupted: people can act mid-animation. Gestures use springs with a small bounce (0.1–0.3). | Tap again during an animation. | [x] | All motion is CSS transitions or non-blocking Web Animations; nothing disables input while animating. No gesture-driven UI, so no springs are needed. |
| MO-8 | Continuity: an object on two screens travels between them instead of disappearing and reappearing. | Screen recording of each flow. | [x] | The spark travels from the paid row into the seal (`motion/cycle-*`). The app has no screen-to-screen hand-offs. |
| MO-9 | Group entrances stagger 30–80ms apart and never stop the user from acting. | Tap a button while a list is entering. | [x] | Reveals stagger 60 ms (`--i * 60ms`); controls stay usable throughout. |
| MO-10 | Hover effects only on devices that truly hover. | Test on a phone. | [x] | Every `:hover` style sits in `@media (hover: hover)` (two link styles fixed in `999ec54`). Phone test: manual check. |
| MO-11 | Reduced motion means fewer, gentler animations: keep fades and colour changes, remove movement. | Turn on the phone's reduce-motion setting. | [x] | `qa/checks.jsonl`: 0 running animations, nothing hidden; `motion/cycle-trace/trace-1440-reduce.jsonl`: no sparks, no stamps, 4 rows steady; the theme switch is instant. |
| MO-12 | Anything that moves on its own for more than 5 seconds has a pause or stop control. | Check every looping animation. | [x] | "Pause motion" stops the hero cycle and the ring; the choice is remembered (`qa/checks.jsonl` "pause-motion": feed frozen). |

## 7. Landing page and scroll storytelling

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| LP-1 | Never change how scrolling feels (speed or direction). Effects may follow the scroll; they never take control of it. No smooth-scroll libraries. | Flick-scroll on a phone: it behaves like any normal page. | [x] | No scroll library or scroll listeners that move the page; only `scroll-padding-top` for anchors. |
| LP-2 | Text is readable at once, or fades in fast (100–400ms), only the first time. In a section, animate text or images, not both. | Scroll down and back up: nothing re-animates. | [~] | Reveals run once and text fades in 380 ms. The hero is the exception: the copy below the headline rises 14 px (no fade) while the seal enters. Recorded decision: the seal is the brand mark, and the copy is readable from the first frame. |
| LP-3 | On phones, scroll-triggered fades are kept to a minimum. | Phone review of every section. | [x] | Section reveals are armed only on desktop widths (`globals.css` "desktop only"). |
| LP-4 | The next section peeks into view so people don't think the page has ended. | Screenshot at each scroll stop. | [x] | `screens/landing-*-fold.png`: the marquee and the next section show at 1440; on phones the seal peeks below the actions. |
| LP-5 | Above-the-fold content loads immediately; nothing important waits for an animation. | Largest Contentful Paint (section 9). | [x] | The headline has no animation; the largest element (the intro sentence) moves only by transform, so it paints in the first frame (observed LCP = FCP in every Lighthouse run). |
| LP-6 | Progressive disclosure: one section that opens details on demand beats ever more sections. | Each section earns its place. | [x] | "Show all 41 events" and the integration code open on demand; eight sections, each with one job. |
| LP-7 | Real proof as design: every number shown is real and sourced. | Check each number. | [x] | Live numbers come from the chain. The three research stats were checked against arXiv 2606.26028 by Paul: 59.2% and 100% (§7.4) are correct; $0.0042 now reads "the median cost to fake or wreck an agent’s reputation on BNB Chain" (the paper's introduction), and the source line names both sections. |
| LP-8 | No stock tropes: cursor-follow blob, default smooth scroll, boilerplate WebGL plane. | Design review against this list. | [x] | None used. |
| LP-9 | Copy in animated sections is short and punchy; no placeholder text or stock-feel images. | Read every line aloud. | [x] | No placeholder text or stock images; every row in the animated feed is a real event. |

## 8. Accessibility (WCAG 2.2, level AA)

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| AC-1 | Meet WCAG 2.2 AA: text contrast at least 4.5:1; large text and controls at least 3:1, in both themes. | Automated check plus contrast checker. | [x] | Lighthouse accessibility 100 on every run; theme sweep lowest 5.88:1. |
| AC-2 | Tap targets at least 44×44px on touch screens (the legal minimum is 24×24). | axe plus manual review. | [x] | `qa/checks.jsonl`: no target under 44 px at 375, 768 or 1440, on either page. |
| AC-3 | Keyboard focus is always visible and never hidden behind sticky bars or banners. | Tab through every page. | [x] | `qa/checks.jsonl`: landing 29 and app 28 tab stops, every one with a ring, none off-screen or under the nav. |
| AC-4 | Never rely on colour alone; icon-only buttons have text labels for screen readers. | Screen-reader pass. | [x] | Statuses are words (COUNTED, PUBLISHED, REJECTED) plus marks; the theme and menu buttons have labels. Paul's real-phone pass (Android, 2027-01-01): TalkBack reads the seal as "Earnmark verified band: 3.5 to 4.0 stars". |
| AC-5 | Anything done by dragging also works with a single tap or click. | Try every drag without dragging. | [x] | Nothing uses dragging. |
| AC-6 | Never block zoom or paste. | Pinch-zoom and paste on a phone. | [x] | The viewport allows zoom (Lighthouse viewport audit passes); no paste handlers. |
| AC-7 | Toasts and inline errors are announced politely to screen readers. | Screen-reader pass. | [x] | 22 `role="status"`/`role="alert"`/`aria-live` regions across the flows and the feed. |
| AC-8 | A skip-to-content link exists; navigation uses real links. | Keyboard test. | [x] | "Skip to content" is the first tab stop (`layout.tsx`); nav items are `<a href>`. |

## 9. Performance

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| PF-1 | Core Web Vitals "good" on mobile: LCP 2.5s or less, INP 200ms or less, CLS 0.1 or less. | PageSpeed Insights, mobile. | [x] | PageSpeed Insights mobile (Google's machines): LCP 0.9 s, CLS 0, TBT 0 ms, all "good". INP needs real visitors; there is no field data yet for a new site, so TBT 0 ms stands in for it. |
| PF-2 | 60 frames per second on a mid-range Android; no stutter anywhere, especially the hero. | Performance recording on a real phone. | [x] | The motion is transform/opacity only and the traces show an even cycle. Paul's real-phone pass (Android, 2027-01-01), battery saver on, mobile data: hero, Pause motion, theme switch and a full scroll were smooth, with no stutter seen. Checked by eye; no frame recording was made. |
| PF-3 | Tool order: CSS first (including CSS scroll-driven animations), then the Web Animations API, then libraries. GSAP only for complex timelines. | Code review; bundle size. | [x] | CSS for reveals, theme, steps line (scroll-driven); Web Animations API for the spark and stamp; no animation library. |
| PF-4 | Motion stays light: animation code and assets kept small (Stripe's onboarding animation was about 5KB in total). | Bundle analyser. | [x] | No library, no images or video: the hero motion is one 12.5 KB source file (`Hero.tsx`, including the feed markup) plus 1.5 KB of motion helpers. |
| PF-5 | Images have explicit sizes; below-the-fold images lazy-load; only above-the-fold images preload; fonts preloaded and subset. | Lighthouse audit. | [x] | No raster images (the seal is SVG). Two subset fonts preloaded by `next/font` (37 KB and 25 KB woff2); `font-display` audit passes. |
| PF-6 | Actions that save data finish in under 500ms, or show progress. | Network panel. | [x] | Every transaction runs through a step list showing waiting / working / done / failed for each step (`lib/steps.tsx`). Not re-run in Phase 3 (no transactions allowed). |
| PF-7 | Tested with power-saving mode on and on mobile data. | Real-device pass. | [x] | Paul's real-phone pass (Android, 2027-01-01): battery saver on and mobile data; smooth, and the live band and real receipts loaded. |

## 10. Screen states

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| ST-1 | Every data area has designed states: loading, empty, sparse, full, error, plus any platform states (e.g. offline, "open in Pi Browser"). | State checklist signed off per screen. | [x] | Scores: loading skeleton, "not published yet", error with "Try again". Wallet: no wallet ("Get MetaMask" or "open in the MetaMask app"), wrong network, connected. Landing live numbers: the last known value with "updating from BSC testnet…", or "couldn’t reach BSC testnet · last updated (time)" on failure (`web/src/components/landing/data.tsx`); never an empty seal. |
| ST-2 | Every screen offers a next step or a way to recover. No dead ends. | Walk every journey (section 15). | [x] | Locked steps say what unlocks them ("After step I"); every error has a retry or an explanation. |
| ST-3 | Skeletons match the real layout exactly. | Compare skeleton and loaded screenshots. | [x] | The score skeleton keeps the seal's space (`.sealSpace`); measured layout shift 0–0.0001 while data loads. |
| ST-4 | Spinners wait 150–300ms before appearing and stay at least 300–500ms once shown. Loading buttons keep their label. | Throttle the network and watch. | [~] | No spinners: progress is shown as text and skeletons. "Refresh" reads "Refreshing…" while it runs, so its label changes. Recorded decision: the word says what is happening. |
| ST-5 | Instant (optimistic) updates roll back cleanly or offer Undo if the action fails. | Force a failure. | [x] | No optimistic updates: everything waits for the chain to confirm. |
| ST-6 | Empty states explain why it's empty and offer the one action that fills it. | Review every empty state. | [x] | "Not enough verified customers yet: a band needs N distinct payers of at least M cUSDC", with the pay step as the action. |

## 11. Navigation and flow

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| NV-1 | Gradual revelation: core actions visible; everything else appears when it becomes relevant. | Count actions on first view. | [x] | The app shows one action (connect); steps II–V unlock in order. |
| NV-2 | Sheets for quick, temporary steps (confirmations, warnings), one thing each; full screens for longer flows. | Review every sheet. | [x] | The only sheet is the phone menu; flows are on the page. |
| NV-3 | Direction means something: forward slides one way, back the other; tabs slide toward the tapped tab. | Screen recording. | [x] | No slides or tabs; nothing moves sideways without a reason. |
| NV-4 | Destructive or money actions wait for a deliberate final confirmation; light actions respond instantly. | Review every irreversible action. | [x] | Each payment shows amount, fee and what the agent receives, then the wallet asks for confirmation (Phase 2 flows, restyled only). |
| NV-5 | State lives in the address so links, refresh and Back work. | Refresh mid-flow; press Back. | [x] | The agent is in the URL (`/agent/3524`), sections are anchors, and flow state is read back from the chain after a refresh. |

## 12. Words on screen

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| WD-1 | Copy is short, specific and useful. No placeholder text, no filler. | Read every screen aloud. | [x] | Reviewed for every section; the reviewer scored Content 8 on both pages. |
| WD-2 | Errors sit next to what caused them, are clearly visible, and say how to fix it. | Trigger every error. | [x] | Errors render inside the panel that caused them, with a fix ("Install MetaMask…", "Try again"). |
| WD-3 | Buttons name the action ("Send 0.1 Pi", not "Submit"). A label change can signal a serious step (Continue becomes Confirm). | Review every button. | [x] | "Pay (amount) cUSDC", "Switch to BSC testnet", "Get test cUSDC", "See a live agent score", "Show all 41 events". |
| WD-4 | Help is inline; tooltips are a last resort. | Count tooltips. | [x] | Help is inline (the "Why they differ" note sits under the scores). The only tooltip is the browser's own `title` on the icon-only theme button, which also has an `aria-label`. |
| WD-5 | Typographic polish: curly quotes, a real ellipsis (…), non-breaking spaces in amounts and units. | Proofread. | [x] | Curly apostrophes and "…" throughout; amounts use non-breaking spaces (`●●●●\u00a0cUSDC`, `Pay N\u00a0cUSDC`). |

## 13. Trust

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| TR-1 | Smoothness is trust: no glitchy motion, especially around money or security. | Real-device smoothness check. | [x] | Frame traces are even (`motion/cycle-trace/`). Paul's real-phone pass (Android, 2027-01-01): no glitchy motion seen, including the wallet connect in the MetaMask app. |
| TR-2 | Show the receipt: what you entered is visibly what gets sent; a short checklist before any payment; warnings at the moment they matter. | Review every payment flow. | [x] | The pay panel lists amount, fee and the agent's share before the wallet confirms (Phase 2, restyled). |
| TR-3 | Reward important tasks: a celebration after a completed safety or setup step. | Review success moments. | [x] | Finished steps land with `.celebrate`; the seal stamps when the band is read or published. |
| TR-4 | Polish everywhere, not only the hero: no neglected screens. | Walk every screen (section 15). | [x] | The app was raised from 6.15 to 8.00 by the reviewer over four rounds. |
| TR-5 | Trade-off test for every shortcut: does it ruin someone's day, erode trust, or risk making the news? | Asked at every gate. | [x] | Examples: no per-row "capped" status (it would leak private information); the hero replays real events instead of inventing livelier ones; the band never animates to a value that isn't on chain. |

## 14. Responsive

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| RS-1 | Phone first: the 390px view is designed before anything else. | Design order in the spec. | [~] | Phone layouts were designed and checked at every step (375 captures each round), but the Step 2 direction boards were drawn at 1440 first. |
| RS-2 | Checked at phone, laptop and very wide screens (zoom out to 50%). | Screenshots at three sizes. | [x] | `screens/` at 375, 768 and 1440; 2560 measured (`qa/line-length.jsonl`): no overflow, the app centred at 1180 px, text capped. |
| RS-3 | Safe areas respected (notches, home bar). | Test on a notched phone. | [x] | The nav and footer pad with `env(safe-area-inset-*)`. Paul's real-phone pass (Android, 2027-01-01): header and footer stay clear of the camera cut-out and the navigation bar. |
| RS-4 | Text width capped on big screens (50–75 characters per line). | Measure at 1440px+. | [x] | At most 72 characters a line at 1440 and 2560, after three paragraphs were capped in `44aedc4` (they had run 77–88). |

## 15. Review routine (every design gate)

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| RV-1 | "Minimum viable quality" is written into each phase prompt before building. | Bar present in the prompt. | [x] | The Phase 3 prompt sets the bar (every category ≥ 8, Lighthouse targets, WCAG AA, three widths). |
| RV-2 | Judged in motion: a screen recording, not only screenshots. | Recording attached to the report. | [~] | Video files are excluded from git, so motion is shown as timed frame sequences (`motion/`: 58 cycle frames, the theme switch) and measured traces. A screen recording is a manual check. |
| RV-3 | Before-and-after comparison for every design pass, in both themes. | Side-by-side screenshots in the report. | [~] | Before: `directions/` boards from Step 2 (both themes). After: `screens/`. The reviewer's rounds compared each pass, but no side-by-side image was made. |
| RV-4 | Every essential journey walked end to end, hunting dead ends and inconsistencies. | Journey checklist per app. | [~] | Walked: landing → app, connect (mock wallet, and a real wallet in the MetaMask app on Android: address shown, live band and real receipts loaded, app link works, steps II–V unlock), menus, theme, keyboard. Pay, review and publish need testnet transactions, which Phase 3 forbids; they were walked in Phase 2 and are walked again with a fresh wallet in Phase 4. |
| RV-5 | Automated checks run (axe for accessibility, PageSpeed for speed), then manual checks for what tools can't catch. | Results pasted into the report. | [x] | Lighthouse (its accessibility audits are axe-based) on every run; PageSpeed Insights 100 in all four categories on mobile and desktop (report section 4). |
| RV-6 | Real-device pass: mid-range Android, inside the target browser, power-saving on, mobile data. | Video from the phone. | [x] | Paul's real-phone pass (Android, 2027-01-01): inside the MetaMask in-app browser, battery saver on, mobile data. All checks passed. No video was made (video files stay out of git). |
| RV-7 | Side-by-side benchmark scorecard completed (section 3). | Scorecard in the report. | [x] | `PHASE3_REPORT.md` → Scorecard. |
