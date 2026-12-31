'use client';
// The hallmark seal (Directions B and D). The centre band is read live from the chain.
import { useId } from 'react';

import { LiveBand } from '../_shared/Sections';

type S = Record<string, string>;
const RING_TEXT = 'EARNMARK · VERIFIED SPEND · SEALED WITH FHE · ERC-8004 · ';

export function Seal({ s, className }: { s: S; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <div className={`${s.seal} ${className ?? ''}`}>
      <span className={s.sealGlow} aria-hidden="true" />
      <svg className={s.sealRings} viewBox="0 0 260 260" aria-hidden="true">
        <circle cx="130" cy="130" r="126" fill="none" strokeWidth="1.5" />
        <circle cx="130" cy="130" r="86" fill="none" strokeWidth="1.2" strokeDasharray="3 5" />
      </svg>
      <svg className={s.sealRotor} viewBox="0 0 260 260" aria-hidden="true">
        <defs>
          <path id={`ring-${id}`} d="M130,130 m-106,0 a106,106 0 1,1 212,0 a106,106 0 1,1 -212,0" />
        </defs>
        <text className={s.sealText}>
          <textPath href={`#ring-${id}`} textLength="664" lengthAdjust="spacing">
            {RING_TEXT}
          </textPath>
        </text>
      </svg>
      <div className={s.sealCenter}>
        <span className={s.sealBand}>
          <LiveBand />
        </span>
        <span className={s.sealLabel}>
          <span aria-hidden="true">★ </span>Verified band<span className="sr-only"> (live, in stars)</span>
        </span>
      </div>
    </div>
  );
}
