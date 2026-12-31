'use client';
// Shared section markup for the four previews. Each direction styles it with its own CSS module (`s`), so the
// copy and the live data are identical everywhere and only the design differs.
import type { ReactNode } from 'react';

import { DEMO_AGENT_ID } from '@/generated/deployment';

import {
  FOOTER_1,
  FOOTER_2,
  NAV,
  RAW_NOTE,
  RAW_TITLE,
  STATS,
  STATS_SOURCE,
  STEPS,
  TWO_SCORES_INTRO,
  TWO_SCORES_TITLE,
  VERIFIED_NOTE,
  VERIFIED_TITLE,
} from './content';
import { ConnectButton, ThemeToggle } from './controls';
import { useLiveScore } from './useLiveScore';

type S = Record<string, string>;
const cx = (...c: (string | false | undefined)[]) => c.filter(Boolean).join(' ');

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} width="26" height="26" viewBox="0 0 32 32" aria-hidden="true" fill="none">
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="9.5" stroke="currentColor" strokeWidth="1.2" strokeDasharray="1.6 1.9" />
      <path d="M12.2 10.5h7.6v2.4h-5v2h4.2v2.3h-4.2v2h5.2v2.4h-7.8z" fill="currentColor" />
    </svg>
  );
}

export function Nav({ s }: { s: S }) {
  return (
    <header className={s.nav}>
      <div className={s.navInner}>
        <a className={s.brand} href="#main" aria-label="Earnmark, back to top">
          <BrandMark className={s.brandMark} />
          <span>Earnmark</span>
        </a>
        <nav className={s.navLinks} aria-label="Main">
          {NAV.map((n) => (
            <a key={n.label} className={s.navLink} href={n.href}>
              {n.label}
            </a>
          ))}
        </nav>
        <div className={s.navActions}>
          <ThemeToggle className={s.iconBtn} />
          <ConnectButton className={s.connectBtn} />
        </div>
      </div>
    </header>
  );
}

export function Ctas({ s }: { s: S }) {
  return (
    <div className={s.ctas}>
      <a className={s.btnPrimary} href="#live">
        See a live agent score
      </a>
      <a className={s.btnSecondary} href="#how">
        How it works
      </a>
    </div>
  );
}

/** Example chip: anything illustrative says so on screen. */
export function Example({ s, children = 'example' }: { s: S; children?: ReactNode }) {
  return <span className={s.example}>{children}</span>;
}

/** The live verified band as text ("3.5–4.0"), with honest loading / error / empty states. */
export function LiveBand({ fallback = '—' }: { fallback?: string }) {
  const q = useLiveScore();
  if (q.isPending) return <span aria-busy="true">…</span>;
  if (q.isError) return <span title="Could not read BSC testnet">{fallback}</span>;
  return <>{q.data.bandText ?? fallback}</>;
}

export function Stats({ s, title = 'Fake reviews are almost free.' }: { s: S; title?: string }) {
  return (
    <section id="why" className={s.stats} data-zone="stats" aria-labelledby="why-title">
      <div className={s.statsInner}>
        <div className={s.statsHead} data-reveal>
          <p className={s.eyebrow}>Why it matters</p>
          <h2 id="why-title" className={s.h2}>
            {title}
          </h2>
        </div>
        <ul className={s.statsList}>
          {STATS.map((st, i) => (
            <li key={st.value} className={s.stat} data-reveal style={{ ['--i' as string]: i }}>
              <span className={s.statValue}>{st.value}</span>
              <span className={s.statText}>{st.text}</span>
            </li>
          ))}
        </ul>
        <p className={s.statsSource}>{STATS_SOURCE}</p>
      </div>
    </section>
  );
}

