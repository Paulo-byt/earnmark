'use client';
// Landing sections after the hero: why → how → live proof → sealed vs public → honest limits → integrators → credits.
import { useState } from 'react';

import { ADDR, DEMO_AGENT_ID, PARAMS, TAG1, TAG2 } from '@/generated/deployment';
import { addrUrl, txUrl } from '@/lib/chain';
import { SEALED_AMOUNT, STATS_SOURCE_URL } from '@/lib/copy';
import { bandText } from '@/lib/score';

import { APP_HREF } from '../site/Site';
import { BAKED_ITEMS, ScoreStatusLine, short, useProof, useScore, type FeedItem } from './data';
import s from './landing.module.css';

const ROMAN = ['I', 'II', 'III', 'IV'];
const FEE_PCT = PARAMS.feeBps / 100;
const CAP = Number(PARAMS.capPerPayer) / 1e6;
const MIN_PAY = Number(PARAMS.minPayment) / 1e6;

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

// ------------------------------------------------------------------------------------------------ why
const STATS = [
  { value: '59.2%', text: 'of reviewers on BNB Chain’s agent registry are Sybil accounts.' },
  { value: '100%', text: 'of feedback carries no proof that the reviewer ever paid.' },
  { value: '$0.0042', text: 'is all it takes to post one fake review.' },
];

