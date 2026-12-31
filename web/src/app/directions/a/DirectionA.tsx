'use client';
// Direction A — "Ledger": Stripe-clean, light first.
import { useRef } from 'react';

import { SEALED_AMOUNT, SUBHEAD } from '../_shared/content';
import { MotionToggle, SkipLink } from '../_shared/controls';
import { Ctas, Example, Footer, LiveBand, Nav, SealedStars, Stats, Steps, TwoScores } from '../_shared/Sections';
import { usePageMotion } from '../_shared/usePageMotion';
import s from './a.module.css';

const RECEIPTS = ['#1042', '#1043', '#1044'];

export function DirectionA({ fontClass }: { fontClass: string }) {
  const ref = useRef<HTMLDivElement>(null);
  usePageMotion(ref);
  return (
    <div ref={ref} className={`dir-root dir-a ${s.root} ${fontClass}`} data-zone="top">
      <SkipLink />
      <Nav s={s} />
      <main id="main">
        <section className={s.hero} data-zone="top" aria-labelledby="hero-title">
          <div className={s.heroGrid}>
            <div className={s.heroCopy}>
              <p className={s.statusPill}>
                <span className={s.statusDot} aria-hidden="true" />
                BNB Chain · Zama FHE · ERC-8004
              </p>
              <h1 id="hero-title" className={s.h1}>
                Reviews you can’t fake for free.
              </h1>
              <p className={s.sub}>{SUBHEAD}</p>
              <Ctas s={s} />
            </div>

            <div className={s.heroCard} role="group" aria-label="Kestrel Trend Agent (demo): incoming reviews, example rows">
              <div className={s.cardHead}>
                <div>
                  <p className={s.cardTitle}>Kestrel Trend Agent (demo)</p>
                  <p className={s.cardSub}>Incoming reviews</p>
                </div>
                <Example s={s}>example rows</Example>
              </div>
              <ul className={s.rows}>
                {RECEIPTS.map((r, i) => (
                  <li key={r} className={s.row} style={{ ['--d' as string]: `${i * -1.3}s` }}>
                    <div className={s.rowMain}>
                      <span className={s.receipt}>Receipt {r}</span>
                      <span className={s.paid}>Paid {SEALED_AMOUNT}</span>
                    </div>
                    <div className={s.rowMeta}>
                      <SealedStars s={s} />
                      <span className={s.weight}>
                        <span className={s.weightLabel}>weight</span>
                        <span className={s.weightTrack} aria-hidden="true">
                          <span className={s.weightFill} style={{ ['--d' as string]: `${i * -0.9}s` }} />
                        </span>
                        <span className="sr-only">sealed</span>
                      </span>
                    </div>
                  </li>
                ))}
                <li className={`${s.row} ${s.rowRejected}`} style={{ ['--d' as string]: '-3.9s' }}>
                  <span>
                    <span aria-hidden="true">✕ </span>0x91…c2 · no payment
                  </span>
                  <strong>Rejected</strong>
                </li>
              </ul>
              <div className={s.cardFoot}>
                <span>
                  Published band <strong className={s.tnum}><LiveBand /></strong> ★ <span className={s.liveTag}>live</span>
                </span>
                <span className={s.posted}>✓ Posted to ERC-8004</span>
              </div>
              <MotionToggle className={s.motionBtn} />
            </div>
          </div>
        </section>

        <Stats s={s} />
        <Steps s={s} title="Four steps from payment to proof." numeral={(i) => String(i + 1).padStart(2, '0')} />
        <TwoScores s={s} />
      </main>
      <Footer s={s} />
    </div>
  );
}
