'use client';
// Hero: copy on one side; on the other, ONE composition of the hallmark seal and the review feed.
// Signature moment: every ~4.5 s one real testnet event lands at the top of the feed.
//   WEIGHTED (a paying customer's review): a gold spark travels from the row into the seal, the seal stamps and
//   its ring brightens. REJECTED (a raw ERC-8004 post with no payment): the row shakes and fades, never reaching it.
// Off under reduced motion and when "Pause motion" is on; also idle while the hero is off-screen or the tab hidden.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { SEALED_AMOUNT } from '@/lib/copy';
import { useMotionAllowed } from '@/lib/motion';
import { bandText, bandWords } from '@/lib/score';

import { Seal } from '../seal/Seal';
import { MotionToggle } from '../site/Site';
import { BAKED_ITEMS, ScoreStatusLine, short, useScore, type FeedItem } from './data';
import s from './landing.module.css';

const SUB =
  'Only customers who actually paid an AI agent can review it. Each review counts by what they spent, every amount stays private, and only a fair star range is made public.';
const SLOTS = 4;
const CYCLE_MS = 4600;
const ROW_H = 58;

type StageItem = Extract<FeedItem, { kind: 'review' } | { kind: 'unpaid' }>;
// idle/enter: visible; leave: fading out in place; hidden: the one spare row kept just below the last slot, so
// when a REJECTED row leaves, the spare slides up into the gap and the feed always shows SLOTS real rows.
type Live = { item: StageItem; uid: number; phase: 'idle' | 'enter' | 'leave' | 'hidden' };

/** Real events, interleaved two reviews to one unpaid post so the replay shows both outcomes. */
function buildSequence(): StageItem[] {
  const reviews = BAKED_ITEMS.filter((i): i is Extract<FeedItem, { kind: 'review' }> => i.kind === 'review' && i.reviewed).reverse();
  const unpaid = BAKED_ITEMS.filter((i): i is Extract<FeedItem, { kind: 'unpaid' }> => i.kind === 'unpaid').reverse();
  const out: StageItem[] = [];
  let r = 0;
  let u = 0;
  while (r < reviews.length || u < unpaid.length) {
    if (r < reviews.length) out.push(reviews[r++]);
    if (r < reviews.length) out.push(reviews[r++]);
    if (u < unpaid.length) out.push(unpaid[u++]);
  }
  return out;
}

export function Hero() {
  return (
    <section className={s.hero} data-zone="top" aria-labelledby="hero-title">
      <div className={s.heroGrid}>
        <div className={s.heroCopy}>
          <p className={s.heroKicker}>
            <span className="live-dot" aria-hidden="true" />
            <span className={s.kickerParts}>
              <span>Live on BSC testnet</span> · <span>Zama FHE</span>
              <span className={s.kickerLong}> · ERC-8004</span>
            </span>
          </p>
          <h1 id="hero-title" className={s.h1}>
            Only paying customers leave a mark.
          </h1>
          <p className={s.sub}>{SUB}</p>
          <div className={s.ctas}>
            <a className="btn btn-primary" href="#live">
              See a live agent score
            </a>
            <a className="btn btn-secondary" href="#how">
              How it works
            </a>
          </div>
          <p className={s.heroNote}>Testnet demo · test money only</p>
        </div>
        <HeroVisual />
      </div>
    </section>
  );
}

