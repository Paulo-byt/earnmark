<!-- Extracted from docs/design/UI-UX-Reference-v1.0.docx (the original Word file is next to this one). Text only; formatting simplified to Markdown. -->

# UI/UX Reference Doc

The premium standard every build is designed, checked and scored against

Paul Adesola · Version 1.0 · 23 December 2026

Every rule in this document is a Must. A build ships only when it passes every rule and clears the benchmark scorecard in section 3. The doc is universal: app-specific choices (a concept, a palette, a signature moment) live in each app's own design spec, which must obey this doc.

# 1. How to use this doc

1. **Before building:** write the app's design spec (concept in one sentence, palette, type, signature moment) and check it against sections 4 to 15.
1. **In every Claude Code prompt that touches UI:** include the relevant rule IDs as hard requirements, and ask for the checks in the report.
1. **At every design gate:** run the review routine (section 15), then the side-by-side benchmark scorecard (section 3).
1. **After every build:** note what we learned and update this doc (section 16). The goal is getting better with every build.

# 2. The benchmarks (our 10/10 references)

We study these because they are widely recognised as the best at what they do. We match their quality, not their look: originality is scored, and a copied look loses points.

| **Benchmark** |** Compare against it for** |** What we take from it** |
| --- | --- | --- |
| Stripe (stripe.com) | Landing pages, storytelling, signature visuals, overall polish. Our primary reference. | One signature visual tuned obsessively; progressive disclosure instead of endless sections; restrained, deliberate card motion; real proof (live numbers) as design; accessible colour that still looks beautiful; a quality bar, not just a launch bar. |
| Linear (linear.app) | App screens: calm, density, hierarchy, light and dark themes. | Themes generated from a few inputs (base, accent, contrast); content leads, navigation recedes; structure felt, not seen; fewer icons and dividers; predictable placement. |
| Family (family.co) | Motion, money and security flows, trust. | Simplicity, fluidity, delight; objects travel between screens; the amount you enter visibly carries into confirmation; delight rationed to rare moments; celebrating security tasks. |
| Rulebooks | Detail checks | Vercel Web Interface Guidelines; Emil Kowalski's animation standards; Rauno Freiberg's interaction principles; WCAG 2.2; Core Web Vitals; Nielsen Norman Group research. |

# 3. Ship bar: the side-by-side benchmark scorecard

We score our build next to the benchmark, not in isolation. Seeing a 10/10 product beside ours keeps the scoring honest.

### Method

1. Pick the benchmark per screen type: landing page vs Stripe, app screens vs Linear, money/security flows and motion vs Family.
1. Record the same kind of journey on both, at phone width (390px) and laptop width. For app-only benchmarks (Family), use their own published recordings.
1. Score both side by side, 0 to 10, on the four jury criteria below. The benchmark is scored too: if it doesn't land at 9 or above, our scoring is off and we recalibrate.
1. Three scorers: Paul, Claude, and an independent reviewer who hasn't seen the build process (fresh eyes). Use the average.
1. Write down the gap to the benchmark for each criterion, with a fix list.

### Scorecard

