# Earnmark — four design directions (Phase 3, Step 2)

Live previews: `/directions/a`, `/directions/b`, `/directions/c`, `/directions/d` (index at `/directions`).
They are temporary and will be removed once a direction is chosen. These screenshots stay.

Every preview has the same sections in the same order:
1. Nav.
2. Hero.
3. Why it matters (stats).
4. How it works (4 steps).
5. Same agent. Two scores.
6. Footer.

Each one also has a working theme toggle, and its motion runs.

## What is real and what is an example

- **Live, read from BSC testnet when the page loads.** These come from the same calls as the app's Scores panel:
  - the verified band in the hero card (A), the seal (B, D), the band panel and meter (C), and the marquee item "Band … posted" (B, D);
  - the raw ERC-8004 average and entry count;
  - the verified band card.
  - When the screenshots were taken they showed 4.15 / 5 from 35 entries, and band 3.5–4.0★.
- **Examples:** the receipt rows (A) and feed rows (C, D). Each panel carries an "example rows" label.
- **Changes from the brief, for honesty:**
  - Example rows show the rating as "☆☆☆☆☆ sealed" and the weight as a sealed (hatched) bar, never a value. Each review's stars are an encrypted `euint8`, and its weight is computed under FHE, so showing a value would teach the wrong privacy model.
  - Feed rows don't use a per-row "capped" status. Whether a review hit the per-payer cap is also computed privately. Rows show only what is public: a payment happened (amount ●●●● cUSDC) and the review was accepted ("weighted"), or the attempt reverted ("rejected").

## Shared behaviour (all four)

- **Theme.**
  - The first paint follows the system setting, set by a small script in `<head>`, so there's no flash of the wrong theme.
  - The toggle in the nav remembers the choice (`localStorage` key `earnmark-theme`).
  - The browser's `theme-color` and `color-scheme` follow the theme.
- **Scroll story.**
  - The page palette changes between sections as you scroll. Each section sets a colour zone when it reaches mid-screen, and the page background, text and nav blend over about 0.7 s. In A and in B's light theme, the page deepens into the dark stats band, so the band's edges melt away.
  - Blocks rise in once, the first time only (LP-2). This is off on phones (LP-3).
  - The step progress line is a CSS scroll-driven animation (`animation-timeline: view()`). Where that isn't supported, the full line simply shows.
  - Scrolling itself is never changed: no smooth-scroll library and no scroll-jacking (LP-1).
- **Motion controls.**
  - A "Pause motion" button stops every looping animation (MO-12).
  - With reduced motion on, nothing moves and nothing is hidden. Checked: 0 running animations and 0 hidden elements in all four.
- **Accessibility.**
  - Skip link; real links in the nav; visible focus rings.
  - Controls are at least 44 px tall.
  - Changing numbers use tabular figures.
- **Checks run** (headless Edge, extensions off): no console errors on any preview, and no horizontal overflow at 375 or 1440 px.

## Screenshots

Full-page captures were taken with `?capture`, which switches scroll effects off for the very tall capture viewport. Desktop is 1440 px at 1×; phone is 375 px at 2×. The theme came from the emulated system setting.

| Direction | Light 1440 | Dark 1440 | Light 375 | Dark 375 |
|---|---|---|---|---|
| A — Ledger | [a-light-1440](a-light-1440.png) | [a-dark-1440](a-dark-1440.png) | [a-light-375](a-light-375.png) | [a-dark-375](a-dark-375.png) |
| B — Hallmark | [b-light-1440](b-light-1440.png) | [b-dark-1440](b-dark-1440.png) | [b-light-375](b-light-375.png) | [b-dark-375](b-dark-375.png) |
| C — Signal | [c-light-1440](c-light-1440.png) | [c-dark-1440](c-dark-1440.png) | [c-light-375](c-light-375.png) | [c-dark-375](c-dark-375.png) |
| D — Hallmark + Signal | [d-light-1440](d-light-1440.png) | [d-dark-1440](d-dark-1440.png) | [d-light-375](d-light-375.png) | [d-dark-375](d-dark-375.png) |

## Moods and honest scores