function HeroVisual() {
  const { score } = useScore();
  const allowed = useMotionAllowed();
  const seq = useMemo(buildSequence, []);
  const uid = useRef(0);
  const [rows, setRows] = useState<Live[]>(() =>
    seq.slice(0, SLOTS + 1).map((item, i) => ({ item, uid: uid.current++, phase: i < SLOTS ? 'idle' : 'hidden' })),
  );
  const cursor = useRef(SLOTS + 1);
  const visualRef = useRef<HTMLDivElement>(null);
  const sealRef = useRef<HTMLDivElement>(null);
  const sparkRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLSpanElement>(null);
  const rippleRef = useRef<HTMLSpanElement>(null);
  const trailRef = useRef<HTMLSpanElement>(null);
  const rowRefs = useRef(new Map<number, HTMLDivElement>());
  const [onScreen, setOnScreen] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);

  useEffect(() => {
    const el = visualRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    const onVis = () => setTabVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVis);
    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const stamp = useCallback(() => {
    const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
    // the press: the centre sinks, the bright ring flashes, the glow swells, and one impression ring is pushed out
    centerRef.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.9)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 560, easing: ease });
    ringRef.current?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 1200, easing: ease });
    glowRef.current?.animate([{ opacity: 0.55 }, { opacity: 1, offset: 0.25 }, { opacity: 0.55 }], { duration: 1300, easing: ease });
    rippleRef.current?.animate([{ transform: 'scale(1)', opacity: 0.85 }, { transform: 'scale(1.16)', opacity: 0 }], { duration: 900, easing: ease });
  }, []);

  const sendSpark = useCallback(
    (rowEl: HTMLElement) => {
      const box = visualRef.current?.getBoundingClientRect();
      const seal = sealRef.current?.getBoundingClientRect();
      const spark = sparkRef.current;
      if (!box || !seal || !spark) return;
      const r = rowEl.getBoundingClientRect();
      const x0 = r.left + r.width * 0.86 - box.left; // from the row's status, on the right
      const y0 = r.top + r.height / 2 - box.top;
      const x1 = seal.left + seal.width / 2 - box.left;
      const y1 = seal.top + seal.height / 2 - box.top;
      const cx = (x0 + x1) / 2 + seal.width * 0.34; // gentle arc out to the side
      const cy = Math.min(y0, y1) + (Math.abs(y0 - y1) * 0.45);
      const frames: Keyframe[] = [];
      const N = 12;
      for (let i = 0; i <= N; i++) {
        const t = i / N;
        const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1;
        const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t ** 2 * y1;
        const scale = i === N ? 0.4 : 1 - t * 0.35;
        frames.push({ transform: `translate3d(${x}px, ${y}px, 0) scale(${scale})`, opacity: i === 0 ? 0 : i === N ? 0 : 1, offset: t });
      }
      const timing = { duration: 820, easing: 'cubic-bezier(0.65, 0, 0.35, 1)', fill: 'none' as const };
      const anim = spark.animate(frames, timing);
      // a smaller, dimmer second spark a beat behind draws the path as a short trail
      trailRef.current?.animate(frames, { ...timing, delay: 70 });
      anim.onfinish = stamp;
    },
    [stamp],
  );

  // The cycle.
  useEffect(() => {
    if (!allowed || !onScreen || !tabVisible || seq.length === 0) return;
    const timers: number[] = [];
    const tick = () => {
      const item = seq[cursor.current++ % seq.length];
      const id = uid.current++;
      setRows((prev) => {
        const keep = prev.filter((p) => p.phase !== 'leave');
        // new row on top; the row pushed past the last slot becomes the hidden spare; older rows drop off
        return [{ item, uid: id, phase: 'enter' as const }, ...keep]
          .slice(0, SLOTS + 1)
          .map((p, i) => (i === 0 ? p : { ...p, phase: i < SLOTS ? ('idle' as const) : ('hidden' as const) }));
      });
      timers.push(
        window.setTimeout(() => {
          const el = rowRefs.current.get(id);
          if (!el) return;
          if (item.kind === 'review') {
            sendSpark(el);
          } else {
            const shake = el.animate(
              [{ transform: 'translateX(0)' }, { transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'translateX(-3px)' }, { transform: 'translateX(2px)' }, { transform: 'translateX(0)' }],
              { duration: 420, easing: 'ease-in-out' },
            );
            shake.onfinish = () => {
              setRows((prev) => prev.map((p) => (p.uid === id ? { ...p, phase: 'leave' } : p)));
              // once it has faded, drop it: rows below move up and the hidden spare comes back into view
              timers.push(
                window.setTimeout(
                  () => setRows((prev) => prev.filter((p) => p.uid !== id).map((p, i) => (p.phase === 'hidden' && i < SLOTS ? { ...p, phase: 'idle' } : p))),
                  460,
                ),
              );
            };
          }
        }, 620),
      );
    };
    // first event after 1.4 s, then one every CYCLE_MS, evenly spaced
    let iv = 0;
    const first = window.setTimeout(() => {
      tick();
      iv = window.setInterval(tick, CYCLE_MS);
    }, 1400);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(iv);
      timers.forEach((t) => window.clearTimeout(t));
      // Motion stopped (paused, reduced motion, off-screen, tab hidden): settle the feed at once so a row that was
      // mid-exit doesn't leave a gap while it's paused. Leaving rows go; the spare fills in; nothing is mid-entry.
      setRows((prev) =>
        prev
          .filter((p) => p.phase !== 'leave')
          .slice(0, SLOTS + 1)
          .map((p, i) => ({ ...p, phase: i < SLOTS ? ('idle' as const) : ('hidden' as const) })),
      );
    };
  }, [allowed, onScreen, tabVisible, seq, sendSpark]);

  const band = bandText(score.band);
  return (
    <div className={s.visual} ref={visualRef}>
      <Seal
        band={band}
        words={bandWords(score.band)}
        className={s.sealEnter}
        sealRef={sealRef}
        ringRef={ringRef}
        centerRef={centerRef}
        glowRef={glowRef}
        rippleRef={rippleRef}
      />

      <div className={s.feed} role="group" aria-label="Replay of real testnet activity for the demo agent">
        <div className={s.feedHead}>
          <span className={s.feedLabel}>Real testnet activity</span>
          <a className={s.feedLink} href="#proof">
            replay · see tx links ↓
          </a>
        </div>
        <ol className={s.feedList} style={{ height: SLOTS * ROW_H }}>
          {rows.map((r, i) => {
            // Rows keep their place while leaving; the others close the gap once it's gone (CSS transition).
            const y = i * ROW_H;
            const weighted = r.item.kind === 'review';
            return (
              <li
                key={r.uid}
                className={s.feedSlot}
                style={{ transform: `translate3d(0, ${y}px, 0)` }}
                data-phase={r.phase}
                aria-hidden={r.phase === 'hidden' || r.phase === 'leave' || undefined}
              >
                <div
                  className={`${s.feedRow} ${weighted ? '' : s.feedRowBad}`}
                  ref={(el) => {
                    if (el) rowRefs.current.set(r.uid, el);
                    else rowRefs.current.delete(r.uid);
                  }}
                >
                  <span className={`${s.feedWho} tnum`}>{short(r.item.who)}</span>
                  <span className={`${s.feedStatus} ${weighted ? s.statusGood : s.statusBad}`}>{weighted ? 'Weighted' : 'Rejected'}</span>
                  <span className={`${s.feedWhat} tnum`}>
                    {weighted ? `paid ${SEALED_AMOUNT} · receipt #${(r.item as { receiptId: number }).receiptId}` : 'no payment · raw post only'}
                  </span>
                  <span className={s.feedStars}>
                    {weighted ? (
                      <>
                        <span className="sr-only">rating </span>
                        <span aria-hidden="true">☆☆☆☆☆</span> sealed
                      </>
                    ) : (
                      'not counted'
                    )}
                  </span>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <div className={s.visualFoot}>
        <ScoreStatusLine className={s.sealStatus} />
        <MotionToggle />
      </div>
      <span className={`${s.spark} ${s.sparkTrail}`} ref={trailRef} aria-hidden="true" />
      <span className={s.spark} ref={sparkRef} aria-hidden="true" />
    </div>
  );
}
