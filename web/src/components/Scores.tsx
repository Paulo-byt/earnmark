'use client';
// (a) Raw ERC-8004 score: the registry's own getSummary over ALL clients (getClients), no tag filter.
// (b) Earnmark verified band: getSummary over our ScorePublisher only, with our tags. The publisher revokes
//     its previous entry on each publish, so this is exactly the latest band's lower edge.
import { useQuery } from '@tanstack/react-query';

import { ADDR, PARAMS, TAG1, TAG2 } from '@/generated/deployment';
import { bandRange, explainError, publicClient, reputationAbi, reviewBookAbi, scorePublisherAbi } from '@/lib/chain';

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
            <h3 className={s.scoreLabel}>Earnmark verified band</h3>
            <p className={`${s.scoreValue} tnum`}>
              {loading ? <span className={s.skel} aria-hidden="true">3.5–4.0</span> : rangeText ?? 'Not yet'}
              {rangeText ? <span className={s.scoreUnit}> ★</span> : null}
            </p>
            <p className={s.scoreNote}>
              {loading ? (
                <span className={s.skel} aria-hidden="true">
                  Paying customers only, weighted by sealed spend (capped at 1000 cUSDC per payer). 17 reviews so far.
                </span>
              ) : range ? (
                <>
                  Paying customers only, weighted by sealed spend (capped at {Number(PARAMS.capPerPayer) / 1e6} cUSDC per payer).{' '}
                  <span className="tnum">{d!.reviewCount.toString()}</span> reviews so far.
                </>
              ) : (
                <>
                  Not enough verified customers yet: a band needs {PARAMS.minRealReviews} distinct payers of at least {Number(PARAMS.minPayment) / 1e6}{' '}
                  cUSDC. <span className="tnum">{d!.reviewCount.toString()}</span> reviews so far.
                </>
              )}
            </p>
            {/* the hallmark: decorative here, the band is read out above */}
            <div className={s.cardSeal} aria-hidden="true">
              {/* while loading, keep its space but draw nothing: an empty or guessed seal would claim something untrue */}
              {loading ? (
                <span className={s.sealSpace} />
              ) : (
                <Seal compact band={rangeText} words={rangeText ? `${rangeText} stars` : 'not published yet'} />
              )}
            </div>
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
