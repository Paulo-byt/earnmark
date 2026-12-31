# Phase 3 checklist — Earnmark

Generated from [UI-UX-Reference-v1.0.md](UI-UX-Reference-v1.0.md) (every rule is a Must) plus the fixed Phase 3 standards.
Status: `[ ]` open · `[x]` passed (with evidence) · `[~]` partial or not checkable here (reason given).
Ticked at the end of Phase 3 in docs/PHASE3_REPORT.md terms; evidence column filled then.

## Fixed Phase 3 standards (on top of the doc)

| # | Standard | Status | Evidence |
|---|---|---|---|
| FX-1 | Light AND dark themes | [ ] | |
| FX-2 | Theme follows the visitor's system setting by default | [ ] | |
| FX-3 | Visible theme toggle that remembers the visitor's choice | [ ] | |
| FX-4 | Premium motion-graphics landing page: scroll-driven animation | [ ] | |
| FX-5 | Colour themes transition smoothly between sections as you scroll (not just fades) | [ ] | |
| FX-6 | Scored side by side against Stripe (primary) and Linear | [ ] | |
| FX-7 | Ship bar: 8/10 or above in every category | [ ] | |
| FX-8 | Honesty: live-score numbers (raw average, entry count, verified band, feed rows) read from the chain; anything illustrative labelled "example" | [ ] | |
| FX-9 | Encrypted amounts always shown as "●●●● cUSDC", never a number | [ ] | |
| FX-10 | No contract logic change, no redeploy, no address change, no testnet transaction | [ ] | |
| FX-11 | Lighthouse on the deployed landing page: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 90 | [ ] | |
| FX-12 | Works at 375px, 768px, 1440px; no layout shift from fonts or animations; no console errors | [ ] | |
| FX-13 | Every existing wallet flow keeps working (restyle only) | [ ] | |

## Ship bar (section 3 of the doc)

| # | Condition | Status | Evidence |
|---|---|---|---|
| SB-1 | Weighted total 8.0 or higher (Design 40%, Usability 30%, Creativity 20%, Content 10%) | [ ] | |
| SB-2 | No single criterion below 7 | [ ] | |
| SB-3 | Zero Must failures in sections 4 to 15 | [ ] | |
| SB-4 | Gap list written; anything left unfixed is a recorded decision | [ ] | |
| SB-5 | Benchmarks scored too (Stripe, Linear at 9+), else recalibrate | [ ] | |
| SB-6 | Three scorers (Paul, Claude, an independent reviewer), averaged | [ ] | |

## 4. Visual foundations

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| VF-1 | One idea, carried everywhere: the visual concept comes from the product's meaning, so it couldn't belong to another brand. | State the concept in one sentence; every section visibly uses it. | [ ] | |
| VF-2 | Colours generated in a perceptually even colour space (OKLCH/LCH) from a few inputs: base, accent, contrast. | Tokens defined in OKLCH; changing the contrast input regenerates the palette. | [ ] | |
| VF-3 | Restraint: one accent colour plus one alarm colour used only for real problems. Neutrals tinted toward the brand hue, never flat grey. | Count accents per screen. | [ ] | |
| VF-4 | Two typefaces at most: a display face for headlines and a highly readable text face. Body text 16–20px; lines 50–75 characters (30–50 on phones is fine). | Measure at 390px and 1440px. | [ ] | |
| VF-5 | Form fields use at least 16px text so iPhones don't auto-zoom. | Tap every field on an iPhone. | [ ] | |
| VF-6 | Depth done properly: at least two shadow layers, semi-transparent borders, inner corner radius never larger than the outer one. | Inspect cards and buttons. | [ ] | |
| VF-7 | Structure is felt, not seen: soft dividers, minimal icons and separators; navigation recedes so content leads. | Remove each divider or icon: if nothing breaks, it stays removed. | [ ] | |
| VF-8 | Everything aligns to something; nudge by 1px for optical alignment where needed. | Overlay a grid on screenshots. | [ ] | |
| VF-9 | Changing or compared numbers use tabular, equal-width digits so they don't jitter. | Watch a counter tick. | [ ] | |

## 5. Themes: light and dark

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| TH-1 | Every build ships both a light and a dark theme, generated from the same tokens (base, accent, contrast), not hand-painted twice. | Switch themes: every token changes from one source. | [ ] | |
| TH-2 | The theme follows the phone's setting by default, with a visible manual switch that remembers the choice. | Change the phone setting; toggle; reload. | [ ] | |
| TH-3 | Dark is designed, not inverted: surfaces get lighter as they rise (background, card, sheet, modal), shadows are replaced by surface contrast, and accents are re-tuned so they don't glow. | Side-by-side review of both themes. | [ ] | |
| TH-4 | Both themes pass every contrast rule in section 7 independently. | Contrast check in each theme. | [ ] | |
| TH-5 | The app's concept works in both themes; the signature visual has a version for each. | Review the hero and signature moment in each theme. | [ ] | |
| TH-6 | The browser chrome matches: theme-color set per theme, and color-scheme set to dark in the dark theme. | Check the phone's address bar colour. | [ ] | |
| TH-7 | Every screenshot set in a report includes both themes. | Report checklist. | [ ] | |

