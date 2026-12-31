# Earnmark motion frames (Phase 3, Direction D)

Still frames of the landing's motion, captured on 2026-12-31 in headless Microsoft Edge from a local production
build. The number after the index is the time in milliseconds since capture started.

- `cycle-desk-*.png`: 31 frames, about 9.5 s of the hero signature cycle at 1440 px (dark theme): a WEIGHTED
  feed row sends a gold spark into the seal, which stamps and brightens; a REJECTED row shakes and fades out.
- `cycle-phone-*.png`: 27 frames of the same cycle at 390 px.
- `cycle-trace/`: the cycle measured every 50 ms for 14 s (desktop, phone, reduced motion, paused): when each row
  lands, the spark's closest distance to the seal centre (0â€“2 px), the stamp, and how many rows are shown.
- `theme-switch/`: the theme switch, paused with the Web Animations API at 0%, 50% and 100%, in both directions,
  plus the test logs. The switch is one hard-edged top-to-bottom wipe (280 ms, View Transitions API): above the
  edge is the complete new theme, below it the complete old one, and no pixel is ever a blend of the two.
  Test result (11 steps Ã— 5 targets Ã— 2 directions = 110 checks): 0 failures, 0 blended pixel rows, lowest computed
  contrast 5.88:1, every target â‰¥ 5.88:1 in both complete themes. A whole-page crossfade was measured first and
  rejected: its pixels dropped to 1.28â€“1.81:1 about 30% of the way through.

The feed rows replay real testnet activity for demo agent 3524; amounts and ratings are always shown sealed.
