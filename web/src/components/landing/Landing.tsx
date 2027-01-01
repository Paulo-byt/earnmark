'use client';
import { useEffect, useRef, type ReactNode } from 'react';

import type { Score } from '@/lib/score';

import { LazyConnect } from '../site/LazyConnect';
import { Footer, Nav } from '../site/Site';
import { ScoreProvider } from './data';
import { Hero } from './Hero';
import s from './landing.module.css';
import { LiveProof, Marquee } from './Sections';

/** Server-rendered sections, passed in from the page so the browser doesn't hydrate them. */
export type StaticSlots = { why: ReactNode; how: ReactNode; tryIt: ReactNode; privacy: ReactNode; limits: ReactNode; integrate: ReactNode; credits: ReactNode };

/**
 * Scroll layer. Effects follow the scroll and never take it over (LP-1).
 * - Colour zones: as each section crosses the middle of the screen it sets root[data-zone]; fixed backdrop layers
 *   cross-fade (opacity only, compositor-friendly) so the page's light and glow change between sections.
 *   Text colours never change with the zone, so contrast holds the whole way.
 * - Reveals: blocks below the fold rise in once, the first time only (LP-2); not on phones (LP-3) and not with
 *   reduced motion or when motion is paused. Content is visible by default.
 */
function usePageMotion(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const zoneIo = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) root.dataset.zone = (e.target as HTMLElement).dataset.zone;
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    root.querySelectorAll<HTMLElement>('main [data-zone]').forEach((z) => zoneIo.observe(z));

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phone = window.matchMedia('(max-width: 639px)').matches;
    const paused = document.documentElement.dataset.motion === 'paused';
    let revealIo: IntersectionObserver | null = null;
    if (!reduce && !phone && !paused) {
      const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]')).filter((el) => el.getBoundingClientRect().top > window.innerHeight);
      items.forEach((el) => el.classList.add('reveal-wait'));
      revealIo = new IntersectionObserver(
        (entries) => {
          for (const e of entries) {
            if (!e.isIntersecting) continue;
            e.target.classList.add('reveal-in');
            e.target.classList.remove('reveal-wait');
            revealIo?.unobserve(e.target);
          }
        },
        { rootMargin: '0px 0px -8% 0px', threshold: 0.08 },
      );
      items.forEach((el) => revealIo!.observe(el));
    }
    return () => {
      zoneIo.disconnect();
      revealIo?.disconnect();
    };
  }, [ref]);
}

export function Landing({ initialScore, slots }: { initialScore: Score; slots: StaticSlots }) {
  const ref = useRef<HTMLDivElement>(null);
  usePageMotion(ref);
  return (
    <ScoreProvider initial={initialScore}>
      <div ref={ref} className={s.root} data-zone="top">
        <div className={s.backdrop} aria-hidden="true">
          <span className={`${s.layer} ${s.layerTop}`} />
          <span className={`${s.layer} ${s.layerLive}`} />
          <span className={`${s.layer} ${s.layerEnd}`} />
        </div>
        <Nav wallet={<LazyConnect />} />
        <main id="main" tabIndex={-1}>
          <Hero />
          <Marquee />
          {slots.why}
          {slots.how}
          {slots.tryIt}
          <LiveProof />
          {slots.privacy}
          {slots.limits}
          {slots.integrate}
          {slots.credits}
        </main>
        <Footer />
      </div>
    </ScoreProvider>
  );
}