## 6. Motion in the product

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| MO-1 | Every animation has a job: show where something came from, show a change of state, explain, give feedback, or soften a jarring change. No job, no animation. | Name the job of each animation in the spec. | [ ] | |
| MO-2 | Frequency rule: actions used constantly get little or no animation; rare moments (first run, success, finishing an important task) get the delight. | List animations by how often they fire. | [ ] | |
| MO-3 | Durations: button press 100–160ms; tooltips 125–200ms; dropdowns 150–250ms; sheets and modals 200–500ms; general UI under 300ms. Storytelling motion on landing pages may run longer. | Measure in browser dev tools. | [ ] | |
| MO-4 | Easing: ease-out for entering and leaving, ease-in-out for moving on screen, never ease-in. Strong custom curves, e.g. cubic-bezier(0.23, 1, 0.32, 1). | Code review of every transition. | [ ] | |
| MO-5 | Never grow from nothing: enter from scale 0.9–0.97 with opacity 0. Buttons press down to 0.95–0.98. | Slow-motion screen recording. | [ ] | |
| MO-6 | Animate only transform and opacity (clip-path allowed). Never transition "all", width, height, top, left or margins. | Search the code. | [ ] | |
| MO-7 | Motion can be interrupted: people can act mid-animation. Gestures use springs with a small bounce (0.1–0.3). | Tap again during an animation. | [ ] | |
| MO-8 | Continuity: an object on two screens travels between them instead of disappearing and reappearing. | Screen recording of each flow. | [ ] | |
| MO-9 | Group entrances stagger 30–80ms apart and never stop the user from acting. | Tap a button while a list is entering. | [ ] | |
| MO-10 | Hover effects only on devices that truly hover. | Test on a phone. | [ ] | |
| MO-11 | Reduced motion means fewer, gentler animations: keep fades and colour changes, remove movement. | Turn on the phone's reduce-motion setting. | [ ] | |
| MO-12 | Anything that moves on its own for more than 5 seconds has a pause or stop control. | Check every looping animation. | [ ] | |

## 7. Landing page and scroll storytelling

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| LP-1 | Never change how scrolling feels (speed or direction). Effects may follow the scroll; they never take control of it. No smooth-scroll libraries. | Flick-scroll on a phone: it behaves like any normal page. | [ ] | |
| LP-2 | Text is readable at once, or fades in fast (100–400ms), only the first time. In a section, animate text or images, not both. | Scroll down and back up: nothing re-animates. | [ ] | |
| LP-3 | On phones, scroll-triggered fades are kept to a minimum. | Phone review of every section. | [ ] | |
| LP-4 | The next section peeks into view so people don't think the page has ended. | Screenshot at each scroll stop. | [ ] | |
| LP-5 | Above-the-fold content loads immediately; nothing important waits for an animation. | Largest Contentful Paint (section 9). | [ ] | |
| LP-6 | Progressive disclosure: one section that opens details on demand beats ever more sections. | Each section earns its place. | [ ] | |
| LP-7 | Real proof as design: every number shown is real and sourced. | Check each number. | [ ] | |
| LP-8 | No stock tropes: cursor-follow blob, default smooth scroll, boilerplate WebGL plane. | Design review against this list. | [ ] | |
| LP-9 | Copy in animated sections is short and punchy; no placeholder text or stock-feel images. | Read every line aloud. | [ ] | |

## 8. Accessibility (WCAG 2.2, level AA)

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| AC-1 | Meet WCAG 2.2 AA: text contrast at least 4.5:1; large text and controls at least 3:1, in both themes. | Automated check plus contrast checker. | [ ] | |
| AC-2 | Tap targets at least 44×44px on touch screens (the legal minimum is 24×24). | axe plus manual review. | [ ] | |
| AC-3 | Keyboard focus is always visible and never hidden behind sticky bars or banners. | Tab through every page. | [ ] | |
| AC-4 | Never rely on colour alone; icon-only buttons have text labels for screen readers. | Screen-reader pass. | [ ] | |
| AC-5 | Anything done by dragging also works with a single tap or click. | Try every drag without dragging. | [ ] | |
| AC-6 | Never block zoom or paste. | Pinch-zoom and paste on a phone. | [ ] | |
| AC-7 | Toasts and inline errors are announced politely to screen readers. | Screen-reader pass. | [ ] | |
| AC-8 | A skip-to-content link exists; navigation uses real links. | Keyboard test. | [ ] | |

