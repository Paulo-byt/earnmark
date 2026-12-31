// Live score of an agent, read from BSC testnet. Safe on server and client.
// Raw ERC-8004 average over all clients vs the Earnmark band published by our ScorePublisher.
import { ADDR, DEMO_AGENT_ID } from '@/generated/deployment';

import { publicClient, reputationAbi, scorePublisherAbi } from './chain';

export type Score = {
  rawAvg: number | null;
  rawCount: number;
  rawClients: number;
  /** 0 = nothing published yet, 1..9 */
  band: number;
  /** ISO time of the read */
  at: string;
};

/** "3.5–4.0", "5.0", or null when no band is published. */
export function bandText(band: number): string | null {
  if (band <= 0) return null;
  if (band >= 9) return '5.0';
  const low = (band + 1) / 2;
  return `${low.toFixed(1)}–${(low + 0.5).toFixed(1)}`;
}

/** Plain words for screen readers: "3.5 to 4.0 stars". */
export function bandWords(band: number): string {
  if (band <= 0) return 'no band published yet';
  if (band >= 9) return '5.0 stars';
  const low = (band + 1) / 2;
  return `${low.toFixed(1)} to ${(low + 0.5).toFixed(1)} stars`;
}

export async function readScore(agentId: bigint = DEMO_AGENT_ID): Promise<Score> {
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
  return { rawAvg, rawCount, rawClients: clients.length, band: Number(band), at: new Date().toISOString() };
}
