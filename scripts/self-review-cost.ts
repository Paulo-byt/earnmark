// What it costs an agent to lift its own Earnmark band by reviewing itself, run through the REAL contracts on the
// in-process mock FHEVM (no testnet, no keys, no spend).
//
// Setup per case: an agent with V cUSDC of honest customer volume, split across 3 honest customers who each give
// 3 stars (spend-weighted average exactly 3.0, band 5 = 3.0-3.5 stars). The agent then pays itself from fresh
// wallets and gives itself 5 stars. The smallest extra weight x that reaches band 5+n follows from the publisher's
// rule (band = number of k in 2..10 with 2*weightedSum >= totalWeight*k): band 5+n needs k = 6+n (3.5, 4.0, 4.5
// stars for n = 1, 2, 3), so  x = ceil((k*tw - 2*ws) / (10 - k)).
// A publish needs PUBLISH_EVERY (3) new reviews, so x is split over at least 3 wallets; each wallet's weight is
// capped at 1,000 cUSDC, so large x needs more wallets. The agent gets 98% of each payment back (it owns the agent
// wallet), so its cost is the 2% checkout fee, plus gas.
//
// Each case is checked on chain: the band published before the self-reviews must be 5, the band after must be 5+n,
// and the plain model says one micro-cUSDC less would not have been enough.
// Writes docs/eval/self-review-cost.json. Run: npx hardhat run scripts/self-review-cost.ts
import { mkdirSync, writeFileSync } from 'node:fs';

import { network } from 'hardhat';

import { DEFAULT_PARAMS, UNIT, bandOf, feeOf, weightToNextBand } from '../test/helpers/bandModel.js';
import { deploySystem } from '../test/helpers/system.js';

const P = DEFAULT_PARAMS;
const VOLUMES = [10n, 100n, 1_000n];
const LIFTS = [1, 2, 3];
const HONEST_STARS = 3;

const conn = await network.create();
const { viem } = conn;
const w = await viem.getWalletClients();
const owner = w[2];
const honest = [w[3], w[4], w[5]];
const wash = w.slice(6, 16); // up to 10 fresh self-review wallets
const sys = await deploySystem(conn);
for (const p of [...honest, ...wash]) await sys.mint(p.account.address, 1_000_000n * UNIT);

const fmt = (u: bigint) => (Number(u) / 1e6).toFixed(Number(u) < 10n * UNIT ? 4 : 2);
const rows = [];
for (const V of VOLUMES) {
  for (const n of LIFTS) {
    const agentId = await sys.registerAgent(owner);
    // honest volume V, split over 3 customers (the last takes the remainder), all 3 stars
    const parts = [(V * UNIT) / 3n, (V * UNIT) / 3n];
    parts.push(V * UNIT - parts[0] - parts[1]);
    let ws = 0n;
    let tw = 0n;
    for (const [i, amount] of parts.entries()) {
      const { receiptId } = await sys.pay(honest[i], agentId, amount);
      await sys.review(honest[i], agentId, receiptId, HONEST_STARS);
      ws += amount * BigInt(HONEST_STARS);
      tw += amount;
    }
    const before = await sys.publish(agentId);

    // smallest self-review weight for band 5+n (weightToNextBand from band 5+n-1 gives the k for 5+n)
    const x = weightToNextBand(ws, tw, 5 + n - 1);
    const wallets = Math.max(P.publishEvery, Number((x + P.cap - 1n) / P.cap));
    const each = x / BigInt(wallets);
    const amounts = Array.from({ length: wallets }, (_, i) => (i === wallets - 1 ? x - each * BigInt(wallets - 1) : each));
    let fee = 0n;
    for (const [i, amount] of amounts.entries()) {
      const { receiptId } = await sys.pay(wash[i], agentId, amount);
      await sys.review(wash[i], agentId, receiptId, 5);
      fee += feeOf(amount, P.feeBps);
    }
    const after = await sys.publish(agentId);
    const oneLess = bandOf(ws + 5n * (x - 1n), tw + x - 1n, 3 + wallets, P.minReal);
    const row = {
      honestVolumeCusdc: Number(V),
      lift: n,
      bandBefore: Number(before.band),
      bandAfter: Number(after.band),
      expectedAfter: 5 + n,
      selfPaidCusdc: fmt(x),
      wallets,
      feeCusdc: fmt(fee),
      bandWithOneMicroLess: oneLess,
      ok: Number(before.band) === 5 && Number(after.band) === 5 + n && oneLess < 5 + n,
    };
    rows.push(row);
    console.log(JSON.stringify(row));
  }
}

const out = {
  note: 'Real contracts on the mock FHEVM. Honest customers average 3.0 stars (band 5). Cost to the agent = the 2% checkout fee on what it pays itself (98% comes back to its own wallet), plus gas for each self-review wallet (testnet measured: pay ~1.79M gas, review ~0.96M gas).',
  params: { feeBps: Number(P.feeBps), capPerPayerCusdc: Number(P.cap / UNIT), minPaymentCusdc: Number(P.minPayment / UNIT), minReal: P.minReal, publishEvery: P.publishEvery },
  allOk: rows.every((r) => r.ok),
  rows,
};
mkdirSync('docs/eval', { recursive: true });
writeFileSync('docs/eval/self-review-cost.json', JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ allOk: out.allOk, wrote: 'docs/eval/self-review-cost.json' }));
