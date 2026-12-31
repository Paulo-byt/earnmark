'use client';
// Landing sections that need the browser: the marquee (live band), live proof (chain reads) and the copy button.
// The static sections are server components in StaticSections.tsx.
import { useState } from 'react';

import { ADDR, DEMO_AGENT_ID } from '@/generated/deployment';
import { addrUrl, txUrl } from '@/lib/chain';
import { SEALED_AMOUNT } from '@/lib/copy';
import { bandText, bandWords } from '@/lib/score';

import { Seal } from '../seal/Seal';
import { APP_HREF } from '../site/Site';
import { BAKED_ITEMS, ScoreStatusLine, short, useProof, useScore, type FeedItem } from './data';
import s from './landing.module.css';

const utc = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }).format(new Date(iso)) + ' UTC';

// ------------------------------------------------------------------------------------------------ marquee
export function Marquee() {
  const { score } = useScore();
  const band = bandText(score.band);
  const items = [
    'Receipt sealed',
    'Review weighted privately',
    'Sybil review rejected',
    band ? `Band ${band} posted` : 'Band posted to ERC-8004',
    'Capped per payer',
    'No payment, no review',
  ];
  const group = (hidden: boolean) => (
    <ul className={s.marqueeGroup} aria-hidden={hidden || undefined}>
      {items.map((it) => (
        <li key={it} className={`${s.marqueeItem} tnum`}>
          <span className={s.marqueeDiamond} aria-hidden="true">
            ◆
          </span>
          {it}
        </li>
      ))}
    </ul>
  );
  return (
    <div className={s.marquee} role="region" aria-label="What Earnmark does">
      <div className={s.marqueeTrack}>
        {group(false)}
        {group(true)}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------------------------------ live proof
export function LiveProof() {
  const { score } = useScore();
  const band = bandText(score.band);
  return (
    <section id="live" className={s.section} data-zone="live" aria-labelledby="live-title">
      <div className="page">
        <div className={s.head} data-reveal>
          <p className="eyebrow">Live score</p>
          <h2 id="live-title" className="h2">
            Same agent. Two scores.
          </h2>
          <p className="lede">Kestrel Trend Agent (demo), live on BSC testnet.</p>
        </div>

        <div className={s.scores}>
          <article className={s.scoreCard} data-reveal>
            <h3 className={s.scoreLabel}>Raw ERC-8004 average</h3>
            <p className={`${s.scoreValue} tnum`}>
              {score.rawAvg != null ? score.rawAvg.toFixed(2) : '—'}
              <span className={s.scoreUnit}> / 5</span>
            </p>
            <p className={s.scoreNote}>
              <span className="tnum">{score.rawCount}</span> entries. Anyone can post. No payment needed.
            </p>
          </article>
          <article className={`${s.scoreCard} ${s.scoreCardVerified}`} data-reveal style={{ ['--i' as string]: 1 }}>
            <h3 className={s.scoreLabel}>
              Earnmark verified band
              <span className="chip chip-live">
                <span className="live-dot" aria-hidden="true" />
                Live
              </span>
            </h3>
            <p className={`${s.scoreValue} tnum`}>
              {band ?? 'Not published yet'}
              {band ? <span className={s.scoreUnit}> ★</span> : null}
            </p>
            <p className={s.scoreNote}>
              Paying customers only. Weighted by sealed spend, capped per payer.
            </p>
            {/* the hallmark, stamped on the card (decorative: the band is read out above) */}
            <div className={s.cardSeal} aria-hidden="true">
              <Seal compact band={band} words={bandWords(score.band)} />
            </div>
          </article>
        </div>
        <p className={s.scoreStatus}>
          <ScoreStatusLine />
        </p>

        <ProofCounters />
        <ProofFeed />

        <p className={s.more}>
          <a className="btn btn-secondary" href={APP_HREF}>
            Try it with test money →
          </a>
        </p>
      </div>
    </section>
  );
}

function ProofCounters() {
  const q = useProof();
  const n = (v: number | undefined) => (q.data ? <span className="tnum">{v}</span> : <span className={s.skel} aria-hidden="true">00</span>);
  return (
    <dl className={s.counters} aria-busy={q.isPending}>
      <div>
        <dt>Wallets that posted raw ERC-8004 feedback</dt>
        <dd>{n(q.data?.clients)}</dd>
      </div>
      <div>
        <dt>…of them, wallets that never paid the agent</dt>
        <dd>{n(q.data?.unpaidClients)}</dd>
      </div>
      <div>
        <dt>Paying customers (distinct payers)</dt>
        <dd>{n(q.data?.payers)}</dd>
      </div>
      <div>
        <dt>Reviews counted by Earnmark</dt>
        <dd>{n(q.data?.reviewCount)}</dd>
      </div>
      {q.isError ? (
        <p className={s.inlineError} role="status">
          Couldn’t read these counts from BSC testnet just now.{' '}
          <button type="button" className="btn btn-quiet" onClick={() => q.refetch()}>
            Retry
          </button>
        </p>
      ) : null}
    </dl>
  );
}

const FIRST = 8;

/** Every on-chain event for the demo agent (also shown on the demo agent's app page). */
export function ProofFeed() {
  const q = useProof();
  const [all, setAll] = useState(false);
  const items: FeedItem[] = [...(q.data?.fresh ?? []), ...[...BAKED_ITEMS].reverse()].map((it) =>
    it.kind === 'review' && !it.reviewed && q.data?.nowReviewed.has(it.receiptId) ? { ...it, reviewed: true } : it,
  );
  const shown = all ? items : items.slice(0, FIRST);
  return (
    <div id="proof" className={s.proof}>
      <div className={s.proofHead}>
        <h3 className={s.proofTitle}>Every event, on-chain</h3>
        <p className={s.proofNote}>
          Real BSC testnet activity for agent {DEMO_AGENT_ID.toString()}, newest first. Amounts and ratings stay sealed.
        </p>
      </div>
      <ol className={s.proofList}>
        {shown.map((it) => (
          <ProofRow key={it.key} it={it} />
        ))}
      </ol>
      {items.length > FIRST ? (
        <button type="button" className="btn btn-secondary" aria-expanded={all} onClick={() => setAll((a) => !a)}>
          {all ? 'Show fewer' : `Show all ${items.length} events`}
        </button>
      ) : null}
    </div>
  );
}

function ProofRow({ it }: { it: FeedItem }) {
  let status: string;
  let tone: string;
  let what: React.ReactNode;
  let who: string;
  let href: string;
  let linkText = 'View tx';
  if (it.kind === 'review') {
    status = it.reviewed ? 'Counted' : 'Receipt';
    tone = s.toneGood;
    what = (
      <>
        Paid {SEALED_AMOUNT} · receipt #{it.receiptId}
        {it.reviewed ? ' · review sealed' : ' · not reviewed yet'}
      </>
    );
    who = it.who;
    if (it.tx) href = txUrl(it.tx);
    else {
      href = addrUrl(it.who);
      linkText = 'View payer';
    }
  } else if (it.kind === 'unpaid') {
    status = 'Not counted';
    tone = s.toneBad;
    what = (
      <>
        Raw <span style={{ whiteSpace: 'nowrap' }}>ERC-8004</span> post · no payment
      </>
    );
    who = it.who;
    href = txUrl(it.tx);
  } else {
    status = 'Published';
    tone = s.toneAccent;
    what = (
      <>
        Band {bandText(it.band) ?? '—'} ★ posted to <span style={{ whiteSpace: 'nowrap' }}>ERC-8004</span>
      </>
    );
    who = ADDR.scorePublisher;
    href = txUrl(it.tx);
  }
  return (
    <li className={s.proofRow}>
      <span className={`${s.proofStatus} ${tone}`}>
        {/* the brand's marks: a hallmark for a published band, a ticket for a paid receipt */}
        {it.kind === 'publish' ? (
          <svg className={s.proofMark} viewBox="0 0 16 16" aria-hidden="true">
            <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <circle cx="8" cy="8" r="4.2" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="1.4 1.6" />
          </svg>
        ) : it.kind === 'review' ? (
          <svg className={s.proofMark} viewBox="0 0 16 16" aria-hidden="true">
            <path d="M2 4.5h12v2a1.5 1.5 0 0 0 0 3v2H2v-2a1.5 1.5 0 0 0 0-3z" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
          </svg>
        ) : null}
        {status}
      </span>
      <span className={`${s.proofWho} tnum`}>{short(who)}</span>
      <span className={`${s.proofWhat} tnum`}>{what}</span>
      <span className={`${s.proofWhen} tnum`}>{it.at ? utc(it.at) : 'time not recorded'}</span>
      <a className={s.proofLink} href={href} target="_blank" rel="noreferrer">
        {linkText}
        <span className="sr-only"> on BscScan (opens in a new tab)</span> ↗
      </a>
    </li>
  );
}

// ------------------------------------------------------------------------------------------------ copy button
/** The only interactive part of the integrators' section (which is otherwise server-rendered). */
export function CopyCode({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <>
      <button
        type="button"
        className="btn btn-quiet"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch {}
        }}
      >
        {copied ? 'Copied' : 'Copy code'}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {copied ? 'Code copied' : ''}
      </span>
    </>
  );
}