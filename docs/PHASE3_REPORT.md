# Earnmark — Phase 3 report: design and rename

Status: **built, checked, deployed and scored by all three scorers. Every Earnmark category averages 8.33 or higher.
PageSpeed Insights: 100 in all four categories on mobile and desktop. Real-phone checks passed on Android** (no
iPhone available; section 11). Phase 3 is closed.
Live: <https://earnmark-app.vercel.app> (the old <https://verified-spend-reviews.vercel.app> still works).
Final code commit: `6a83edb` on `main` (the corrected $0.0042 wording); screenshots and checks are from that build.
The last local Lighthouse set is from `44aedc4`; later commits changed only the app seal's screen-reader words, the
favicon colour and landing copy. The GitHub repo is still **private** (checked
before each push).

Tagline: **Only paying customers leave a mark.**

Phase 3 changed only the look and feel. No contract logic changed, nothing was redeployed, no address changed, and
no testnet transaction was sent. `git diff 1c26215 59e2694` outside `web/` and `docs/` touches only the README, the
package name, one report title and a read-only script that reads the demo agent's activity from the chain.

## 1. The direction: D, "Hallmark + Signal"

One idea carried everywhere: **a hallmark, the stamp that proves something is genuine, earned only by real payment.**

- **The seal** carries the verified star band (for demo agent 3524: **3.5–4.0**), with "EARNMARK · VERIFIED SPEND ·
  SEALED WITH FHE · ERC-8004" turning slowly around it. It is the landing hero, the app's score card, the favicon
  and the mark on each published event.
- **The signature moment:** in the hero, a real review lands in the feed every few seconds. A paid review
  (WEIGHTED) sends a gold spark into the seal, which stamps and brightens. An unpaid ERC-8004 post (REJECTED) shakes
  and fades without reaching it. The feed replays real testnet events and says so ("replay · see tx links").
  Reduced motion and the "Pause motion" button turn all of it off.
- **Seal and feed are one composition.** On phones the order is headline, seal, feed, and the seal with its band
  shows on the first screen.
- **The seal is never empty.** Before data arrives it shows the last known band with "updating from BSC testnet…";
  if the chain can't be reached it says "last updated (time)". It never shows "•••", and the band never animates
  to a value that isn't on chain.
- **Themes:** light (warm stone and assay gold) and dark, both computed in OKLCH from four inputs. The theme
  follows the system until you pick one. The switch is a 280 ms hard-edged wipe (section 6).
- **The landing tells the story in order:** Hero → Why → How → Live proof → Private vs public → Honest limits →
  For marketplaces and wallets → Credits. The `/directions` preview routes are gone (404).
- **The app (`/agent/[id]`)** keeps every Phase 2 wallet flow and is restyled only. It has two columns at 1440
  (the steps, plus a sticky Scores column), then the full event history and the contract list. Steps II–V stay
  locked with "After step I" until a wallet is connected on BSC testnet.

## 2. Screenshots

All 24 are in [`design/screens/`](design/screens/): landing and app × light and dark × 1440, 768 and 375 px,
each as the first screen (`-fold`) and the full page. They were captured from the final build with live chain data.
Any capture taken while data was still loading counts as failed and is retried.

| | Light | Dark |
|---|---|---|
| Landing, desktop | ![](design/screens/landing-light-1440-fold.png) | ![](design/screens/landing-dark-1440-fold.png) |
| Landing, phone | ![](design/screens/landing-light-375-fold.png) | ![](design/screens/landing-dark-375-fold.png) |
| App, desktop | ![](design/screens/agent-light-1440-fold.png) | ![](design/screens/agent-dark-1440-fold.png) |
| App, phone | ![](design/screens/agent-light-375-fold.png) | ![](design/screens/agent-dark-375-fold.png) |

Motion is in [`design/motion/`](design/motion/): 31 desktop and 27 phone frames of the hero cycle, the theme switch
paused at 0%, 50% and 100% in both directions, and the measured traces (see its README).

## 3. Scorecard (Reference Doc section 3)

Method: Stripe is the benchmark for the landing and Linear for the app. Both sides were captured at phone and laptop
width, scored 0–10 on the four criteria, and weighted Design 40%, Usability 30%, Creativity 20%, Content 10%.

### Independent reviewer

A separate agent that had not seen the build process. It scored from the screenshots and motion frames and
rescored after each round of fixes.

