'use client';
// (a) Raw ERC-8004 score: the registry's own getSummary over ALL clients (getClients), no tag filter.
// (b) Earnmark verified band: getSummary over our ScorePublisher only, with our tags. The publisher revokes
//     its previous entry on each publish, so this is exactly the latest band's lower edge.
import { useQuery } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { ADDR, PARAMS, TAG1, TAG2 } from '@/generated/deployment';
import { bandRange, explainError, publicClient, reputationAbi, reviewBookAbi, scorePublisherAbi } from '@/lib/chain';
import { useMotionAllowed } from '@/lib/motion';

import s from './app.module.css';
import { Seal } from './seal/Seal';

const toNumber = (value: bigint, decimals: number) => Number(value) / 10 ** decimals;

export function Scores({ agentId, version, onRefresh }: { agentId: bigint; version: number; onRefresh: () => void }) {
  const q = useQuery({
    queryKey: ['scores', agentId.toString(), version],
    queryFn: async () => {
      const clients = await publicClient.readContract({ address: ADDR.reputationRegistry, abi: reputationAbi, functionName: 'getClients', args: [agentId] });
      const raw =
        clients.length === 0
          ? null
          : await publicClient.readContract({ address: ADDR.reputationRegistry, abi: reputationAbi, functionName: 'getSummary', args: [agentId, clients, '', ''] });
      const [verified, publishedBand, reviewCount] = await Promise.all([
        publicClient.readContract({ address: ADDR.reputationRegistry, abi: reputationAbi, functionName: 'getSummary', args: [agentId, [ADDR.scorePublisher], TAG1, TAG2] }),
        publicClient.readContract({ address: ADDR.scorePublisher, abi: scorePublisherAbi, functionName: 'publishedBand', args: [agentId] }),
        publicClient.readContract({ address: ADDR.reviewBook, abi: reviewBookAbi, functionName: 'reviewCount', args: [agentId] }),
      ]);
      return { clients: clients.length, raw, verified, publishedBand: Number(publishedBand), reviewCount: reviewCount as bigint };
    },
  });

  const d = q.data;
  const rawAvg = d?.raw && d.raw[0] > 0n ? toNumber(d.raw[1], d.raw[2]) : null;
  const verifiedLow = d && d.verified[0] > 0n ? toNumber(d.verified[1], d.verified[2]) : null;
  const range = d && verifiedLow !== null && d.publishedBand > 0 ? bandRange(d.publishedBand) : null;
  const rangeText = range ? (range.low === range.high ? '5.0' : `${range.low.toFixed(1)}–${range.high.toFixed(1)}`) : null;
  const loading = q.isPending;

  // The stamp: when the band is read (on load and after Refresh), the seal is pressed once, as on the landing page.
  // Off with reduced motion or when motion is paused.
  const allowed = useMotionAllowed();
  const centerRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const stampedAt = q.dataUpdatedAt;
  useEffect(() => {
    if (!allowed || !stampedAt || !rangeText) return;
    const ease = 'cubic-bezier(0.23, 1, 0.32, 1)';
    centerRef.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(0.9)', offset: 0.3 }, { transform: 'scale(1)' }], { duration: 560, easing: ease });
    ringRef.current?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 1200, easing: ease });
  }, [allowed, stampedAt, rangeText]);

  return (
    <section className={s.scoreSection} aria-labelledby="scores-title" aria-busy={loading}>
      <div className={s.panelHead}>
        <h2 id="scores-title" className={s.h2}>
          Scores
        </h2>
        <button type="button" className="btn btn-quiet" onClick={onRefresh} disabled={q.isFetching}>
          {q.isFetching && !loading ? 'Refreshing…' : 'Refresh'}
        </button>
      </div>
      {q.isError ? (
        <p className={s.msgError} role="alert">
          Couldn’t read the scores from BSC testnet: {explainError(q.error)}{' '}
          <button type="button" className="btn btn-quiet" onClick={() => q.refetch()}>
            Try again
          </button>
        </p>
      ) : (
        <div className={s.scores}>
          <article className={`${s.scoreCard} ${s.scoreCardVerified}`}>
            <h3 className={s.scoreLabel}>Verified band</h3>
            {/* the hallmark carries the band (its centre is read out to screen readers). While loading, its space is kept
                but nothing is drawn: an empty or guessed seal would claim something untrue. */}
            <div className={s.cardSeal}>
              {loading ? (
                <span className={s.sealSpace} aria-hidden="true" />
              ) : (
                <Seal
                  compact
                  label="★ out of 5"
                  band={rangeText}
                  // spoken as "3.5 to 4.0 stars", as on the landing (a dash can be read out as "dash")
                  words={range ? (range.low === range.high ? '5.0 stars' : `${range.low.toFixed(1)} to ${range.high.toFixed(1)} stars`) : 'not published yet'}
                  centerRef={centerRef}
                  ringRef={ringRef}
                />
              )}
            </div>
            <p className={s.scoreNote}>
              {loading ? (
                <span className={s.skel} aria-hidden="true">
                  Paying customers only, weighted by sealed spend (at most 1000 cUSDC each). 17 reviews so far.
                </span>
              ) : range ? (
                <>
                  Paying customers only, weighted by sealed spend (at most {Number(PARAMS.capPerPayer) / 1e6} cUSDC each).{' '}
                  <span className="tnum">{d!.reviewCount.toString()}</span> reviews so far.
                </>
              ) : (
                <>
                  Not enough verified customers yet: a band needs {PARAMS.minRealReviews} distinct payers of at least {Number(PARAMS.minPayment) / 1e6}{' '}
                  cUSDC. <span className="tnum">{d!.reviewCount.toString()}</span> reviews so far.
                </>
              )}
            </p>
          </article>
          <article className={s.scoreCard}>
            <h3 className={s.scoreLabel}>Raw ERC-8004 average</h3>
            <p className={`${s.scoreValue} tnum`}>
              {loading ? <span className={s.skel} aria-hidden="true">4.15</span> : rawAvg === null ? '—' : rawAvg.toFixed(2)}
              <span className={s.scoreUnit}> / 5</span>
            </p>
            <p className={s.scoreNote}>
              {loading ? (
                <span className={s.skel} aria-hidden="true">35 entries from 33 addresses.</span>
              ) : rawAvg === null ? (
                'No feedback yet.'
              ) : (
                <>
                  <span className="tnum">{d!.raw![0].toString()}</span> entries from <span className="tnum">{d!.clients}</span> addresses.
                </>
              )}{' '}
              Anyone can post. No payment needed.
            </p>
          </article>
        </div>
      )}
      <p className={s.scoreGap}>
        Why they differ: the raw average counts every post, including wallets that never paid. The verified band counts only
        paying customers, each weighted by what they spent.
      </p>
    </section>
  );
}
