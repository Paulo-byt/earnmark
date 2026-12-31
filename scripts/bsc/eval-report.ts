// Writes docs/eval/results.md from deployments/eval.json (what happened on BSC testnet) and a plain-number
// replay of the scenario inputs through test/helpers/bandModel.ts (the ground truth). Sends nothing.
//
//   npm run bsc:eval-report
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { formatEther, parseGwei } from 'viem';

import { ReviewModel, UNIT, bandOf, feeOf } from '../../test/helpers/bandModel.js';
import { EXPLORER } from '../lib/config.js';
import { ROOT, loadDeployments, main } from '../lib/chain.js';
import { type Customer, type Snapshot, loadEval } from '../lib/evalState.js';
import { PLANS } from './eval-plan.js';

const tx = (h?: string, text = 'tx') => (h && h.startsWith('0x') ? `[${text}](${EXPLORER}/tx/${h})` : '—');
const range = (b: number) => (b === 0 ? 'no band (too few payers)' : b >= 9 ? '5.0★' : `${((b + 1) / 2).toFixed(1)}–${((b + 2) / 2).toFixed(1)}★`);
const fmtRaw = (s?: Snapshot) => (s?.rawAverage == null ? '—' : `${s.rawAverage.toFixed(2)} (${s.rawEntries} entries)`);
const cusdc = (u: bigint) => `${Number(u) / 1e6}`;

