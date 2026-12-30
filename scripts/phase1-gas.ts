// Phase 1: gas and HCU of every user-facing call, on the in-process mock FHEVM (no testnet, no keys).
// HCU comes from the plugin's fhevm.computeTransactionHCU (it prices the FHE operator events of the
// receipt with Zama's HCU table), so it is what the BSC testnet HCULimit contract would count.
// Gas is MOCK gas: the mock host contracts are not the deployed ones. Phase 0 measured mock vs real for
// the probe: FHE-heavy submit 1.01M mock vs 648k real; finalize 280k mock vs 390k real.
// Writes docs/phase1-gas-mock.json. Run: npx hardhat run scripts/phase1-gas.ts
import { writeFileSync } from 'node:fs';

import { network } from 'hardhat';
import type { Hex } from 'viem';

import { DEFAULT_PARAMS, UNIT } from '../test/helpers/bandModel.js';
import { deploySystem } from '../test/helpers/system.js';

const conn = await network.create();
const { fhevm, viem } = conn;
const publicClient = await viem.getPublicClient();
const w = await viem.getWalletClients();
const [, , agentOwner, alice, bob, carol, dave, erin, frank, grace] = w;

const sys = await deploySystem(conn);
const agentId = await sys.registerAgent(agentOwner);
for (const p of [alice, bob, carol, dave, erin, frank, grace]) await sys.mint(p.account.address, 10_000n * UNIT);

type Row = { gas: string; hcu: number; hcuDepth: number };
const rows: Record<string, Row> = {};
async function measure(name: string, hash: Hex) {
  const r = await publicClient.waitForTransactionReceipt({ hash });
  if (r.status !== 'success') throw new Error(`${name} reverted`);
  const h = await fhevm.computeTransactionHCU(hash);
  rows[name] = { gas: String(r.gasUsed), hcu: h.globalHCU, hcuDepth: h.maxHCUDepth };
}

// Deployment gas (no FHE inside constructors, so mock gas ~ real gas for the same compiler settings).
const deployGas: Record<string, string> = {};
for (const [name, args] of [
  ['FeeVault', [sys.token.address]],
  ['ReviewCheckout', [sys.token.address, sys.identity.address, sys.vault.address, DEFAULT_PARAMS.feeBps]],
  ['ReviewBook', [sys.checkout.address, DEFAULT_PARAMS.cap, DEFAULT_PARAMS.minPayment]],
  ['ScorePublisher', [sys.book.address, sys.reputation.address, sys.identity.address, DEFAULT_PARAMS.minReal, BigInt(DEFAULT_PARAMS.publishEvery)]],
] as const) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { deploymentTransaction } = await viem.sendDeploymentTransaction(name as any, args as any);
  deployGas[name] = String((await publicClient.waitForTransactionReceipt({ hash: deploymentTransaction.hash })).gasUsed);
}

const p1 = await sys.pay(alice, agentId, 100n * UNIT);
await measure('pay (first payment of this payer to this agent)', p1.hash);
const p2 = await sys.pay(alice, agentId, 100n * UNIT);
await measure('pay (repeat payer)', p2.hash);
await measure('submitReview (payer first review: cap initialised)', await sys.review(alice, agentId, p1.receiptId, 4));
await measure('submitReview (repeat payer)', await sys.review(alice, agentId, p2.receiptId, 5));
for (const p of [bob, carol]) {
  const { receiptId } = await sys.pay(p, agentId, 40n * UNIT);
  await sys.review(p, agentId, receiptId, 3);
}

// 3 distinct real payers (alice, bob, carol) -> a real band is posted.
const req1 = await sys.requestPublish(agentId);
if (req1.band === 0) throw new Error('expected a posted band');
await measure('requestPublish', req1.hash);
await measure('finalizePublish (first post: giveFeedback)', await sys.finalize(agentId, req1.band, req1.proof));
for (const p of [dave, erin, grace]) {
  const { receiptId } = await sys.pay(p, agentId, 25n * UNIT);
  await sys.review(p, agentId, receiptId, 2);
}
const req2 = await sys.requestPublish(agentId);
await measure('finalizePublish (re-post: revokeFeedback + giveFeedback)', await sys.finalize(agentId, req2.band, req2.proof));

// Below MIN_REAL_REVIEWS: finalize only emits InsufficientData.
const agent2 = await sys.registerAgent(agentOwner);
for (const p of [alice, bob, frank]) {
  const { receiptId } = await sys.pay(p, agent2, 1n); // sub-minimum, not real
  await sys.review(p, agent2, receiptId, 5);
}
const req3 = await sys.requestPublish(agent2);
await measure('finalizePublish (band 0: InsufficientData, no post)', await sys.finalize(agent2, req3.band, req3.proof));

const out = {
  note:
    'Mock-mode numbers (Hardhat in-process FHEVM, cleartext backend, default solc profile without optimizer). HCU is exact for the operations used; gas is mock gas, not testnet gas.',
  generatedAt: new Date().toISOString(),
  params: Object.fromEntries(Object.entries(DEFAULT_PARAMS).map(([k, v]) => [k, String(v)])),
  hcuLimitsBscTestnet: { maxHCUPerTx: 20_000_000, maxHCUDepthPerTx: 5_000_000 },
  deployGas,
  calls: rows,
};
writeFileSync('docs/phase1-gas-mock.json', `${JSON.stringify(out, null, 2)}\n`);
console.log(JSON.stringify(out, null, 2));