| **Criterion** |** Weight** |** Benchmark** |** Ours** |** Gap and fixes** |
| --- | --- | --- | --- | --- |
| Design (type, layout, colour, one strong idea) | 40% |  |  |  |
| Usability (navigation, smoothness, speed, responsiveness, accessibility) | 30% |  |  |  |
| Creativity (originality that couldn't belong to another brand) | 20% |  |  |  |
| Content (copy, visuals, proof) | 10% |  |  |  |
| Weighted total | 100% |  |  |  |

### Ship only when all four are true

- Weighted total is 8.0 or higher.
- No single criterion scores below 7.
- Zero Must failures anywhere in sections 4 to 15.
- The gap list is written, and anything left unfixed is a conscious, recorded decision.

# 4. Visual foundations

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| VF-1 | One idea, carried everywhere: the visual concept comes from the product's meaning, so it couldn't belong to another brand. | State the concept in one sentence; every section visibly uses it. | Awwwards juror |
| VF-2 | Colours generated in a perceptually even colour space (OKLCH/LCH) from a few inputs: base, accent, contrast. | Tokens defined in OKLCH; changing the contrast input regenerates the palette. | Linear; Stripe |
| VF-3 | Restraint: one accent colour plus one alarm colour used only for real problems. Neutrals tinted toward the brand hue, never flat grey. | Count accents per screen. | Linear; Vercel |
| VF-4 | Two typefaces at most: a display face for headlines and a highly readable text face. Body text 16–20px; lines 50–75 characters (30–50 on phones is fine). | Measure at 390px and 1440px. | Baymard; Linear |
| VF-5 | Form fields use at least 16px text so iPhones don't auto-zoom. | Tap every field on an iPhone. | Vercel |
| VF-6 | Depth done properly: at least two shadow layers, semi-transparent borders, inner corner radius never larger than the outer one. | Inspect cards and buttons. | Vercel |
| VF-7 | Structure is felt, not seen: soft dividers, minimal icons and separators; navigation recedes so content leads. | Remove each divider or icon: if nothing breaks, it stays removed. | Linear |
| VF-8 | Everything aligns to something; nudge by 1px for optical alignment where needed. | Overlay a grid on screenshots. | Vercel |
| VF-9 | Changing or compared numbers use tabular, equal-width digits so they don't jitter. | Watch a counter tick. | Vercel |

# 5. Themes: light and dark

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| TH-1 | Every build ships both a light and a dark theme, generated from the same tokens (base, accent, contrast), not hand-painted twice. | Switch themes: every token changes from one source. | Linear |
| TH-2 | The theme follows the phone's setting by default, with a visible manual switch that remembers the choice. | Change the phone setting; toggle; reload. | Linear; Vercel |
| TH-3 | Dark is designed, not inverted: surfaces get lighter as they rise (background, card, sheet, modal), shadows are replaced by surface contrast, and accents are re-tuned so they don't glow. | Side-by-side review of both themes. | Linear |
| TH-4 | Both themes pass every contrast rule in section 7 independently. | Contrast check in each theme. | W3C |
| TH-5 | The app's concept works in both themes; the signature visual has a version for each. | Review the hero and signature moment in each theme. | Awwwards juror |
| TH-6 | The browser chrome matches: theme-color set per theme, and color-scheme set to dark in the dark theme. | Check the phone's address bar colour. | Vercel |
| TH-7 | Every screenshot set in a report includes both themes. | Report checklist. | Our rule |

# 6. Motion in the product

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| MO-1 | Every animation has a job: show where something came from, show a change of state, explain, give feedback, or soften a jarring change. No job, no animation. | Name the job of each animation in the spec. | Emil Kowalski; Vercel |
| MO-2 | Frequency rule: actions used constantly get little or no animation; rare moments (first run, success, finishing an important task) get the delight. | List animations by how often they fire. | Emil Kowalski; Family; Rauno Freiberg |
| MO-3 | Durations: button press 100–160ms; tooltips 125–200ms; dropdowns 150–250ms; sheets and modals 200–500ms; general UI under 300ms. Storytelling motion on landing pages may run longer. | Measure in browser dev tools. | Emil Kowalski |
| MO-4 | Easing: ease-out for entering and leaving, ease-in-out for moving on screen, never ease-in. Strong custom curves, e.g. cubic-bezier(0.23, 1, 0.32, 1). | Code review of every transition. | Emil Kowalski |
| MO-5 | Never grow from nothing: enter from scale 0.9–0.97 with opacity 0. Buttons press down to 0.95–0.98. | Slow-motion screen recording. | Emil Kowalski |
| MO-6 | Animate only transform and opacity (clip-path allowed). Never transition "all", width, height, top, left or margins. | Search the code. | Emil Kowalski; Vercel |
| MO-7 | Motion can be interrupted: people can act mid-animation. Gestures use springs with a small bounce (0.1–0.3). | Tap again during an animation. | Emil Kowalski; Rauno Freiberg |
| MO-8 | Continuity: an object on two screens travels between them instead of disappearing and reappearing. | Screen recording of each flow. | Family; Rauno Freiberg |
| MO-9 | Group entrances stagger 30–80ms apart and never stop the user from acting. | Tap a button while a list is entering. | Emil Kowalski |
| MO-10 | Hover effects only on devices that truly hover. | Test on a phone. | Emil Kowalski |
| MO-11 | Reduced motion means fewer, gentler animations: keep fades and colour changes, remove movement. | Turn on the phone's reduce-motion setting. | Emil Kowalski; Vercel |
| MO-12 | Anything that moves on its own for more than 5 seconds has a pause or stop control. | Check every looping animation. | Vercel |

# 7. Landing page and scroll storytelling

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| LP-1 | Never change how scrolling feels (speed or direction). Effects may follow the scroll; they never take control of it. No smooth-scroll libraries. | Flick-scroll on a phone: it behaves like any normal page. | NN/g; Awwwards juror |
| LP-2 | Text is readable at once, or fades in fast (100–400ms), only the first time. In a section, animate text or images, not both. | Scroll down and back up: nothing re-animates. | NN/g |
| LP-3 | On phones, scroll-triggered fades are kept to a minimum. | Phone review of every section. | NN/g |
| LP-4 | The next section peeks into view so people don't think the page has ended. | Screenshot at each scroll stop. | NN/g |
| LP-5 | Above-the-fold content loads immediately; nothing important waits for an animation. | Largest Contentful Paint (section 9). | NN/g; web.dev |
| LP-6 | Progressive disclosure: one section that opens details on demand beats ever more sections. | Each section earns its place. | Stripe |
| LP-7 | Real proof as design: every number shown is real and sourced. | Check each number. | Stripe; NN/g |
| LP-8 | No stock tropes: cursor-follow blob, default smooth scroll, boilerplate WebGL plane. | Design review against this list. | Awwwards juror |
| LP-9 | Copy in animated sections is short and punchy; no placeholder text or stock-feel images. | Read every line aloud. | NN/g; Awwwards juror |

# 8. Accessibility (WCAG 2.2, level AA)

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| AC-1 | Meet WCAG 2.2 AA: text contrast at least 4.5:1; large text and controls at least 3:1, in both themes. | Automated check plus contrast checker. | W3C |
| AC-2 | Tap targets at least 44×44px on touch screens (the legal minimum is 24×24). | axe plus manual review. | W3C; Apple |
| AC-3 | Keyboard focus is always visible and never hidden behind sticky bars or banners. | Tab through every page. | W3C; Vercel |
| AC-4 | Never rely on colour alone; icon-only buttons have text labels for screen readers. | Screen-reader pass. | Vercel |
| AC-5 | Anything done by dragging also works with a single tap or click. | Try every drag without dragging. | W3C |
| AC-6 | Never block zoom or paste. | Pinch-zoom and paste on a phone. | Vercel |
| AC-7 | Toasts and inline errors are announced politely to screen readers. | Screen-reader pass. | Vercel |
| AC-8 | A skip-to-content link exists; navigation uses real links. | Keyboard test. | Vercel |

# 9. Performance

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| PF-1 | Core Web Vitals "good" on mobile: LCP 2.5s or less, INP 200ms or less, CLS 0.1 or less. | PageSpeed Insights, mobile. | web.dev |
| PF-2 | 60 frames per second on a mid-range Android; no stutter anywhere, especially the hero. | Performance recording on a real phone. | Awwwards juror |
| PF-3 | Tool order: CSS first (including CSS scroll-driven animations), then the Web Animations API, then libraries. GSAP only for complex timelines. | Code review; bundle size. | Vercel; WebKit |
| PF-4 | Motion stays light: animation code and assets kept small (Stripe's onboarding animation was about 5KB in total). | Bundle analyser. | Stripe |
| PF-5 | Images have explicit sizes; below-the-fold images lazy-load; only above-the-fold images preload; fonts preloaded and subset. | Lighthouse audit. | Vercel |
| PF-6 | Actions that save data finish in under 500ms, or show progress. | Network panel. | Vercel |
| PF-7 | Tested with power-saving mode on and on mobile data. | Real-device pass. | Vercel |

# 10. Screen states

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| ST-1 | Every data area has designed states: loading, empty, sparse, full, error, plus any platform states (e.g. offline, "open in Pi Browser"). | State checklist signed off per screen. | Vercel; NN/g |
| ST-2 | Every screen offers a next step or a way to recover. No dead ends. | Walk every journey (section 15). | Vercel; Stripe |
| ST-3 | Skeletons match the real layout exactly. | Compare skeleton and loaded screenshots. | Vercel; NN/g |
| ST-4 | Spinners wait 150–300ms before appearing and stay at least 300–500ms once shown. Loading buttons keep their label. | Throttle the network and watch. | Vercel |
| ST-5 | Instant (optimistic) updates roll back cleanly or offer Undo if the action fails. | Force a failure. | Vercel |
| ST-6 | Empty states explain why it's empty and offer the one action that fills it. | Review every empty state. | NN/g |

# 11. Navigation and flow

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| NV-1 | Gradual revelation: core actions visible; everything else appears when it becomes relevant. | Count actions on first view. | Family; Stripe |
| NV-2 | Sheets for quick, temporary steps (confirmations, warnings), one thing each; full screens for longer flows. | Review every sheet. | Family |
| NV-3 | Direction means something: forward slides one way, back the other; tabs slide toward the tapped tab. | Screen recording. | Family; Rauno Freiberg |
| NV-4 | Destructive or money actions wait for a deliberate final confirmation; light actions respond instantly. | Review every irreversible action. | Rauno Freiberg; Vercel |
| NV-5 | State lives in the address so links, refresh and Back work. | Refresh mid-flow; press Back. | Vercel |

# 12. Words on screen

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| WD-1 | Copy is short, specific and useful. No placeholder text, no filler. | Read every screen aloud. | Awwwards juror; NN/g |
| WD-2 | Errors sit next to what caused them, are clearly visible, and say how to fix it. | Trigger every error. | NN/g |
| WD-3 | Buttons name the action ("Send 0.1 Pi", not "Submit"). A label change can signal a serious step (Continue becomes Confirm). | Review every button. | Family |
| WD-4 | Help is inline; tooltips are a last resort. | Count tooltips. | Vercel |
| WD-5 | Typographic polish: curly quotes, a real ellipsis (…), non-breaking spaces in amounts and units. | Proofread. | Vercel |

# 13. Trust

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| TR-1 | Smoothness is trust: no glitchy motion, especially around money or security. | Real-device smoothness check. | Family; e-payment study |
| TR-2 | Show the receipt: what you entered is visibly what gets sent; a short checklist before any payment; warnings at the moment they matter. | Review every payment flow. | Family |
| TR-3 | Reward important tasks: a celebration after a completed safety or setup step. | Review success moments. | Family |
| TR-4 | Polish everywhere, not only the hero: no neglected screens. | Walk every screen (section 15). | Family; Stripe |
| TR-5 | Trade-off test for every shortcut: does it ruin someone's day, erode trust, or risk making the news? | Asked at every gate. | Stripe |

# 14. Responsive

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| RS-1 | Phone first: the 390px view is designed before anything else. | Design order in the spec. | Awwwards juror |
| RS-2 | Checked at phone, laptop and very wide screens (zoom out to 50%). | Screenshots at three sizes. | Vercel |
| RS-3 | Safe areas respected (notches, home bar). | Test on a notched phone. | Vercel |
| RS-4 | Text width capped on big screens (50–75 characters per line). | Measure at 1440px+. | Baymard |

# 15. Review routine (every design gate)

| **ID** |** Rule (all Must)** |** How we check it** |** Source** |
| --- | --- | --- | --- |
| RV-1 | "Minimum viable quality" is written into each phase prompt before building. | Bar present in the prompt. | Stripe |
| RV-2 | Judged in motion: a screen recording, not only screenshots. | Recording attached to the report. | Stripe |
| RV-3 | Before-and-after comparison for every design pass, in both themes. | Side-by-side screenshots in the report. | Linear |
| RV-4 | Every essential journey walked end to end, hunting dead ends and inconsistencies. | Journey checklist per app. | Stripe |
| RV-5 | Automated checks run (axe for accessibility, PageSpeed for speed), then manual checks for what tools can't catch. | Results pasted into the report. | W3C tooling; web.dev |
| RV-6 | Real-device pass: mid-range Android, inside the target browser, power-saving on, mobile data. | Video from the phone. | Our rule |
| RV-7 | Side-by-side benchmark scorecard completed (section 3). | Scorecard in the report. | Our rule |

# 16. Change log

| **Version** |** Changes** |
| --- | --- |
| 1.0 (23 Dec 2026) | First version, built from research on Stripe, Linear, Family, Vercel, Emil Kowalski, Rauno Freiberg, NN/g, W3C and web.dev. Decisions: every rule is a Must; ship bar is the side-by-side benchmark scorecard at 8/10 or higher; every build ships light and dark themes; the doc is universal; Stripe is the primary reference. |
| Next | After each build: what worked, what failed, rules added or tightened. |

# 17. Sources

- Stripe: How Stripe built their new website, Y Combinator talk with Katie Dill (Apr 2026), summary: summify.io/discover/how-stripe-built-their-new-website-ypzNhw
- Stripe: Connect: behind the front-end experience: stripe.com/blog/connect-front-end-experience
- Stripe: Designing accessible color systems: stripe.com/blog/accessible-color-systems
- Linear: A calmer interface for a product in motion (2026): linear.app/now/behind-the-latest-design-refresh
- Linear: How we redesigned the Linear UI, part II (2024): linear.app/now/how-we-redesigned-the-linear-ui
- Benji Taylor: Family Values: benji.org/family-values
- Emil Kowalski: Animation standards: github.com/emilkowalski/skills; emilkowal.ski/ui/great-animations
- Rauno Freiberg: Invisible details of interaction design: rauno.me/craft/interaction-design
- Vercel: Web Interface Guidelines: vercel.com/design/guidelines
- Nielsen Norman Group: Scrolljacking 101; Scroll Fading 101; Skeleton screens; Empty states; Error-message guidelines: nngroup.com/articles
- W3C: What's new in WCAG 2.2: w3.org/WAI/standards-guidelines/wcag/new-in-22
- Apple: UI design tips (hit targets): developer.apple.com/design/tips
- web.dev: Core Web Vitals thresholds: web.dev/articles/defining-core-web-vitals-thresholds
- WebKit: Features in Safari 26.0: webkit.org/blog/17333/webkit-features-in-safari-26-0
- Awwwards: Evaluation system: awwwards.com/about-evaluation; judging criteria explained (juror, 2026): hontran.dev/blog/awwwards-judging-criteria
- Baymard Institute: The optimal line length: baymard.com/blog/line-length-readability
- Kishnani et al.: Perceived security and privacy of e-payment applications (arXiv preprint, 2024): arxiv.org/abs/2407.05446
