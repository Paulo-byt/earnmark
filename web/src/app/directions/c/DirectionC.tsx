'use client';
// Direction C — "Signal": Linear-precise, dark first, mono data.
import { useRef } from 'react';

import { SUBHEAD } from '../_shared/content';
import { MotionToggle, SkipLink } from '../_shared/controls';
import { Feed } from '../_shared/Feed';
import { Ctas, Footer, LiveBand, Nav, Stats, Steps, TwoScores } from '../_shared/Sections';
import { usePageMotion } from '../_shared/usePageMotion';
import { BandMeter } from './BandMeter';
import s from './c.module.css';

export function DirectionC({ fontClass }: { fontClass: string }) {
  const ref = useRef<HTMLDivElement>(null);
  usePageMotion(ref);
  return (
    <div ref={ref} className={`dir-root dir-c ${s.root} ${fontClass}`} data-zone="top">
      <SkipLink />
      <Nav s={s} />
      <main id="main">
        <section className={s.hero} data-zone="top" aria-labelledby="hero-title">
          <div className={s.container}>
            <p className={s.monoLine}>
              <span className={s.monoDot} aria-hidden="true">
                ●
              </span>{' '}
              live on bsc testnet · zama fhe · erc-8004
            </p>
            <h1 id="hero-title" className={s.h1}>
              Agent reviews, weighted by real spend.
            </h1>
            <p className={s.sub}>{SUBHEAD}</p>
            <Ctas s={s} />

            <div className={s.bento}>
              <Feed s={s} label="review_feed" />
              <div className={s.bandPanel}>
                <div className={s.feedHead}>
                  <span className={s.feedLabel}>published_band</span>
                  <span className={s.livePill}>
                    <span className={s.liveDot} aria-hidden="true" />
                    live
                  </span>
                </div>
                <p className={s.bandBig}>
                  <LiveBand /> <span className={s.bandStar}>★</span>
                </p>
                <BandMeter s={s} />
                <p className={s.bandNote}>half-star cells · 0.5 → 5.0 · decrypted band only</p>
              </div>
            </div>
            <MotionToggle className={s.motionBtn} />
          </div>
        </section>

        <Stats s={s} />
        <Steps s={s} title="Payment in. Fair band out." numeral={(i) => `step_0${i + 1}`} />
        <TwoScores s={s} labels={{ raw: 'raw_erc8004_average', verified: 'earnmark_verified_band' }} />
      </main>
      <Footer s={s} />
    </div>
  );
}