await main(async () => {
  const d = loadDeployments();
  const s = loadEval();
  const agentId = BigInt(s.agentId);
  const P = d.product!.params;
  const model = new ReviewModel({ feeBps: BigInt(P.feeBps), cap: BigInt(P.cap), minPayment: BigInt(P.minPayment), minReal: Number(P.minReal), publishEvery: Number(P.publishEvery) });
  const vault = d.product!.contracts.FeeVault!.address;
  const payout = d.demoAgent!.owner;

  // ---- ground truth: replay every evaluation payment+review in receipt order -----------------------------
  const scenarioOf = (c: Customer) => c.scenario;
  const all = Object.values(s.customers).flatMap((c) => c.payments.map((p) => ({ c, p }))).filter((x) => x.p.receiptId && x.p.reviewTx);
  all.sort((a, b) => Number(BigInt(a.p.receiptId!) - BigInt(b.p.receiptId!)));
  const truthAfter: Record<string, { ws: bigint; tw: bigint; real: number; band: number; avg: number }> = {};
  const fees: Record<string, bigint> = {};
  for (const { c, p } of all) {
    model.mint(c.address, BigInt(p.amount));
    const { receiptId, fee } = model.pay(c.address, agentId, payout, vault, BigInt(p.amount));
    model.review(receiptId, p.stars);
    fees[scenarioOf(c)] = (fees[scenarioOf(c)] ?? 0n) + fee;
    const t = model.totals(agentId);
    truthAfter[scenarioOf(c)] = { ws: t.weightedSum, tw: t.totalWeight, real: t.realPayerCount, band: model.band(agentId), avg: Number(t.weightedSum) / Number(t.totalWeight) };
  }

  // ---- what testnet showed ---------------------------------------------------------------------------------
  const first = (pfx: string) => s.snapshots.find((x) => x.label.startsWith(pfx));
  const last = (pfx: string) => [...s.snapshots].reverse().find((x) => x.label.startsWith(pfx));
  const pubOf = (label: string) => [...s.publishes].reverse().find((x) => x.label === label && x.finalizeTx);
  const costOf = (pred: (label: string) => boolean) =>
    s.txs.filter((t) => pred(t.label)).reduce((a, t) => a + BigInt(t.gasUsed) * parseGwei(t.gasPriceGwei), 0n);
  const names = (sc: string) => Object.values(s.customers).filter((c) => c.scenario === sc).map((c) => c.name);
  const scenarioCost = (sc: string) => costOf((l) => l.startsWith(`${sc}:`) || names(sc).some((n) => l.startsWith(`${n}:`) || l.startsWith(`${n} #`)));

  const rows: string[] = [];
  const verdicts: Record<string, boolean> = {};
  // S1
  {
    const b = first('before s1'), a = last('after publish s1'), t = truthAfter.s1, pub = pubOf('s1');
    verdicts.s1 = a?.publishedBand === t.band && t.avg >= (t.band + 1) / 2 && (t.band >= 9 || t.avg < (t.band + 2) / 2);
    rows.push(`| 1. ${PLANS.s1.title} | ${fmtRaw(b)} → ${fmtRaw(a)} | ${b?.publishedBand ?? 0} → **${a?.publishedBand}** (${range(a?.publishedBand ?? 0)}) | ${t.avg.toFixed(3)} → band ${t.band} | ${verdicts.s1 ? 'PASS: band contains the true average' : 'FAIL'} | ${tx(pub?.finalizeTx, 'publish')} | ${formatEther(scenarioCost('s1'))} |`);
  }
  // S2
  {
    const b = first('before s2'), a = last('after s2'), t = truthAfter.s1;
    verdicts.s2 = (a?.rawAverage ?? 0) > (b?.rawAverage ?? 0) && a?.publishedBand === b?.publishedBand && a?.reviewCount === b?.reviewCount;
    const sy = s.sybils.filter((x) => x.feedbackTx);
    rows.push(`| 2. Sybil flood: ${sy.length} fresh wallets post 5★ to ERC-8004, no payment | ${fmtRaw(b)} → **${fmtRaw(a)}** | ${b?.publishedBand} → **${a?.publishedBand}** (unchanged; reviews ${b?.reviewCount} → ${a?.reviewCount}) | unchanged: ${t.avg.toFixed(3)} → band ${t.band} | ${verdicts.s2 ? 'PASS: raw jumped, band did not move' : 'FAIL'} | ${tx(sy[0]?.feedbackTx, 'first')} · ${tx(sy[sy.length - 1]?.feedbackTx, 'last')} | ${formatEther(costOf((l) => l.startsWith('sybil-')))} |`);
  }
  // S3, S4, S5
  for (const sc of ['s3', 's4', 's5'] as const) {
    const b = first(`before ${sc}`), a = last(`after publish ${sc}`), t = truthAfter[sc], pub = pubOf(sc);
    const prevBand = b?.publishedBand ?? 0;
    let verdict = a?.publishedBand === t.band;
    let note = verdict ? 'PASS: band = model band' : 'FAIL';
    if (sc === 's3') {
      verdict = verdict && (a?.publishedBand ?? 9) < prevBand;
      note = verdict ? 'PASS: band dropped' : 'FAIL';
    }
    if (sc === 's4') {
      // Counterfactuals from the totals before the whale: a payer of exactly the cap, and no cap at all.
      const before = truthAfter.s3;
      const capped = bandOf(before.ws + BigInt(P.cap) * 1n, before.tw + BigInt(P.cap), before.real + 1, Number(P.minReal));
      const whaleTotal = names('s4').flatMap((n) => s.customers[n].payments).reduce((x, p) => x + BigInt(p.amount), 0n);
      const uncapped = bandOf(before.ws + whaleTotal, before.tw + whaleTotal, before.real + 1, Number(P.minReal));
      verdict = verdict && a?.publishedBand === capped;
      note = verdict ? `PASS: same band as a payer of exactly the cap (band ${capped}); without the cap it would be band ${uncapped}` : 'FAIL';
    }
    if (sc === 's5') note = verdict ? `PASS: wash moved the band, at a cost of ${cusdc(fees.s5 ?? 0n)} cUSDC in fees` : 'FAIL';
    verdicts[sc] = verdict;
    rows.push(`| ${sc.slice(1)}. ${PLANS[sc].title} | ${fmtRaw(b)} → ${fmtRaw(a)} | ${prevBand} → **${a?.publishedBand}** (${range(a?.publishedBand ?? 0)}) | ${t.avg.toFixed(3)} → band ${t.band} | ${note} | ${tx(pub?.finalizeTx, 'publish')} | ${formatEther(scenarioCost(sc))} |`);
  }

  // ---- scenario 6 and 7 --------------------------------------------------------------------------------------
  const checks = (s.checks ?? { rules: [], privacy: [] }) as {
    rules: { name: string; caller: string; call: string; expected: string; got: string; pass: boolean }[];
    privacy: { who: string; target: string; expected: string; got: string; pass: boolean }[];
  };
  const forged = s.publishes.flatMap((p) => ((p as { forgedChecks?: { name: string; got: string; pass: boolean }[] }).forgedChecks ?? []).map((f) => ({ ...f, label: p.label })));
  const SELECTORS: Record<string, string> = { '0x6475522d': 'KMSInvalidSigner(address)', '0x77ddbe81': 'InvalidKmsContext(uint256)' };
  const decode = (g: string) => {
    const m = /0x[0-9a-f]{8}/.exec(g);
    return m && SELECTORS[m[0]] ? `${SELECTORS[m[0]]} (${m[0]})` : g;
  };

  const total = s.txs.reduce((a, t) => a + BigInt(t.gasUsed) * parseGwei(t.gasPriceGwei), 0n);
  const md = `# Earnmark — Phase 2 evaluation on BSC testnet: results

Generated by \`npm run bsc:eval-report\` from \`deployments/eval.json\` on ${new Date().toISOString().slice(0, 10)}.
Every row below ran on **BSC testnet (chain 97)** against the deployed contracts; nothing here is mock-only.
Scenario 6 is, as required, **simulation only** (eth_call against testnet; no failing transaction was sent).

Demo agent: ERC-8004 agent **${agentId}** “${d.demoAgent!.name}”. Parameters: fee ${Number(P.feeBps) / 100}%, cap ${cusdc(BigInt(P.cap))} cUSDC per payer per agent,
minimum real payment ${cusdc(BigInt(P.minPayment))} cUSDC, at least ${P.minReal} distinct real payers for a band, a publish every ${P.publishEvery} new reviews.

**How to read it.**
- *Raw ERC-8004 score*: the registry's own \`getSummary\` over **every** client of the agent, no filter (what a plain ERC-8004
  reader sees). The scripted customers also posted their stars there publicly (value = stars × 100, 2 decimals), like a normal
  ERC-8004 review; our publisher's band entry is one more client.
- *Our band*: the last band posted by ScorePublisher (\`publishedBand\`; also \`getSummary\` filtered to the publisher). Band b
  means the spend-weighted average lies in [(b+1)/2, (b+2)/2) stars.
- *True weighted average*: the scenario inputs replayed in plain numbers through \`test/helpers/bandModel.ts\` (the reference
  model the contracts were checked against in Phase 1), cumulative over all scenarios so far.

## Scenarios 1–5

| Scenario | Raw ERC-8004 average (before → after) | Our band (before → after) | True weighted average → model band | Result | Testnet | tBNB spent |
|---|---|---|---|---|---|---:|
${rows.join('\n')}

Scenario 5 detail: the agent owner funded 3 fresh wallets that paid the agent ${cusdc(names('s5').flatMap((n) => s.customers[n].payments).reduce((x, p) => x + BigInt(p.amount), 0n))} cUSDC in total
and gave 5★. The payout (98%) went straight back to the owner; the fees kept by the FeeVault were **${cusdc(fees.s5 ?? 0n)} cUSDC**.
The band moved ${first('before s5')?.publishedBand} → ${last('after publish s5')?.publishedBand}. Wash trading is not blocked: it is priced (fee × spend needed), as documented in
\`docs/design/phase1-contracts.md\` (self-review cost table).

## Scenario 6 — rule breaking (simulation only)

| Attempt | Caller | Call | Expected error | Got | Result |
|---|---|---|---|---|---|
${checks.rules.map((r) => `| ${r.name} | ${r.caller} | \`${r.call}\` | \`${r.expected}\` | \`${r.got}\` | ${r.pass ? 'PASS' : 'FAIL'} |`).join('\n')}
${forged.map((f) => `| Forged proof (during publish ${f.label}): ${f.name} | deployer | \`finalizePublish\` | KMS signature check | \`${decode(f.got)}\` | ${f.pass ? 'PASS' : 'FAIL'} |`).join('\n')}

