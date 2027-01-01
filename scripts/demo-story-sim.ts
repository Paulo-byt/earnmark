// Runs the Phase 5 demo story (scripts/bsc/demo-plan.ts) through the REAL contracts on the in-process mock FHEVM,
// with the ERC-8004 registry copies, to get the expected band and raw average after every beat before any testnet
// spend. No network, no keys. Writes docs/demo/demo-sim.json.  Run: npx hardhat run scripts/demo-story-sim.ts
import { mkdirSync, writeFileSync } from 'node:fs';

import { network } from 'hardhat';
import { parseUnits } from 'viem';

import { DEFAULT_PARAMS, bandOf } from '../test/helpers/bandModel.js';
import { deploySystem } from '../test/helpers/system.js';
import { FAKES, FAKE_ATTEMPTS, FAKE_RAW_STARS, HONEST, MADE_UP_RECEIPT, WHALE } from './bsc/demo-plan.js';

const P = DEFAULT_PARAMS;
const conn = await network.create();
const { viem } = conn;
const w = await viem.getWalletClients();
const owner = w[2];
const honest = HONEST.map((_, i) => w[3 + i]);
const fakes = FAKES.map((_, i) => w[3 + HONEST.length + i]);
const whale = w[3 + HONEST.length + FAKES.length];
const sys = await deploySystem(conn);
const agentId = await sys.registerAgent(owner);
const u = (a: string) => parseUnits(a, 6);
for (const [i, c] of HONEST.entries()) await sys.mint(honest[i].account.address, c.payments.reduce((s, p) => s + u(p.amount), 0n));
await sys.mint(whale.account.address, WHALE.payments.reduce((s, p) => s + u(p.amount), 0n));

const rawFeedback = (who: (typeof w)[number], stars: number) =>
  sys.reputation.write.giveFeedback([agentId, BigInt(stars * 100), 2, 'stars', '', '', '', `0x${'0'.repeat(64)}`], { account: who.account });
async function snap(label: string) {
  const clients = await sys.reputation.read.getClients([agentId]);
  const [count, value, dec] = clients.length ? await sys.reputation.read.getSummary([agentId, clients, '', '']) : [0n, 0n, 0];
  const t = await sys.raw.totals(agentId);
  const s = {
    label,
    rawAverage: count > 0n ? Number(value) / 10 ** Number(dec) : null,
    rawEntries: Number(count),
    publishedBand: Number(await sys.publisher.read.publishedBand([agentId])),
    reviewCount: Number(await sys.book.read.reviewCount([agentId])),
    weightedAverage: t.totalWeight > 0n ? Number(t.weightedSum) / Number(t.totalWeight) : null,
    countedWeightCusdc: Number(t.totalWeight) / 1e6,
  };
  console.log(JSON.stringify(s));
  return s;
}
const errName = (e: unknown) => {
  const m = String((e as Error).message ?? e).match(/reverted with custom error '(\w+)\(|custom error (\w+)|Error: (\w+)\(/);
  return m ? (m[1] ?? m[2] ?? m[3]) : String((e as Error).message ?? e).slice(0, 160);
};

const out: Record<string, unknown> = {};
const snaps = [];

// Beat 1
const receipts: bigint[] = [];
for (const [i, c] of HONEST.entries()) {
  const { receiptId } = await sys.pay(honest[i], agentId, u(c.payments[0].amount));
  receipts.push(receiptId);
  await sys.review(honest[i], agentId, receiptId, c.payments[0].stars);
  await rawFeedback(honest[i], c.payments[0].stars);
}
snaps.push(await snap('beat 1: honest customers reviewed, before publish'));
const p1 = await sys.publish(agentId);
snaps.push(await snap('beat 1: after publish'));

// Beat 2
const attempts = [];
for (const a of FAKE_ATTEMPTS) {
  const who = fakes[FAKES.indexOf(a.wallet)];
  const rid = a.receipt === 'receipt of demo-ana' ? receipts[0] : MADE_UP_RECEIPT;
  let got = 'NOT REJECTED';
  try {
    await sys.review(who, agentId, rid, a.stars);
  } catch (e) {
    got = errName(e);
  }
  attempts.push({ ...a, receiptId: rid.toString(), got, ok: got === a.expectError });
  console.log(JSON.stringify(attempts.at(-1)));
}
snaps.push(await snap('beat 2: after the unpaid review attempts'));

// Beat 3
for (const f of fakes) await rawFeedback(f, FAKE_RAW_STARS);
let publishAfterFakes = 'NOT REJECTED';
try {
  await sys.publisher.simulate.requestPublish([agentId]);
} catch (e) {
  publishAfterFakes = errName(e);
}
snaps.push(await snap('beat 3: after the unpaid 5-star raw feedback'));

// Beat 4
for (const p of WHALE.payments) {
  const { receiptId } = await sys.pay(whale, agentId, u(p.amount));
  await sys.review(whale, agentId, receiptId, p.stars);
  await rawFeedback(whale, p.stars);
}
const whaleCapLeft = Number(await sys.raw.capLeft(agentId, whale.account.address)) / 1e6;
const p4 = await sys.publish(agentId);
snaps.push(await snap('beat 4: after the whale and publish'));

// What the band would be WITHOUT the per-payer cap (plain model): the whale's full 15,000 counted.
const hw = HONEST.reduce((s, c) => s + u(c.payments[0].amount), 0n);
const hs = HONEST.reduce((s, c) => s + u(c.payments[0].amount) * BigInt(c.payments[0].stars), 0n);
const ww = WHALE.payments.reduce((s, p) => s + u(p.amount), 0n);
const wsum = WHALE.payments.reduce((s, p) => s + u(p.amount) * BigInt(p.stars), 0n);
const uncapped = bandOf(hs + wsum, hw + ww, HONEST.length + 1, P.minReal);

Object.assign(out, {
  note: 'Real contracts on the local mock FHEVM with the ERC-8004 registry copies. Expected results for docs/demo/DEMO_PLAN.md.',
  bandBeat1: Number(p1.band),
  attempts,
  publishRightAfterFakes: publishAfterFakes,
  whaleCapLeftCusdc: whaleCapLeft,
  bandBeat4: Number(p4.band),
  bandBeat4WithoutCap: uncapped,
  snapshots: snaps,
  allOk: attempts.every((a) => a.ok) && publishAfterFakes.startsWith('NotEnoughNewReviews'),
});
mkdirSync('docs/demo', { recursive: true });
writeFileSync('docs/demo/demo-sim.json', JSON.stringify(out, null, 2) + '\n');
console.log(JSON.stringify({ bandBeat1: out.bandBeat1, bandBeat4: out.bandBeat4, bandBeat4WithoutCap: uncapped, allOk: out.allOk }));