| Subject | Design | Usability | Creativity | Content | Weighted |
|---|---|---|---|---|---|
| Stripe (benchmark) | 9.5 | 9 | 9 | 9.5 | **9.25** |
| Linear (benchmark) | 9.5 | 9 | 8.5 | 9 | **9.10** |
| Earnmark landing | 8 | 8 | 8 | 8 | **8.00** |
| Earnmark app | 8 | 8 | 8 | 8 | **8.00** |

How the reviewer's scores moved:

| Round | Landing | App | What changed before this round |
|---|---|---|---|
| 1 | 7.25 | 6.15 | First full build |
| 2 | 7.85 (8 / 7.5 / 8 / 8) | 7.45 (7.5 / 7.5 / 7 / 8) | Two-column app, locked steps, shared seal component, stamp payoff |
| 3 | **8.00** (8 / 8 / 8 / 8) | 7.80 (7.5 / 8 / 8 / 8) | Seal on the first phone screen, darker fine print, full-width event table, seal-led score card, event marks |
| 4 | — | **8.00** (8 / 8 / 8 / 8) | The band is the loudest number, a level seal with "★ out of 5", a two-line caption, aligned event rows |

### Claude

| Subject | Design | Usability | Creativity | Content | Weighted |
|---|---|---|---|---|---|
| Stripe (benchmark) | 9.5 | 9 | 9.5 | 9 | **9.3** |
| Linear (benchmark) | 9.5 | 9 | 9 | 9 | **9.2** |
| Earnmark landing | 8 | 8 | 9 | 8 | **8.2** |
| Earnmark app | 8 | 8 | 8 | 8 | **8.0** |

Correction: an earlier working note gave my Stripe total as 9.5, but its category scores (10 / 9 / 9 / 9) weight to
9.4. I rescored both benchmarks from the saved captures, and the table above is that rescore.

### Paul

Given by Paul after looking at all four.

| Subject | Design | Usability | Creativity | Content | Weighted |
|---|---|---|---|---|---|
| Stripe (benchmark) | 9 | 9 | 9 | 9.5 | **9.05** |
| Linear (benchmark) | 8.5 | 9 | 9 | 9 | **8.80** |
| Earnmark landing | 9 | 9 | 9 | 9 | **9.00** |
| Earnmark app | 9 | 9 | 9 | 9 | **9.00** |

### Final average (three scorers)

| Subject | Design | Usability | Creativity | Content | Weighted |
|---|---|---|---|---|---|
| Stripe (benchmark) | 9.33 | 9.00 | 9.17 | 9.33 | **9.20** |
| Linear (benchmark) | 9.17 | 9.00 | 8.83 | 9.00 | **9.03** |
| Earnmark landing | 8.33 | 8.33 | 8.67 | 8.33 | **8.40** |
| Earnmark app | 8.33 | 8.33 | 8.33 | 8.33 | **8.33** |

**Ship bar: passed.** Your rule is every category at 8 or above. It is stricter than the doc's (weighted total ≥ 8.0
and no criterion under 7), so meeting it meets both.
- **Averages:** the lowest Earnmark category average is 8.33.
- **Individual scores:** the lowest single score from any scorer is 8.
- **Calibration:** both benchmarks average above 9 (Stripe 9.20, Linear 9.03).

Two things worth knowing about the scores:
- Paul's own Linear total (8.80) is just under the doc's "benchmark at 9 or above" line. The three-scorer average
  (9.03) clears it.
- Paul scored Earnmark (9.00) above Linear (8.80) and just under Stripe (9.05). The other two scorers put Earnmark
  about one point below both benchmarks, so the averages sit between the two views.

### Gaps the reviewer listed between 8 and 8.5 (not needed for 8; recorded, not fixed)

- **App at 1440:** about 200 px of empty space under step V while the Scores column runs on.
- **App at 768:** the raw-average card stretches to the verified card's height and is half empty.
- **App:** the locked steps II–V are the most generic part of the page. A small lock or a greyed numeral in the
  brand style would help.
- **Landing:** an empty-looking band under "From payment to hallmark", and the small seal in the "Two scores" card.
  The "empty band" was measured: the How section has 120 px below its text, the same as every section. It's
  spacing, not a defect.

## 4. Lighthouse (deployed landing, <https://earnmark-app.vercel.app/>)

The bar: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90.

### PageSpeed Insights (Google's machines): the number of record

