// Equivalence: the encrypted contracts vs the plain-number model (test/helpers/bandModel.ts) on random
// scenarios. Every band the contracts publish must equal the model's band; the hidden totals
// (weightedSum, totalWeight, realPayerCount, capLeft, counted), read through the mock's CleartextDB, must
// match too. Fees go to the FeeVault, whose balance is compared the same way.
//
// 5 deployments with different caps x 40 scenarios = 200 scenarios; about 30% of them run a second
// publish round on the same agent (shared caps, revoke + re-post). Deterministic: set EQUIV_SEED to replay.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { network } from 'hardhat';

import { DEFAULT_PARAMS, type Params, ReviewModel, UNIT, bandValue, rng } from './helpers/bandModel.js';
import { deploySystem } from './helpers/system.js';

const SEED = Number(process.env.EQUIV_SEED ?? 20261230);
const SCENARIOS_PER_CONFIG = 40;
const CAPS = [1_000n * UNIT, 250n * UNIT, 37_500_000n, 5n * UNIT, 2_500_000n];

void describe('Band equivalence: contracts vs plain-number model (mock FHEVM)', async function () {
  const conn = await network.create();
  const { viem } = conn;
  const w = await viem.getWalletClients();
  const owners = [w[2], w[3]];
  const payers = w.slice(4, 18); // 14 well-funded payers
  const poor = [w[18], w[19]]; // small balances: their later payments move 0

  let scenarios = 0;
  let bandChecks = 0;
  let mismatches = 0;
  const histogram = new Map<number, number>();
  const failures: string[] = [];

  for (const [ci, cap] of CAPS.entries()) {
    void it(`cap ${Number(cap) / 1e6} cUSDC: ${SCENARIOS_PER_CONFIG} random scenarios`, async function () {
      const params: Params = { ...DEFAULT_PARAMS, cap };
      const r = rng(SEED + ci * 7919);
      const sys = await deploySystem(conn, params);
      const model = new ReviewModel(params);
      for (const p of payers) {
        await sys.mint(p.account.address, 2_000n * cap);
        model.mint(p.account.address, 2_000n * cap);
      }
      for (const p of poor) {
        await sys.mint(p.account.address, 3n * cap);
        model.mint(p.account.address, 3n * cap);
      }
      const min = params.minPayment;

      const randomAmount = () => {
        const kind = r.int(0, 9);
        if (kind === 0) return r.big(1n, min - 1n); // below MIN_PAYMENT
        if (kind === 1) return r.pick([min - 1n, min, min + 1n, cap - 1n, cap, cap + 1n]); // edges
        if (kind <= 5) return r.big(min, cap); // normal
        if (kind <= 7) return r.big(cap, 5n * cap); // above the cap
        if (kind === 8) return r.big(5n * cap, 40n * cap); // whale
        return r.big(min, 3n * min); // small but real
      };
      const randomScore = () => (r.chance(0.12) ? r.pick([0, 6, 7, 255]) : r.int(1, 5)); // some need clamping

      async function round(agentId: bigint, owner: (typeof w)[number], nPayments: number, tag: string) {
        const receipts: { receiptId: bigint; payer: (typeof w)[number] }[] = [];
        // A scenario reuses a few payers so the per-payer cap gets shared across receipts.
        const cast = Array.from({ length: r.int(1, 6) }, () => (r.chance(0.15) ? r.pick(poor) : r.pick(payers)));
        for (let i = 0; i < nPayments; i++) {
          const payer = r.pick(cast);
          const amount = randomAmount();
          const m = model.pay(payer.account.address, agentId, owner.account.address, sys.vault.address, amount);
          const { receiptId } = await sys.pay(payer, agentId, amount);
          assert.equal(receiptId, m.receiptId);
          assert.equal(await sys.raw.receiptAmount(receiptId), m.sent, `${tag}: amount moved`);
          receipts.push({ receiptId, payer });
        }
        // Review in a random order (capLeft depends on the order).
        for (let i = receipts.length - 1; i > 0; i--) {
          const j = r.int(0, i);
          [receipts[i], receipts[j]] = [receipts[j], receipts[i]];
        }
        for (const { receiptId, payer } of receipts) {
          const score = randomScore();
          model.review(receiptId, score);
          await sys.review(payer, agentId, receiptId, score);
        }

        const t = model.totals(agentId);
        assert.deepEqual(
          await sys.raw.totals(agentId),
          { weightedSum: t.weightedSum, totalWeight: t.totalWeight, realPayerCount: t.realPayerCount },
          `${tag}: encrypted totals`,
        );
        for (const p of new Set(cast)) {
          assert.equal(await sys.raw.capLeft(agentId, p.account.address), model.capLeftOf(agentId, p.account.address), `${tag}: capLeft`);
          if ((await sys.book.read.countedOf([agentId, p.account.address])) !== `0x${'0'.repeat(64)}`) {
            assert.equal(await sys.raw.counted(agentId, p.account.address), model.isCounted(agentId, p.account.address), `${tag}: counted`);
          }
        }

        const before = await sys.reputation.read.getLastIndex([agentId, sys.publisher.address]);
        const req = await sys.requestPublish(agentId);
        const expected = model.band(agentId);
        bandChecks++;
        histogram.set(req.band, (histogram.get(req.band) ?? 0) + 1);
        if (req.band !== expected) {
          mismatches++;
          failures.push(`${tag}: contract band ${req.band} != model band ${expected} (ws=${t.weightedSum} tw=${t.totalWeight} realPayers=${t.realPayerCount})`);
        }
        await sys.finalize(agentId, req.band, req.proof);
        const after = await sys.reputation.read.getLastIndex([agentId, sys.publisher.address]);
        if (expected === 0) {
          assert.equal(after, before, `${tag}: band 0 must post nothing`);
        } else {
          assert.equal(after, before + 1n, `${tag}: one new entry`);
          const [value, decimals, , , revoked] = await sys.reputation.read.readFeedback([agentId, sys.publisher.address, after]);
          assert.deepEqual([value, decimals, revoked], [BigInt(bandValue(expected)), 2, false], `${tag}: posted value`);
          assert.deepEqual(
            await sys.reputation.read.getSummary([agentId, [sys.publisher.address], 'verified-spend', 'fhe-band-v1']),
            [1n, BigInt(bandValue(expected)), 2],
            `${tag}: summary shows only the current band`,
          );
        }
      }

      for (let s = 0; s < SCENARIOS_PER_CONFIG; s++) {
        const owner = r.pick(owners);
        const agentId = await sys.registerAgent(owner);
        const tag = `seed ${SEED} cap#${ci} scenario ${s} agent ${agentId}`;
        await round(agentId, owner, r.int(3, 8), tag);
        if (r.chance(0.3)) await round(agentId, owner, r.int(3, 6), `${tag} round 2`);
        scenarios++;
      }

      // Every token unit is accounted for: payers' and poor payers' balances match the model exactly.
      for (const p of [...payers.slice(0, 3), ...poor]) {
        assert.equal(await sys.balanceOf(p.account.address), model.balance(p.account.address), 'balances');
      }
      assert.equal(await sys.raw.vaultBalance(), model.balance(sys.vault.address), 'fee vault');
    });
  }

  void it('summary: every band matched the model', function () {
    const hist = [...histogram.entries()].sort((a, b) => a[0] - b[0]).map(([b, n]) => `${b}:${n}`).join(' ');
    console.log(
      `\n    [equivalence] seed=${SEED} scenarios=${scenarios} bandChecks=${bandChecks} mismatches=${mismatches}\n` +
        `    [equivalence] band histogram (band:count) ${hist}`,
    );
    for (const f of failures) console.log(`    [equivalence] MISMATCH ${f}`);
    assert.equal(scenarios, CAPS.length * SCENARIOS_PER_CONFIG);
    assert.ok(scenarios >= 200);
    assert.equal(mismatches, 0);
  });
});
