'use client';
// Direction B — "Hallmark": gold seal, dark first, editorial.
import { useRef } from 'react';

import { SUBHEAD } from '../_shared/content';
import { MotionToggle, SkipLink } from '../_shared/controls';
import { Ctas, Footer, Nav, Stats, Steps, TwoScores } from '../_shared/Sections';
import { usePageMotion } from '../_shared/usePageMotion';
import s from './b.module.css';
import { Marquee } from './Marquee';
import { Seal } from './Seal';

export const ROMAN = ['I', 'II', 'III', 'IV'];

export function DirectionB({ fontClass }: { fontClass: string }) {
  const ref = useRef<HTMLDivElement>(null);
  usePageMotion(ref);
  return (
    <div ref={ref} className={`dir-root dir-b ${s.root} ${fontClass}`} data-zone="top">
      <SkipLink />
      <Nav s={s} />
      <main id="main">
        <section className={s.hero} data-zone="top" aria-labelledby="hero-title">
          <div className={s.heroCentered}>
            <Seal s={s} />
            <h1 id="hero-title" className={s.h1}>
              Only paying customers leave a mark.
            </h1>
            <p className={s.sub}>{SUBHEAD}</p>
            <Ctas s={s} />
            <MotionToggle className={s.motionBtn} />
          </div>
        </section>
        <Marquee s={s} />
        <Stats s={s} />
        <Steps s={s} title="From payment to hallmark" numeral={(i) => ROMAN[i]} />
        <TwoScores s={s} />
      </main>
      <Footer s={s} />
    </div>
  );
}
