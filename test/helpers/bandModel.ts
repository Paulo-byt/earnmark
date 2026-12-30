// Plain-number reference model of the whole review pipeline: checkout fee, receipts, review weights,
// per-payer caps and the published band. No FHE, no chain: ordinary bigint arithmetic, written straight
// from the Phase 1 spec, so the contracts can be checked against it.

export type Params = {
  feeBps: bigint; // 200 = 2%
  cap: bigint; // CAP_PER_PAYER_PER_AGENT, token units (6 decimals)
  minPayment: bigint; // MIN_PAYMENT, token units
  minReal: number; // MIN_REAL_REVIEWS
  publishEvery: number; // PUBLISH_EVERY
};

export const UNIT = 1_000_000n; // 1 cUSDC (6 decimals)

export const DEFAULT_PARAMS: Params = {
  feeBps: 200n,
  cap: 1_000n * UNIT,
  minPayment: 1n * UNIT,
  minReal: 3,
  publishEvery: 3,
};

export const feeOf = (amount: bigint, feeBps: bigint) => (amount * feeBps) / 10_000n;

/** Band from plain totals: count of k in 2..10 with ws*2 >= tw*k, or 0 when fewer than minReal DISTINCT
 *  payers made a real (>= MIN_PAYMENT) payment that they reviewed. */
export function bandOf(weightedSum: bigint, totalWeight: bigint, realPayerCount: number, minReal: number): number {
  if (realPayerCount < minReal) return 0;
  let hits = 0;
  for (let k = 2n; k <= 10n; k++) if (weightedSum * 2n >= totalWeight * k) hits++;
  return hits;
}

/** Posted ERC-8004 value for a band: its lower edge in hundredths of a star. */
export const bandValue = (band: number) => (band + 1) * 50;

export const clampScore = (raw: number) => Math.min(5, Math.max(1, raw));

type Receipt = { payer: string; agentId: bigint; amount: bigint; used: boolean };
type AgentTotals = { weightedSum: bigint; totalWeight: bigint; realPayerCount: number; reviewCount: number };

export class ReviewModel {
  readonly balances = new Map<string, bigint>();
  readonly receipts = new Map<bigint, Receipt>();
  readonly agents = new Map<bigint, AgentTotals>();
  private readonly capLeft = new Map<string, bigint>();
  private readonly counted = new Set<string>(); // `${agentId}:${payer}` once the payer is a real payer
  private nextReceipt = 1n;

  constructor(readonly params: Params) {}

  balance(account: string) {
    return this.balances.get(account.toLowerCase()) ?? 0n;
  }

  mint(account: string, amount: bigint) {
    this.balances.set(account.toLowerCase(), this.balance(account) + amount);
  }

  /** ERC-7984 moves the full amount or, if the balance is short, 0. Returns the receipt id and what moved. */
  pay(payer: string, agentId: bigint, payout: string, feeVault: string, amount: bigint) {
    const sent = this.balance(payer) >= amount ? amount : 0n;
    const fee = feeOf(sent, this.params.feeBps);
    this.balances.set(payer.toLowerCase(), this.balance(payer) - sent);
    this.mint(payout, sent - fee);
    this.mint(feeVault, fee);
    const receiptId = this.nextReceipt++;
    this.receipts.set(receiptId, { payer: payer.toLowerCase(), agentId, amount: sent, used: false });
    return { receiptId, sent, fee };
  }

  totals(agentId: bigint): AgentTotals {
    return this.agents.get(agentId) ?? { weightedSum: 0n, totalWeight: 0n, realPayerCount: 0, reviewCount: 0 };
  }

  capLeftOf(agentId: bigint, payer: string) {
    return this.capLeft.get(`${agentId}:${payer.toLowerCase()}`) ?? this.params.cap;
  }

  /** Mirrors ReviewBook.submitReview on a valid receipt. Returns the weight given. */
  review(receiptId: bigint, rawScore: number) {
    const r = this.receipts.get(receiptId);
    if (!r || r.used) throw new Error(`model: receipt ${receiptId} unusable`);
    r.used = true;
    const score = BigInt(clampScore(rawScore));
    const isReal = r.amount >= this.params.minPayment;
    const left = this.capLeftOf(r.agentId, r.payer);
    const weight = isReal ? (r.amount < left ? r.amount : left) : 0n;
    this.capLeft.set(`${r.agentId}:${r.payer}`, left - weight);
    const key = `${r.agentId}:${r.payer}`;
    const newRealPayer = isReal && !this.counted.has(key);
    if (isReal) this.counted.add(key);
    const t = this.totals(r.agentId);
    this.agents.set(r.agentId, {
      weightedSum: t.weightedSum + weight * score,
      totalWeight: t.totalWeight + weight,
      realPayerCount: t.realPayerCount + (newRealPayer ? 1 : 0),
      reviewCount: t.reviewCount + 1,
    });
    return weight;
  }

  isCounted(agentId: bigint, payer: string) {
    return this.counted.has(`${agentId}:${payer.toLowerCase()}`);
  }

  band(agentId: bigint) {
    const t = this.totals(agentId);
    return bandOf(t.weightedSum, t.totalWeight, t.realPayerCount, this.params.minReal);
  }
}

/**
 * Smallest extra weight `x` (all scored 5) that lifts the band from `fromBand` to at least `fromBand + 1`,
 * given the current totals: 2(ws + 5x) >= k(tw + x) with k = fromBand + 2  =>  x >= (k*tw - 2*ws) / (10 - k).
 */
export function weightToNextBand(weightedSum: bigint, totalWeight: bigint, fromBand: number): bigint {
  const k = BigInt(fromBand + 2);
  if (k > 10n) throw new Error('already at the top band');
  const need = k * totalWeight - 2n * weightedSum;
  if (need <= 0n) return 0n;
  return (need + (10n - k) - 1n) / (10n - k); // ceil
}

/** Small deterministic PRNG (mulberry32) so a failing random scenario can be replayed from its seed. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (lo: number, hi: number) => lo + Math.floor(next() * (hi - lo + 1)), // inclusive
    big: (lo: bigint, hi: bigint) => lo + (BigInt(Math.floor(next() * 2 ** 32)) * (hi - lo + 1n)) / 2n ** 32n,
    pick: <T>(xs: readonly T[]) => xs[Math.floor(next() * xs.length)],
    chance: (p: number) => next() < p,
  };
}
