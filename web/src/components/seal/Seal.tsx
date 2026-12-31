'use client';
// The Earnmark hallmark: the verified band in the centre, the ring text turning slowly around it.
// The band is always the real published value (or "Soon" before the first publish); it is never animated to
// show a value that isn't on chain.
import { useId } from 'react';

import s from './seal.module.css';

const RING_TEXT = 'EARNMARK · VERIFIED SPEND · SEALED WITH FHE · ERC-8004 · ';

export function Seal({
  band,
  words,
  compact = false,
  label,
  className,
  sealRef,
  ringRef,
  centerRef,
  glowRef,
  rippleRef,
}: {
  band: string | null;
  words: string;
  /** small seals (on cards) show the band only: the label wouldn't fit, and the card names it already */
  compact?: boolean;
  /** the small line under the band; compact seals show it only when one is given */
  label?: string;
  className?: string;
  sealRef?: React.Ref<HTMLDivElement>;
  ringRef?: React.Ref<SVGCircleElement>;
  centerRef?: React.Ref<HTMLDivElement>;
  glowRef?: React.Ref<HTMLSpanElement>;
  rippleRef?: React.Ref<HTMLSpanElement>;
}) {
  const id = useId().replace(/:/g, '');
  return (
    <div className={[s.seal, compact ? s.compact : '', className ?? ''].join(' ').trim()} ref={sealRef}>
      <span className={s.sealGlow} ref={glowRef} aria-hidden="true" />
      <svg className={s.sealRings} viewBox="0 0 260 260" aria-hidden="true">
        <circle className={s.sealDisc} cx="130" cy="130" r="127" />
        <circle cx="130" cy="130" r="126" fill="none" strokeWidth="1.5" />
        <circle cx="130" cy="130" r="86" fill="none" strokeWidth="1.2" strokeDasharray="3 5" />
        <circle ref={ringRef} className={s.sealRingBright} cx="130" cy="130" r="126" fill="none" strokeWidth="3.5" />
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
      {rippleRef ? <span className={s.sealRipple} ref={rippleRef} aria-hidden="true" /> : null}
      <div className={s.sealCenter} ref={centerRef}>
        <span className={`${s.sealBand} tnum`} aria-hidden="true">
          {band ?? 'Soon'}
        </span>
        {!compact || label ? (
          <span className={s.sealLabel} aria-hidden="true">
            {label ?? '★ Verified band'}
          </span>
        ) : null}
        <span className="sr-only">Earnmark verified band: {words}.</span>
      </div>
    </div>
  );
}