## 9. Performance

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| PF-1 | Core Web Vitals "good" on mobile: LCP 2.5s or less, INP 200ms or less, CLS 0.1 or less. | PageSpeed Insights, mobile. | [ ] | |
| PF-2 | 60 frames per second on a mid-range Android; no stutter anywhere, especially the hero. | Performance recording on a real phone. | [ ] | |
| PF-3 | Tool order: CSS first (including CSS scroll-driven animations), then the Web Animations API, then libraries. GSAP only for complex timelines. | Code review; bundle size. | [ ] | |
| PF-4 | Motion stays light: animation code and assets kept small (Stripe's onboarding animation was about 5KB in total). | Bundle analyser. | [ ] | |
| PF-5 | Images have explicit sizes; below-the-fold images lazy-load; only above-the-fold images preload; fonts preloaded and subset. | Lighthouse audit. | [ ] | |
| PF-6 | Actions that save data finish in under 500ms, or show progress. | Network panel. | [ ] | |
| PF-7 | Tested with power-saving mode on and on mobile data. | Real-device pass. | [ ] | |

## 10. Screen states

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| ST-1 | Every data area has designed states: loading, empty, sparse, full, error, plus any platform states (e.g. offline, "open in Pi Browser"). | State checklist signed off per screen. | [ ] | |
| ST-2 | Every screen offers a next step or a way to recover. No dead ends. | Walk every journey (section 15). | [ ] | |
| ST-3 | Skeletons match the real layout exactly. | Compare skeleton and loaded screenshots. | [ ] | |
| ST-4 | Spinners wait 150–300ms before appearing and stay at least 300–500ms once shown. Loading buttons keep their label. | Throttle the network and watch. | [ ] | |
| ST-5 | Instant (optimistic) updates roll back cleanly or offer Undo if the action fails. | Force a failure. | [ ] | |
| ST-6 | Empty states explain why it's empty and offer the one action that fills it. | Review every empty state. | [ ] | |

## 11. Navigation and flow

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| NV-1 | Gradual revelation: core actions visible; everything else appears when it becomes relevant. | Count actions on first view. | [ ] | |
| NV-2 | Sheets for quick, temporary steps (confirmations, warnings), one thing each; full screens for longer flows. | Review every sheet. | [ ] | |
| NV-3 | Direction means something: forward slides one way, back the other; tabs slide toward the tapped tab. | Screen recording. | [ ] | |
| NV-4 | Destructive or money actions wait for a deliberate final confirmation; light actions respond instantly. | Review every irreversible action. | [ ] | |
| NV-5 | State lives in the address so links, refresh and Back work. | Refresh mid-flow; press Back. | [ ] | |

## 12. Words on screen

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| WD-1 | Copy is short, specific and useful. No placeholder text, no filler. | Read every screen aloud. | [ ] | |
| WD-2 | Errors sit next to what caused them, are clearly visible, and say how to fix it. | Trigger every error. | [ ] | |
| WD-3 | Buttons name the action ("Send 0.1 Pi", not "Submit"). A label change can signal a serious step (Continue becomes Confirm). | Review every button. | [ ] | |
| WD-4 | Help is inline; tooltips are a last resort. | Count tooltips. | [ ] | |
| WD-5 | Typographic polish: curly quotes, a real ellipsis (…), non-breaking spaces in amounts and units. | Proofread. | [ ] | |

## 13. Trust

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| TR-1 | Smoothness is trust: no glitchy motion, especially around money or security. | Real-device smoothness check. | [ ] | |
| TR-2 | Show the receipt: what you entered is visibly what gets sent; a short checklist before any payment; warnings at the moment they matter. | Review every payment flow. | [ ] | |
| TR-3 | Reward important tasks: a celebration after a completed safety or setup step. | Review success moments. | [ ] | |
| TR-4 | Polish everywhere, not only the hero: no neglected screens. | Walk every screen (section 15). | [ ] | |
| TR-5 | Trade-off test for every shortcut: does it ruin someone's day, erode trust, or risk making the news? | Asked at every gate. | [ ] | |

## 14. Responsive

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| RS-1 | Phone first: the 390px view is designed before anything else. | Design order in the spec. | [ ] | |
| RS-2 | Checked at phone, laptop and very wide screens (zoom out to 50%). | Screenshots at three sizes. | [ ] | |
| RS-3 | Safe areas respected (notches, home bar). | Test on a notched phone. | [ ] | |
| RS-4 | Text width capped on big screens (50–75 characters per line). | Measure at 1440px+. | [ ] | |

## 15. Review routine (every design gate)

| ID | Rule | How we check it | Status | Evidence |
|---|---|---|---|---|
| RV-1 | "Minimum viable quality" is written into each phase prompt before building. | Bar present in the prompt. | [ ] | |
| RV-2 | Judged in motion: a screen recording, not only screenshots. | Recording attached to the report. | [ ] | |
| RV-3 | Before-and-after comparison for every design pass, in both themes. | Side-by-side screenshots in the report. | [ ] | |
| RV-4 | Every essential journey walked end to end, hunting dead ends and inconsistencies. | Journey checklist per app. | [ ] | |
| RV-5 | Automated checks run (axe for accessibility, PageSpeed for speed), then manual checks for what tools can't catch. | Results pasted into the report. | [ ] | |
| RV-6 | Real-device pass: mid-range Android, inside the target browser, power-saving on, mobile data. | Video from the phone. | [ ] | |
| RV-7 | Side-by-side benchmark scorecard completed (section 3). | Scorecard in the report. | [ ] | |
