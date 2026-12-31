'use client';
// (a) Raw ERC-8004 score: the registry's own getSummary over ALL clients (getClients), no tag filter.
// (b) Verified-spend score: getSummary over our ScorePublisher only, with our tags. The publisher revokes
//     its previous entry on each publish, so this is exactly the latest band's lower edge.
import { useQuery } from '@tanstack/react-query';

import { ADDR, PARAMS, TAG1, TAG2 } from '@/generated/deployment';
import { bandRange, explainError, publicClient, reputationAbi, reviewBookAbi, scorePublisherAbi, starGlyphs } from '@/lib/chain';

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

  if (q.isPending) return <p>Loading scores…</p>;
  if (q.isError) return <p>Could not read the scores: {explainError(q.error)}</p>;
  const { raw, verified, publishedBand, reviewCount, clients } = q.data;

  const rawAvg = raw && raw[0] > 0n ? toNumber(raw[1], raw[2]) : null;
  const verifiedLow = verified[0] > 0n ? toNumber(verified[1], verified[2]) : null;
  const range = verifiedLow !== null && publishedBand > 0 ? bandRange(publishedBand) : null;

  return (
    <section>
      <h2>Scores</h2>
      <table border={1} cellPadding={6}>
        <thead>
          <tr>
            <th>Raw ERC-8004 score</th>
            <th>Earnmark verified band</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              {rawAvg === null ? (
                'No feedback yet.'
              ) : (
                <>
                  {starGlyphs(rawAvg)} {rawAvg.toFixed(2)} / 5
                  <br />
                  average of {raw![0].toString()} feedback entries from {clients} client addresses
                </>
              )}
            </td>
            <td>
              {range === null ? (
                'Not enough verified customers yet.'
              ) : (
                <>
                  {starGlyphs(range.low)} {range.text}
                  <br />
                  band {publishedBand} of 9, weighted by encrypted spend (cap {Number(PARAMS.capPerPayer) / 1e6} cUSDC per payer)
                </>
              )}
            </td>
          </tr>
          <tr>
            <td>Anyone can post here: no payment needed.</td>
            <td>
              Only paying customers can review. {reviewCount.toString()} reviews so far; a score needs {PARAMS.minRealReviews} distinct payers who
              paid at least {Number(PARAMS.minPayment) / 1e6} cUSDC.
            </td>
          </tr>
        </tbody>
      </table>
      <button type="button" onClick={onRefresh} disabled={q.isFetching}>
        {q.isFetching ? 'Refreshing…' : 'Refresh scores'}
      </button>
    </section>
  );
}
