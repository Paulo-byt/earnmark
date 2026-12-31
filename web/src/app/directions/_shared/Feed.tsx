'use client';
// Scrolling review feed (Directions C and D). Rows are illustrative and labelled "example".
// A row shows only what is public on-chain: a (shortened) wallet, that it paid (amount sealed) or didn't,
// and whether the review was accepted or the attempt reverted. Ratings and weights stay sealed.
import type { ReactNode } from 'react';

import { EXAMPLE_FEED, SEALED_AMOUNT } from './content';
import { Example, SealedStars } from './Sections';

type S = Record<string, string>;
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function Feed({ s, label, statusLabel }: { s: S; label: ReactNode; statusLabel?: (st: 'weighted' | 'rejected') => string }) {
  const rows = EXAMPLE_FEED;
  return (
    <div className={s.feed} role="group" aria-label="Review feed, example rows">
      <div className={s.feedHead}>
        <span className={s.feedLabel}>{label}</span>
        <Example s={s}>example rows</Example>
      </div>
      <div className={s.feedViewport}>
        <ul className={s.feedTrack}>
          {[...rows, ...rows].map((r, i) => (
            <li key={i} className={cx(s.feedRow, r.status === 'rejected' && s.feedRowBad)} aria-hidden={i >= rows.length || undefined}>
              <span className={s.feedWho}>{r.who}</span>
              <span className={s.feedPaid}>{r.paid ? `paid ${SEALED_AMOUNT}` : 'no payment'}</span>
              <span className={s.feedStars}>{r.paid ? <SealedStars s={s} /> : '—'}</span>
              <span className={cx(s.feedStatus, r.status === 'rejected' ? s.statusBad : s.statusGood)}>
                {statusLabel ? statusLabel(r.status) : r.status}
              </span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
