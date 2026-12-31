'use client';
// Ledger marquee between hairlines. The band item is read live from the chain.
import { Fragment, type ReactNode } from 'react';

import { LiveBand } from '../_shared/Sections';

type S = Record<string, string>;

const ITEMS: ReactNode[] = [
  'Receipt sealed',
  'Review weighted privately',
  'Sybil review rejected',
  <Fragment key="band">
    Band <LiveBand /> posted
  </Fragment>,
  'Capped per payer',
  'No payment, no review',
];

export function Marquee({ s }: { s: S }) {
  const group = (hidden: boolean) => (
    <ul className={s.marqueeGroup} aria-hidden={hidden || undefined}>
      {ITEMS.map((it, i) => (
        <li key={i} className={s.marqueeItem}>
          <span className={s.marqueeDiamond} aria-hidden="true">
            ◆
          </span>
          {it}
        </li>
      ))}
    </ul>
  );
  return (
    <div className={s.marquee} role="region" aria-label="What Earnmark does">
      <div className={s.marqueeTrack}>
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}
