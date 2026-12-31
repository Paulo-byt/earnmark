'use client';
// Direction D — "Hallmark + Signal": Direction B, with a two-column hero (seal + copy left, C's review feed right
// in B's palette).
import { useRef } from 'react';

import b from '../b/b.module.css';
import { ROMAN } from '../b/DirectionB';
import { Marquee } from '../b/Marquee';
import { Seal } from '../b/Seal';
import { SUBHEAD } from '../_shared/content';
import { MotionToggle, SkipLink } from '../_shared/controls';
import { Feed } from '../_shared/Feed';
import { Ctas, Footer, Nav, Stats, Steps, TwoScores } from '../_shared/Sections';
import { usePageMotion } from '../_shared/usePageMotion';
import d from './d.module.css';

// B's classes, with D's added on top where both define a key.
const s: Record<string, string> = { ...b };
for (const [k, v] of Object.entries(d)) s[k] = s[k] ? `${s[k]} ${v}` : v;

export function DirectionD({ fontClass }: { fontClass: string }) {
  const ref = useRef<HTMLDivElement>(null);
  usePageMotion(ref);
  return (
    <div ref={ref} className={`dir-root dir-b dir-d ${s.root} ${fontClass}`} data-zone="top">
      <SkipLink />
      <Nav s={s} />
      <main id="main">
        <section className={s.hero} data-zone="top" aria-labelledby="hero-title">
          <div className={s.heroSplit}>
            <div className={s.heroLeft}>
              <Seal s={s} />
              <h1 id="hero-title" className={s.h1}>
                Only paying customers leave a mark.
              </h1>
              <p className={s.sub}>{SUBHEAD}</p>
              <Ctas s={s} />
            </div>
            <div className={s.heroRight}>
              <Feed s={s} label="Review feed" />
              <MotionToggle className={s.motionBtn} />
            </div>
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