export function Steps({ s, title = 'How it works', numeral }: { s: S; title?: string; numeral: (i: number) => string }) {
  return (
    <section id="how" className={s.steps} data-zone="steps" aria-labelledby="how-title">
      <div className={s.container}>
        <div className={s.sectionHead} data-reveal>
          <p className={s.eyebrow}>How it works</p>
          <h2 id="how-title" className={s.h2}>
            {title}
          </h2>
        </div>
        <div className={s.stepsLineWrap} aria-hidden="true">
          <span className={s.stepsLine} />
        </div>
        <ol className={s.stepsGrid}>
          {STEPS.map((st, i) => (
            <li key={st.title} className={s.step} data-reveal style={{ ['--i' as string]: i }}>
              <span className={s.stepNum} aria-hidden="true">
                {numeral(i)}
              </span>
              <h3 className={s.stepTitle}>{st.title}</h3>
              <p className={s.stepText}>{st.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

export function TwoScores({
  s,
  labels = { raw: RAW_TITLE, verified: VERIFIED_TITLE },
  verifiedExtra,
}: {
  s: S;
  labels?: { raw: string; verified: string };
  verifiedExtra?: ReactNode;
}) {
  const q = useLiveScore();
  const loading = q.isPending;
  const d = q.data;
  return (
    <section id="live" className={s.scores} data-zone="live" aria-labelledby="live-title">
      <div className={s.container}>
        <div className={s.sectionHead} data-reveal>
          <p className={s.eyebrow}>Live score</p>
          <h2 id="live-title" className={s.h2}>
            {TWO_SCORES_TITLE}
          </h2>
          <p className={s.sectionIntro}>{TWO_SCORES_INTRO}</p>
        </div>
        {q.isError ? (
          <div className={s.scoreError} role="status" aria-live="polite">
            <p>Couldn’t reach BSC testnet to read the live scores. Your connection or the public RPC may be busy.</p>
            <button type="button" className={s.btnSecondary} onClick={() => q.refetch()}>
              Try again
            </button>
          </div>
        ) : (
          <div className={s.scoresGrid} aria-busy={loading}>
            <article className={s.scoreCard} data-reveal>
              <h3 className={s.scoreLabel}>{labels.raw}</h3>
              <p className={s.scoreValue}>
                {loading ? <span className={s.skeleton}>0.00</span> : d?.rawAvg != null ? d.rawAvg.toFixed(2) : '—'}
                <span className={s.scoreUnit}> / 5</span>
              </p>
              <p className={s.scoreNote}>
                {loading ? <span className={s.skeleton}>00 entries.</span> : <>{d?.rawCount ?? 0} entries.</>} {RAW_NOTE}
              </p>
            </article>
            <article className={cx(s.scoreCard, s.scoreCardVerified)} data-reveal style={{ ['--i' as string]: 1 }}>
              <span className={s.scanLine} aria-hidden="true" />
              <h3 className={s.scoreLabel}>
                {labels.verified}
                <span className={s.livePill}>
                  <span className={s.liveDot} aria-hidden="true" />
                  Live
                </span>
              </h3>
              <p className={s.scoreValue}>
                {loading ? <span className={s.skeleton}>0.0–0.0</span> : (d?.bandText ?? 'Not published yet')}
                {d?.bandText ? <span className={s.scoreUnit}> ★</span> : null}
              </p>
              <p className={s.scoreNote}>{VERIFIED_NOTE}</p>
              {verifiedExtra}
            </article>
          </div>
        )}
        <p className={s.scoresMore}>
          <a href={`/agent/${DEMO_AGENT_ID}`}>Open the agent page and try it with test money →</a>
        </p>
      </div>
    </section>
  );
}

export function Footer({ s, extra }: { s: S; extra?: ReactNode }) {
  return (
    <footer className={s.footer}>
      <div className={s.footerInner}>
        <p className={s.footerLine}>
          <BrandMark className={s.brandMark} /> {FOOTER_1}
        </p>
        <p className={s.footerLine2}>{FOOTER_2}</p>
        {extra}
      </div>
    </footer>
  );
}

/** Sealed rating: each review's stars are an encrypted euint8, so no value is ever shown. */
export function SealedStars({ s }: { s: S }) {
  return (
    <span className={s.sealedStars}>
      <span className="sr-only">Rating </span>
      <span aria-hidden="true">☆☆☆☆☆</span> sealed
    </span>
  );
}
