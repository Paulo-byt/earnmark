'use client';
// Live numbers for the previews, read from BSC testnet with the same calls as the app's Scores panel.
// Nothing here is hard-coded: raw average + entry count come from the ERC-8004 Reputation Registry over all
// clients; the verified band comes from ScorePublisher.publishedBand.
import { useQuery } from '@tanstack/react-query';

import { ADDR, DEMO_AGENT_ID } from '@/generated/deployment';
import { publicClient, reputationAbi, scorePublisherAbi } from '@/lib/chain';

export type LiveScore = {
  rawAvg: number | null;
  rawCount: number;
  band: number; // 0 = nothing published yet, 1..9
  /** "3.5–4.0", "5.0", or null when no band is published. */
  bandText: string | null;
};

export function bandText(band: number): string | null {
  if (band <= 0) return null;
  if (band >= 9) return '5.0';
  const low = (band + 1) / 2;
  return `${low.toFixed(1)}–${(low + 0.5).toFixed(1)}`;
}

export function useLiveScore() {
  return useQuery({
    queryKey: ['live-score', DEMO_AGENT_ID.toString()],
    staleTime: 60_000,
    retry: 2,
    queryFn: async (): Promise<LiveScore> => {
      const agentId = DEMO_AGENT_ID;
      const [clients, band] = await Promise.all([
        publicClient.readContract({ address: ADDR.reputationRegistry, abi: reputationAbi, functionName: 'getClients', args: [agentId] }),
        publicClient.readContract({ address: ADDR.scorePublisher, abi: scorePublisherAbi, functionName: 'publishedBand', args: [agentId] }),
      ]);
      let rawAvg: number | null = null;
      let rawCount = 0;
      if (clients.length > 0) {
        const [count, value, decimals] = await publicClient.readContract({
          address: ADDR.reputationRegistry,
          abi: reputationAbi,
          functionName: 'getSummary',
          args: [agentId, clients, '', ''],
        });
        rawCount = Number(count);
        rawAvg = count > 0n ? Number(value) / 10 ** decimals : null;
      }
      const b = Number(band);
      return { rawAvg, rawCount, band: b, bandText: bandText(b) };
    },
  });
}