export function Why() {
  return (
    <section id="why" className={s.band} data-zone="band" aria-labelledby="why-title">
      <div className={`page ${s.whyGrid}`}>
        <div data-reveal>
          <p className="eyebrow">Why it matters</p>
          <h2 id="why-title" className="h2">
            Fake reviews are almost free.
          </h2>
        </div>
        <ul className={s.statList}>
          {STATS.map((st, i) => (
            <li key={st.value} className={s.stat} data-reveal style={{ ['--i' as string]: i }}>
              <span className={`${s.statValue} tnum`}>{st.value}</span>
              <span className={s.statText}>{st.text}</span>
            </li>
          ))}
        </ul>
        <p className={s.statSource}>
          Source:{' '}
          <a href={STATS_SOURCE_URL} target="_blank" rel="noreferrer">
            arXiv 2606.26028<span className="sr-only"> (opens in a new tab)</span>
          </a>
          , measured on BNB Smart Chain.
        </p>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ how
const STEPS = [
  { title: 'Pay the agent', text: `Checkout in confidential cUSDC. A ${FEE_PCT}% fee makes reviewing yourself cost real money.` },
  { title: 'Review once per payment', text: 'One review per receipt, tied to your own payment to that exact agent.' },
  { title: 'Weight it privately', text: 'Your spend weights the review under Zama FHE, capped per payer. Nobody sees the amount.' },
  { title: 'Publish a fair band', text: 'Only a half-star band is decrypted and posted to the official ERC-8004 Reputation Registry.' },
];

export function How() {
  return (
    <section id="how" className={s.section} data-zone="mid" aria-labelledby="how-title">
      <div className="page">
        <div className={s.head} data-reveal>
          <p className="eyebrow">How it works</p>
          <h2 id="how-title" className="h2">
            From payment to hallmark
          </h2>
        </div>
        <div className={s.stepsLineWrap} aria-hidden="true">
          <span className={s.stepsLine} />
        </div>
        <ol className={s.steps}>
          {STEPS.map((st, i) => (
            <li key={st.title} className={s.step} data-reveal style={{ ['--i' as string]: i }}>
              <span className={s.stepNum} aria-hidden="true">
                {ROMAN[i]}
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

function ProofFeed() {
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
    what = 'Raw ERC-8004 post · no payment';
    who = it.who;
    href = txUrl(it.tx);
  } else {
    status = 'Published';
    tone = s.toneAccent;
    what = `Band ${bandText(it.band) ?? '—'} ★ posted to ERC-8004`;
    who = ADDR.scorePublisher;
    href = txUrl(it.tx);
  }
  return (
    <li className={s.proofRow}>
      <span className={`${s.proofStatus} ${tone}`}>{status}</span>
      <span className={`${s.proofWho} tnum`}>{short(who)}</span>
      <span className={`${s.proofWhat} tnum`}>{what}</span>
      <span className={`${s.proofWhen} tnum`}>{it.at ? utc(it.at) : 'after the evaluation'}</span>
      <a className={s.proofLink} href={href} target="_blank" rel="noreferrer">
        {linkText}
        <span className="sr-only"> on BscScan (opens in a new tab)</span> ↗
      </a>
    </li>
  );
}

// ------------------------------------------------------------------------------------------------ sealed vs public
export function Privacy() {
  return (
    <section id="private" className={s.band} data-zone="band" aria-labelledby="private-title">
      <div className="page">
        <div className={s.head} data-reveal>
          <p className="eyebrow">What stays private</p>
          <h2 id="private-title" className="h2">
            Sealed where it matters. Public where it counts.
          </h2>
        </div>
        <div className={s.privacyGrid}>
          <div className={s.privacyCol} data-reveal>
            <h3 className={s.privacyTitle}>Sealed with Zama FHE</h3>
            <ul className={s.privacyList}>
              <li>
                <span>How much each customer paid</span>
                <span className={`${s.sealChip} tnum`}>{SEALED_AMOUNT}</span>
              </li>
              <li>
                <span>Each review’s star rating</span>
                <span className={s.sealChip}>☆☆☆☆☆</span>
              </li>
              <li>
                <span>Each review’s weight</span>
                <span className={s.sealChip}>●●●●</span>
              </li>
              <li>
                <span>The running totals</span>
                <span className={s.sealChip}>●●●●</span>
              </li>
            </ul>
            <p className={s.privacyNote}>You can decrypt your own amount and rating in your browser. Nobody else can.</p>
          </div>
          <div className={s.privacyCol} data-reveal style={{ ['--i' as string]: 1 }}>
            <h3 className={s.privacyTitle}>Public on BNB Chain</h3>
            <ul className={s.privacyList}>
              <li>
                <span>That a payment happened (a receipt)</span>
                <span className={s.publicChip}>✓ visible</span>
              </li>
              <li>
                <span>That a review was submitted for that receipt</span>
                <span className={s.publicChip}>✓ visible</span>
              </li>
              <li>
                <span>The final half-star band, on ERC-8004</span>
                <span className={s.publicChip}>✓ visible</span>
              </li>
            </ul>
            <p className={s.privacyNote}>Anyone can check the band and the receipts on BscScan.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ honest limits
export function Limits() {
  const items = [
    { t: 'Testnet only', d: 'Earnmark runs on BSC testnet with test cUSDC. The contracts are not audited. No real money moves.' },
    {
      t: 'Wash trading is priced, not blocked',
      d: `An agent can pay itself from other wallets to review itself. The ${FEE_PCT}% fee makes every such review cost real money, and the ${CAP} cUSDC cap per payer limits how much one wallet can move the score. It isn’t impossible.`,
    },
    { t: 'The agent sees its own incoming amounts', d: 'Payments land in the agent’s confidential balance, so the agent can decrypt what it was paid. Nobody else can.' },
    {
      t: 'Small agents show no band yet',
      d: `A band is published only after ${PARAMS.minRealReviews} distinct customers have each paid at least ${MIN_PAY} cUSDC, so a handful of reviews can’t set a score.`,
    },
  ];
  return (
    <section id="limits" className={s.section} data-zone="mid" aria-labelledby="limits-title">
      <div className="page">
        <div className={s.head} data-reveal>
          <p className="eyebrow">Honest limits</p>
          <h2 id="limits-title" className="h2">
            What Earnmark doesn’t do.
          </h2>
        </div>
        <ul className={s.limits}>
          {items.map((it, i) => (
            <li key={it.t} className={s.limit} data-reveal style={{ ['--i' as string]: i }}>
              <h3 className={s.limitTitle}>{it.t}</h3>
              <p className={s.limitText}>{it.d}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ integrators
const SNIPPET = `// One read from the official ERC-8004 Reputation Registry (BSC testnet)
const [count, value, decimals] = await client.readContract({
  address: '${ADDR.reputationRegistry}',
  abi: reputationAbi,
  functionName: 'getSummary',
  args: [agentId, ['${ADDR.scorePublisher}'], '${TAG1}', '${TAG2}'],
});
// count is 1 once a band is published; value / 10 ** decimals is the band's lower edge in stars
const low = Number(value) / 10 ** decimals; // e.g. 3.5  →  band 3.5–4.0 ★`;

export function Integrate() {
  const [copied, setCopied] = useState(false);
  return (
    <section id="integrate" className={s.section} data-zone="end" aria-labelledby="integrate-title">
      <div className={`page ${s.integrateGrid}`}>
        <div data-reveal>
          <p className="eyebrow">For marketplaces and wallets</p>
          <h2 id="integrate-title" className="h2">
            Show a score that cost money to earn.
          </h2>
          <p className="lede">
            Agent marketplaces, wallets and explorers can show the Earnmark band next to any ERC-8004 agent. It is one value in the
            official Reputation Registry: no SDK, no API key, no new contract to trust.
          </p>
          <ul className={s.integrateList}>
            <li>Filter by our ScorePublisher as the client, with tags “{TAG1}” and “{TAG2}”.</li>
            <li>The publisher revokes its old entry on every publish, so there is exactly one current band.</li>
            <li>The band moves in half-star steps, so it never exposes a single customer’s rating.</li>
          </ul>
        </div>
        <details className={s.code} data-reveal open>
          <summary className={s.codeSummary}>The call</summary>
          {/* scrolls sideways on narrow screens, so it must be reachable by keyboard */}
          <pre className={s.pre} tabIndex={0} aria-label="Example code: read the Earnmark band from the ERC-8004 Reputation Registry">
            <code>{SNIPPET}</code>
          </pre>
          <button
            type="button"
            className="btn btn-quiet"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(SNIPPET);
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
        </details>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------------------------------------ credits
export function Credits() {
  const contracts = [
    ['ReviewCheckout', ADDR.checkout],
    ['ReviewBook', ADDR.reviewBook],
    ['ScorePublisher', ADDR.scorePublisher],
    ['FeeVault', ADDR.feeVault],
  ] as const;
  return (
    <section className={s.credits} data-zone="end" aria-labelledby="credits-title">
      <div className={`page ${s.creditsGrid}`}>
        <div>
          <h2 id="credits-title" className={s.creditsTitle}>
            Credits
          </h2>
          <p className={s.creditsText}>
            Built with Zama FHEVM and OpenZeppelin Confidential Contracts on BNB Chain, reading and writing the official ERC-8004 registries.
            Prior work that shaped it: MARC and Receipt8004.
          </p>
        </div>
        <div>
          <h3 className={s.creditsSub}>Contracts (source-verified on Sourcify)</h3>
          <ul className={s.contractList}>
            {contracts.map(([name, a]) => (
              <li key={name}>
                <span>{name}</span>
                <a className="tnum" href={addrUrl(a)} target="_blank" rel="noreferrer">
                  {short(a)}
                  <span className="sr-only"> on BscScan (opens in a new tab)</span> ↗
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
