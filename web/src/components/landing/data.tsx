'use client';
// Landing-page data.
// - Score: never empty. Starts from the value read at build time (or the generated snapshot), switches to a
//   newer cached value from this visitor's last visit, then to the live chain read. Status says which.
// - Proof: live receipt states and registry clients, merged with the baked real activity (with tx hashes).
import { useQuery } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Address } from 'viem';

import { ACTIVITY, type ActivityRow } from '@/generated/activity';
import { ADDR, DEMO_AGENT_ID, checkoutAbi, reviewBookAbi } from '@/generated/deployment';
import { publicClient, reputationAbi } from '@/lib/chain';
import { readScore, type Score } from '@/lib/score';

const CACHE_KEY = `earnmark-score-${DEMO_AGENT_ID}`;
const InitialScore = createContext<Score | null>(null);

export function ScoreProvider({ initial, children }: { initial: Score; children: ReactNode }) {
  return <InitialScore.Provider value={initial}>{children}</InitialScore.Provider>;
}

export type ScoreStatus = 'live' | 'updating' | 'stale';

export function useScore() {
  const initial = useContext(InitialScore);
  if (!initial) throw new Error('useScore needs a ScoreProvider');
  const [known, setKnown] = useState<Score>(initial);
  useEffect(() => {
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as Score | null;
      if (c && typeof c.band === 'number' && c.at > initial.at) setKnown(c);
    } catch {}
  }, [initial]);
  const q = useQuery({ queryKey: ['score', DEMO_AGENT_ID.toString()], queryFn: () => readScore(), staleTime: 60_000, retry: 2 });
  useEffect(() => {
    if (!q.data) return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(q.data));
    } catch {}
  }, [q.data]);
  const score = q.data ?? known;
  const status: ScoreStatus = q.data ? 'live' : q.isError ? 'stale' : 'updating';
  return { score, status, retry: () => q.refetch(), fetching: q.isFetching };
}

export function formatWhen(iso: string) {
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(iso));
}

/** One line under a live number: "live · just read" / "updating…" / "last updated 31 Dec, 07:12". */
export function ScoreStatusLine({ className }: { className?: string }) {
  const { score, status, retry, fetching } = useScore();
  return (
    <span className={className} role="status" aria-live="polite">
      {status === 'live' ? (
        <>
          <span className="live-dot" aria-hidden="true" /> live from BSC testnet
        </>
      ) : status === 'updating' ? (
        <>updating from BSC testnet…</>
      ) : (
        <>
          couldn’t reach BSC testnet · last updated {formatWhen(score.at)}{' '}
          <button type="button" className="btn btn-quiet" onClick={() => retry()} disabled={fetching}>
            {fetching ? 'Retrying…' : 'Retry'}
          </button>
        </>
      )}
    </span>
  );
}

// ---------------------------------------------------------------- proof (activity) ----

export type FeedItem =
  | { kind: 'review'; key: string; who: Address; receiptId: number; reviewed: boolean; tx: string | null; at: string | null }
  | { kind: 'unpaid'; key: string; who: Address; tx: string; at: string }
  | { kind: 'refused'; key: string; who: Address; receiptId: number; reason: 'not-payer' | 'unknown-receipt'; tx: string; at: string }
  | { kind: 'publish'; key: string; band: number; tx: string; at: string };

function toItem(r: ActivityRow): FeedItem {
  if (r.kind === 'review')
    return { kind: 'review', key: `r${r.receiptId}`, who: r.who, receiptId: r.receiptId, reviewed: r.reviewed, tx: r.reviewTx ?? r.payTx, at: r.at };
  if (r.kind === 'unpaid') return { kind: 'unpaid', key: `u${r.tx}`, who: r.who, tx: r.tx, at: r.at };
  if (r.kind === 'refused') return { kind: 'refused', key: `x${r.tx}`, who: r.who, receiptId: r.receiptId, reason: r.reason, tx: r.tx, at: r.at };
  return { kind: 'publish', key: `p${r.tx}`, band: r.band, tx: r.tx, at: r.at };
}

/** Real activity baked at export time, oldest first. */
export const BAKED_ITEMS: FeedItem[] = ACTIVITY.map(toItem);

export type Proof = {
  receipts: number;
  reviewCount: number;
  payers: number;
  clients: number;
  unpaidClients: number;
  /** receipts for this agent that the baked activity doesn't know yet (newest first) */
  fresh: FeedItem[];
  /** baked review rows whose receipt is now used (reviewed since export) */
  nowReviewed: Set<number>;
};

export function useProof() {
  return useQuery({
    queryKey: ['proof', DEMO_AGENT_ID.toString()],
    staleTime: 60_000,
    retry: 2,
    queryFn: async (): Promise<Proof> => {
      const agentId = DEMO_AGENT_ID;
      const [count, clients, reviewCount] = await Promise.all([
        publicClient.readContract({ address: ADDR.checkout, abi: checkoutAbi, functionName: 'receiptCount' }) as Promise<bigint>,
        publicClient.readContract({ address: ADDR.reputationRegistry, abi: reputationAbi, functionName: 'getClients', args: [agentId] }),
        publicClient.readContract({ address: ADDR.reviewBook, abi: reviewBookAbi, functionName: 'reviewCount', args: [agentId] }) as Promise<bigint>,
      ]);
      const ids = Array.from({ length: Number(count) }, (_, k) => BigInt(k + 1));
      const rows = ids.length
        ? await publicClient.multicall({
            contracts: ids.map((id) => ({ address: ADDR.checkout, abi: checkoutAbi, functionName: 'getReceipt', args: [id] }) as const),
            allowFailure: false,
          })
        : [];
      const known = new Set(BAKED_ITEMS.filter((i) => i.kind === 'review').map((i) => (i as { receiptId: number }).receiptId));
      const payers = new Set<string>();
      const fresh: FeedItem[] = [];
      const nowReviewed = new Set<number>();
      rows.forEach((r, k) => {
        const [payer, rAgent, , used] = r as unknown as [Address, bigint, string, boolean];
        if (rAgent !== agentId) return;
        payers.add(payer.toLowerCase());
        const id = k + 1;
        if (used) nowReviewed.add(id);
        if (!known.has(id)) fresh.push({ kind: 'review', key: `r${id}`, who: payer, receiptId: id, reviewed: used, tx: null, at: null });
      });
      const publisher = ADDR.scorePublisher.toLowerCase();
      const unpaidClients = clients.filter((c) => c.toLowerCase() !== publisher && !payers.has(c.toLowerCase())).length;
      return {
        receipts: rows.filter((r) => (r as unknown as [Address, bigint])[1] === agentId).length,
        reviewCount: Number(reviewCount),
        payers: payers.size,
        clients: clients.length,
        unpaidClients,
        fresh: fresh.reverse(),
        nowReviewed,
      };
    },
  });
}

export const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;