Run by Paul on 31 December 2026 at 21:22 UTC, on the deployed site
([report](https://pagespeed.web.dev/analysis/https-earnmark-app-vercel-app/j9i0xp7hpr3ipb6k17rvng)).

| | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed Index |
|---|---|---|---|---|---|---|---|---|---|
| **Mobile** | **100** | **100** | **100** | **100** | 0.9 s | 0.9 s | 0 ms | 0 | 1.0 s |
| **Desktop** | **100** | **100** | **100** | **100** | 0.2 s | 0.2 s | 0 ms | 0 | 0.4 s |

**Verdict: the bar is passed on both form factors, with every category at 100.** Mobile LCP is 0.9 s, well inside
the 2.5 s "good" line. This confirms the explanation below: the low local mobile numbers came from this laptop,
not from the page.

### Local Lighthouse on this laptop (kept for the record)

Lighthouse 12.8.2 ran 27 times on the live site, in headless Edge 159 on this laptop. That's three sets of nine, one per
deployment: three desktop runs, three mobile runs at Lighthouse's default 4× CPU slowdown, and three mobile runs
calibrated to 1× for this host. Each run's summary, with the host's `benchmarkIndex`, is in
[`design/qa/lighthouse-deployed.jsonl`](design/qa/lighthouse-deployed.jsonl).

| Deploy | Desktop | Mobile, default 4× | Mobile, calibrated 1× | Host benchmarkIndex |
|---|---|---|---|---|
| `f24d573` | 76, 90, 80 | 64, 72, 70 | 92, 91, 91 | 778–1256 |
| `999ec54` | **92, 95, 95** | 68, 67, 73 | **92, 90, 92** | 807–1398 |
| `44aedc4` (final) | 78, 84, 83 | 66, 79, 60 | 91, 88, 92 | 377–887 |

- **Accessibility 100 and SEO 100 on all 27 runs. Best Practices 100 on 26.** The one 96 came from three script
  downloads reset by this laptop's network mid-run.
- **Desktop Performance follows how busy this laptop was, not the code.** It reached 90 or more whenever the host
  benchmarked at about 990 or higher (4 of 9 runs), and dropped to 76–84 when it was busy (index 377–844). The changes
  between these deploys were CSS widths and hover rules only. The earlier local production build scored 97–98.
- **Mobile at the default 4× CPU slowdown: 60–79, below the bar.** Lighthouse's throttling docs calibrate 4× for a
  fast desktop host (benchmarkIndex 1500–2000); this laptop measured 377–1398, where their table suggests about 1×.
  At 4× this host emulates a phone far slower than the mid-tier target, so main-thread blocking reaches 0.65–1.7 s.
- **Mobile calibrated to 1×: 88–92 (8 of 9 runs at 90 or more).** Blocking time 18–133 ms; layout shift 0.
- **Mobile LCP is simulated at 3.2–3.4 s, but the page paints its largest element with its first paint (observed
  about 1.4 s).** The simulation counts every script and font requested before this host's slow first paint
  (section 7) and replays them over slow 4G.

**Local verdict:** Accessibility, Best Practices and SEO pass clearly here too. Performance passed on desktop when
the laptop wasn't busy, and on mobile once CPU throttling was calibrated to this laptop. It missed at the uncalibrated
mobile default, which emulates a far slower phone on this hardware. PageSpeed Insights, on Google's calibrated
machines, settles it at 100 (above).

## 5. The checklist

[`design/phase3-checklist.md`](design/phase3-checklist.md) has every Reference Doc rule plus the Phase 3 standards,
each ticked with its evidence. **103 rows: 94 passed, 9 partial, 0 open.** The partial rows are the recorded
decisions in section 8, a missing recording or side-by-side image, or journeys that need testnet transactions.

The final audit for the checklist found three things that broke a Must, all fixed:
- **MO-10:** two link hover styles weren't limited to devices that can hover. They now sit inside
  `@media (hover: hover)` (`999ec54`).
- **MO-6:** the publish meter animated `width`. It now animates `transform: scaleX` (`999ec54`).
- **VF-4 / RS-4:** three paragraphs ran 77–88 characters a line at 1440 and wider. They're now capped, and the
  measured maximum is 72 (`44aedc4`, `design/qa/line-length.jsonl`). One lesson for the doc: CSS `ch` is the width
  of a "0", wider than average text in this font, so a 62ch cap still gave 88 characters a line. The caps use `em`
  and were measured.

## 6. What was checked, and how

All checks ran on the final build, every step with a hard timeout. The logs are in [`design/qa/`](design/qa/).

| Check | Result |
|---|---|
| Contract tests (`npm test`) | **92 passing** (4 min 48 s, local Hardhat network with the FHE mock; no testnet) |
| Web build (`next build`) | Passes |
| Widths 375 / 768 / 1440 | No horizontal overflow; layout shift 0–0.0001; "Connect wallet" on one line at 375 |
| Very wide (2560) | No overflow; the app centres at 1180 px; at most 72 characters a line |
| Touch targets | None under 44 × 44 px at any width |
| Keyboard | Landing 29 and app 28 tab stops, each with a visible ring, none hidden under the sticky nav; "Skip to content" first |
| Menus | The phone menu opens; Esc closes it and returns focus |
| Reduced motion | 0 running animations, nothing left hidden; hero: no sparks, no stamps, 4 rows steady |
| Pause motion | The feed freezes, and the choice is remembered |
| Theme memory | The choice survives a reload and another page; the address-bar colour follows |
| Theme switch | 110 contrast checks (11 steps × 5 targets × 2 directions), 0 failures, lowest 5.88:1, no blended pixel rows |
| Hero cycle traces | Per cycle, 2 sparks and 2 stamps (desktop and phone); the spark ends within 0–2 px of the seal's centre |
| Mock wallet | Connect → address shown → link to the app → connected in the app → restored after reload; wallet code loads only on click (2 chunks) |
| Console | No errors in the final runs. One earlier run logged one failed name lookup for the testnet RPC; the page retried and every check passed (`checks-dns-blip.jsonl`) |

**Theme switch: crossfade versus wipe.** The first version crossfaded the whole page. Measured at 30% of the way
through, text dropped to 1.28–1.81:1, far below the 4.5:1 minimum. You chose the hard-edged wipe. Every colour is a
root CSS variable switched in one step. The View Transitions API reveals the new theme behind a moving straight edge
(280 ms, instant under reduced motion), so every pixel is fully one theme or the other.

**The screenshot run that hung.** The old capture script had no time limits anywhere, so a browser call that never
answered stalled it forever. None of your three suspects was the cause (waiting for idle or animations, a changing
page height, phone-only errors). The exact old sequence then ran in 26 s without error, so the call that hung could
not be identified. The fix was in the runner, not the site:
- a hard timeout on every step;
- a log line written after each capture;
- one retry with a fresh browser;
- 1× capture for very tall phone pages;
- and, since this phase, a capture fails if the page is still loading chain data.

## 7. Performance work

- **Lighter landing:** the six static sections are server components; wallet code (wagmi) loads only on the app
  page or when "Connect wallet" is clicked. The landing's connect button imports a small helper on click, or when
  the browser is idle if you've connected before. The headline doesn't animate.
- **Tried and reverted:** Next's `inlineCss` option made the HTML 148 KB and the first paint later.
- **Cold-start cost on this machine:** a fresh browser profile spends 323–440 ms on its first layout. A static,
  script-free copy of the page still painted first at 700–1000 ms, while a trivial page paints at 172 ms. No single
  CSS feature was responsible (each one removed in turn, without effect). This host's first paint is slow, and that
  feeds the mobile LCP simulation (section 4).

## 8. Where the docs and the prompt disagreed, and other recorded decisions

Your rule: when a doc contradicts the prompt, follow the doc and report it.

- **Benchmarks:** the doc compares money and security flows against **Family**. The Phase 3 prompt named only
  Stripe and Linear, and those flows can only be walked with testnet transactions, which Phase 3 forbids. Family was
  not scored. To do in Phase 4, or drop from the doc (see section 10).
- **Fonts (VF-4, two typefaces at most):** the early direction boards used a mono font for data. It was removed, so
  the site uses Fraunces for display and Manrope for text. The integration code block uses the system's monospace,
  which isn't a loaded font.
- **Privacy over decoration:** ratings show as "☆☆☆☆☆ sealed" and amounts as "●●●● cUSDC", never values. Rows
  have no "capped" status, because whether a payer hit the cap is computed privately and showing it would leak it.
- **The hero feed replays real events** and is labelled "replay", rather than looking live.
- **Receipt #18** has no recorded block time, so its row says "time not recorded" and links to the payer's address.
- **Hero motion (LP-2):** the copy under the headline rises 14 px (no fade) while the seal enters, so text and
  image both move. Kept, because the copy is readable from the first frame.
- **"Refresh" changes to "Refreshing…" while it runs (ST-4).** Kept, because the word says what is happening.
- **Scoring rule:** every category at 8 or above (stricter than the doc), as above.
- **The research stats were checked against the paper** (arXiv 2606.26028) by Paul. 59.2% (BSC reviewers) and 100%
  (§7.4: no BSC feedback carries payment proof or task linkage) are correct. $0.0042 is the right number, but the
  paper's introduction gives it as the *median cost to fabricate or destroy a reputation on BSC*, not the cost of one
  fake review. The landing now says "$0.0042: the median cost to fake or wreck an agent's reputation on BNB Chain".
  The Why headline changed from "Fake reviews are almost free." to "Faking an agent's reputation costs less than a
  cent.", and the source line names §7.4 and the introduction. That stat appeared only on the landing (not in the
  app, the README or the link-preview image).

## 9. Not done, and why

- **iPhone field tap:** no iPhone was available. The other real-device checks passed on Android (section 11). The
  smoothness check was by eye; no frame recording was made on the phone.
- **Screen recordings:** video files are excluded from git, so motion is shown as timed frame sequences plus
  measured traces.
- **Real-user Core Web Vitals (CrUX, including INP):** these don't exist yet for a new site. PageSpeed's lab run
  shows LCP 0.9 s, TBT 0 ms and CLS 0 on mobile.
- **Family benchmark:** not scored (section 8).
- **A side-by-side before/after image:** not made. The "before" boards are in `design/directions/`.

## 10. Suggested improvements to the UI-UX Reference Doc (v1.1)

1. **Pin the Lighthouse setup.** Say which device profile counts (mobile is Lighthouse's default), and require the
   report to record the host's `benchmarkIndex`. Lighthouse's default 4× CPU slowdown assumes a fast desktop host
   (index 1500–2000); this laptop measured 778–1398, where Lighthouse's own docs suggest about 1×. Prefer
   PageSpeed Insights (Google's hardware) as the number of record, and real-user data once it exists.
2. **Add a theme-switch rule:** never crossfade one theme into the other (text fell to 1.3:1 mid-fade). Switch every
   colour in one step and reveal it with a hard edge or instantly, and test computed contrast at 0%, 50% and 100%.
3. **Make honesty a Must:** live numbers come from the source; anything illustrative says "example"; a number never
   animates to a value that isn't real; replays are labelled.
4. **For privacy products:** sealed values are never shown, and no derived per-row state (such as "capped") may
   reveal them.
5. **Ship bar:** state the every-category rule (all four at 8 or above) next to the weighted total, so phases don't
   differ.
6. **Benchmarks behind a login (Linear's app) or that need real money (Family):** say what to score instead (the
   public site and the vendor's own recordings), and let the phase prompt choose which benchmarks apply.
7. **Recordings (RV-2):** accept timed frame sequences with measured traces, or keep video outside git (release
   assets), because video bloats the repo.
8. **VF-4 and RS-4:** measure characters per rendered line; don't trust CSS `ch` (here 62ch was 88 characters).
9. **MO-6:** allow paint-only colour transitions on hover explicitly, or forbid them explicitly.
10. **LP-2:** allow above-the-fold text to move by transform only (no fade) while the hero image enters.
11. **ST-4:** say whether a loading button may change to a progress verb ("Refreshing…").
12. **Make the doc universal:** replace the Pi-specific examples ("Send 0.1 Pi", "open in Pi Browser") with
    neutral ones.
13. **Capture hygiene for evidence:** every step has a timeout; a capture of a page that is still loading counts as
    failed; evidence files are saved as UTF-8 and checked for garbled characters.

## 11. Manual checks for you

1. ~~**Give your own scores.**~~ **Done:** added to section 3; the final averages pass the ship bar.
2. ~~**PageSpeed Insights.**~~ **Done:** 100 / 100 / 100 / 100 on mobile and desktop (section 4).
3. ~~**Phone wallet test.**~~ **Passed** (Android, MetaMask in-app browser, 2027-01-01): the wallet connects and its
   address shows, the live band (3.5–4.0) and real receipts load, the app link works, and steps II–V unlock.
4. ~~**iPhone field.**~~ **Not applicable:** no iPhone was available. The amount field is 18 px, above the 16 px at
   which iPhones zoom.
5. ~~**Android smoothness.**~~ **Passed:** battery saver on, mobile data; the hero, Pause motion, the theme switch and
   a full scroll were smooth.
6. ~~**Notched phone.**~~ **Passed:** the header and footer stay clear of the camera cut-out and the navigation bar,
   and the address-bar colour matches the theme.
7. ~~**Screen reader.**~~ **Passed:** TalkBack reads the seal correctly.
8. ~~**Check two numbers against the paper.**~~ **Done:** 59.2% and 100% are correct; the $0.0042 wording was
   corrected (section 8).
9. **Optional recording.** Record 30 seconds of the landing hero and the app on your phone for the judges. Keep it
   out of the repo.
