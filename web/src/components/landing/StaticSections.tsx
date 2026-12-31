// Landing sections with no live data: rendered on the server only, so the browser doesn't hydrate them (less main-
// thread work on phones). Live sections (marquee band, live proof) and the copy button stay client components.
import { ADDR, PARAMS, TAG1, TAG2 } from '@/generated/deployment';
import { addrUrl } from '@/lib/chain';
import { SEALED_AMOUNT, STATS_SOURCE_URL } from '@/lib/copy';

import s from './landing.module.css';
import { CopyCode } from './Sections';

const ROMAN = ['I', 'II', 'III', 'IV'];
const FEE_PCT = PARAMS.feeBps / 100;
const CAP = Number(PARAMS.capPerPayer) / 1e6;
const MIN_PAY = Number(PARAMS.minPayment) / 1e6;
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

// ------------------------------------------------------------------------------------------------ why
const STATS = [
  { value: '59.2%', text: 'of reviewers on BNB Chain’s agent registry are Sybil accounts.' },
  { value: '100%', text: 'of feedback carries no proof that the reviewer ever paid.' },
  // the paper's median cost to fabricate or destroy a reputation on BSC (introduction), not the cost of one review
  { value: '$0.0042', text: 'the median cost to fake or wreck an agent’s reputation on BNB Chain.' },
];

export function Why() {
  return (
    <section id="why" className={s.band} data-zone="band" aria-labelledby="why-title">
      <div className={`page ${s.whyGrid}`}>
        <div data-reveal>
          <p className="eyebrow">Why it matters</p>
          <h2 id="why-title" className="h2">
            Faking an agent’s reputation costs less than a cent.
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
          , measured on BNB Smart Chain: 100% from §7.4, $0.0042 from the introduction.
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
          {/* lines wrap, so nothing scrolls sideways and the block needs no tab stop of its own */}
          <pre className={s.pre}>
            <code>{SNIPPET}</code>
          </pre>
          <CopyCode text={SNIPPET} />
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
