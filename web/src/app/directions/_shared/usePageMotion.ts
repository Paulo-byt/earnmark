'use client';
import { useEffect, type RefObject } from 'react';

/**
 * Scroll layer for the previews. Effects follow the scroll; nothing takes control of it (LP-1).
 * - Colour zones: each section with data-zone sets root[data-zone] when it crosses the middle of the viewport.
 *   CSS transitions the page colours, so the palette changes between sections as you scroll.
 * - Reveals: [data-reveal] blocks fade/rise in once, the first time only (LP-2). Content is visible by default;
 *   reveals are armed only when motion is allowed and the screen is wider than a phone (LP-3, MO-11).
 */
export function usePageMotion(rootRef: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    // ?capture: full-page screenshots use a very tall viewport, so scroll effects are switched off there.
    if (new URLSearchParams(window.location.search).has('capture')) return;

    const zones = Array.from(root.querySelectorAll<HTMLElement>('[data-zone]'));
    const zoneIo = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) root.dataset.zone = (e.target as HTMLElement).dataset.zone;
      },
      { rootMargin: '-50% 0px -50% 0px' },
    );
    zones.forEach((z) => zoneIo.observe(z));

    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const phone = window.matchMedia('(max-width: 639px)').matches;
    let revealIo: IntersectionObserver | null = null;
    if (!reduce && !phone) {
      const items = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]')).filter((el) => {
        // Anything already on screen stays as it is: nothing important waits for an animation (LP-5).
        const r = el.getBoundingClientRect();
        return r.top > window.innerHeight;
      });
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
        { rootMargin: '0px 0px -10% 0px', threshold: 0.1 },
      );
      items.forEach((el) => revealIo!.observe(el));
    }
    return () => {
      zoneIo.disconnect();
      revealIo?.disconnect();
    };
  }, [rootRef]);
}