These are Claude's scores alone, from screenshots and the running pages. The Reference Doc's full method isn't done yet; it comes at the Step 3 gate. That method means:
- recorded journeys side by side with the benchmark;
- three scorers;
- the benchmark scored too.

Scores are out of 10. Stripe is the reference for landing pages; Linear for calm, density and themes.

### A — Ledger

**Mood:** Stripe-clean and light first; a calm ledger of incoming receipts on indigo and cool white.

| vs | Score | Why |
|---|---|---|
| Stripe | **7** | Polished and readable, with a good hero card. But the look is the familiar SaaS template: Inter, indigo, rounded cards. Nothing about it could only be Earnmark (VF-1), and the doc docks points for a borrowed look. |
| Linear | **7** | Calm and well-spaced in both themes. Dark is designed, not inverted. Card-heavy, though, and structure is shown with borders more than felt. |

**To reach 9:**
- A signature moment that comes from the meaning, for example a receipt that stamps itself into the published band as you scroll.
- Fewer borders and more surface contrast.
- A display treatment that isn't stock Inter Tight.
- Real on-chain rows in the hero card.

### B — Hallmark

**Mood:** a gold assay hallmark on dark stone. Editorial, quiet and expensive; the mark you earn by paying.

| vs | Score | Why |
|---|---|---|
| Stripe | **8** | One strong signature visual tied directly to the name: a hallmark is literally a mark earned by passing assay. The serif-plus-gold system holds together in both themes, and the stats band reads like a printed ledger. The centred hero has no product proof above the fold, and the steps are text only. |
| Linear | **7** | Restrained and well-ordered, but wide letter-spaced uppercase and serif numbers are less dense and less scannable for app screens. The light theme is strong; the dark theme needs a little more surface separation. |

**To reach 9:**
- Real proof in the hero (this is what D does).
- A seal "stamp" moment linked to an actual publish.
- An app-screen variant with a tighter type scale.
- Fix "CONNECT WALLET" wrapping onto two lines at 375 px.

### C — Signal

**Mood:** an instrument panel; precise, dark and data-first, with lime signal on near-black.

| vs | Score | Why |
|---|---|---|
| Stripe | **7** | The data looks like real proof: the bento, the half-star meter and the scan line all work. Emotionally it's cool, though, and lime on black with mono labels is a common crypto and dev-tool look, so originality suffers. |
| Linear | **8** | The closest to Linear's calm and density: 1 px grid dividers, mono data, good hierarchy, and both themes generated from the same tokens. That closeness is also the risk, because the doc scores a copied look down. |

**To reach 9:**
- An idea of its own beyond "dashboard", for example the meter as the brand mark.
- Warmer, more distinctive accents.
- Show what faking a reputation costs in the meter.
- Real feed rows.

### D — Hallmark + Signal (the mix you suggested)

**Mood:** B's gold hallmark with a working ledger beside it; the seal is the promise, the feed is the proof.

| vs | Score | Why |
|---|---|---|
| Stripe | **8** | It keeps B's signature seal and adds proof above the fold: the scrolling feed shows paid vs no-payment reviews at a glance. That is Stripe's "real proof as design" lesson. The feed is still example rows, and the seal and feed don't yet interact. |
| Linear | **8** | The feed brings B's editorial calm closer to app density. The mono-for-data plus Manrope pairing is scannable, and both themes hold up. |

**To reach 9:**
- In Step 3, replace the example rows with real on-chain reviews that link to BscScan.
- Add one signature interaction: a new weighted row "stamps" the seal.
- Tighten the phone hero, so the seal is smaller and the CTAs sit higher.
- Fix "CONNECT WALLET" wrapping at 375 px.
- Add a menu for the nav links on narrow screens; they are currently hidden below about 900 px.

## Known gaps in these previews (to fix in the full build)

- The nav links are hidden below about 900 px and there's no menu yet.
- In B and D, "CONNECT WALLET" wraps onto two lines at 375 px.
- A's "Pause motion" button sits below the hero card, and its placement needs design.
- No recorded motion video yet. RV-2 wants one at the Step 3 gate.