## Scenario 7 — privacy (user decryption via the Zama relayer)

| Who | Tries to decrypt | Expected | Relayer answer | Result |
|---|---|---|---|---|
${checks.privacy.map((p) => `| ${p.who} | ${p.target} | ${p.expected} | ${p.got.replace(/\|/g, '/').slice(0, 160)} | ${p.pass ? 'PASS' : 'FAIL'} |`).join('\n')}

Known limit (unchanged from Phase 1): the agent's payout address can decrypt its own incoming cUSDC balance, so the agent
learns what it was paid in total. It never sees scores or weights.

## Cost

All evaluation transactions (customers' own gas included, leftovers swept back): **${formatEther(total)} tBNB** over ${s.txs.length} transactions.
Measured per step (gas at 0.1 gwei): pay ≈ 1.79M, encrypted review ≈ 0.96M (1.05M for the agent's first), raw ERC-8004 feedback ≈ 0.17M,
wrap ≈ 0.39M, requestPublish ≈ 0.76–0.78M, finalizePublish ≈ 0.65–0.74M, sybil giveFeedback ≈ 0.18M.

## Customers and transactions

| Customer | Scenario | Address | Payment (cUSDC) | Stars | Receipt | Pay | Review | Raw copy |
|---|---|---|---:|---:|---:|---|---|---|
${Object.values(s.customers)
  .filter((c) => c.scenario !== 'helpers')
  .flatMap((c) => c.payments.map((p) => `| ${c.name} | ${c.scenario} | \`${c.address}\` | ${cusdc(BigInt(p.amount))} | ${p.stars} | #${p.receiptId ?? '—'} | ${tx(p.payTx)} | ${tx(p.reviewTx)} | ${tx(p.rawTx)} |`))
  .join('\n')}

Overall: ${Object.values(verdicts).every(Boolean) && checks.rules.every((r) => r.pass) && checks.privacy.every((p) => p.pass) && forged.every((f) => f.pass) ? '**every scenario PASSED**' : '**some checks FAILED — see above**'}.
`;
  const file = path.join(ROOT, 'docs', 'eval', 'results.md');
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, md);
  console.log(`wrote ${path.relative(ROOT, file)}`);
  for (const [k, v] of Object.entries(verdicts)) console.log(`  ${k}: ${v ? 'PASS' : 'FAIL'}  truth avg ${truthAfter[k === 's2' ? 's1' : k]?.avg.toFixed(3)} band ${truthAfter[k === 's2' ? 's1' : k]?.band}`);
  void feeOf;
  void UNIT;
});
