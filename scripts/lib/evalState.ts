// State of the Phase 2 testnet evaluation, kept in deployments/eval.json (public data only: addresses,
// tx hashes, the plain scenario inputs that define the ground truth; never keys). Every script resumes
// from it, so a run that stops half-way never repeats a transaction that already went through.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import { type Address, type Hash, formatEther, parseAbi } from 'viem';

import { ADDRESSES } from './config.js';
import { ROOT, type TxRecord, loadDeployments, publicClient, readArtifact } from './chain.js';

export const EVAL_FILE = path.join(ROOT, 'deployments', 'eval.json');

/** Deployer balance when Phase 2 started (docs/PHASE1_REPORT.md); the phase budget is 0.012 tBNB. */
export const PHASE2_START_BALANCE = 19_611_649_200_000_000n; // 0.0196116492 tBNB
export const PHASE2_BUDGET = 12_000_000_000_000_000n; // 0.012 tBNB

export type Payment = {
  amount: string; // token units (6 decimals)
  stars: number;
  receiptId?: string;
  payTx?: Hash;
  reviewTx?: Hash;
  rawTx?: Hash;
};
export type Customer = {
  name: string;
  address: Address;
  scenario: string;
  rawCopy: boolean;
  payments: Payment[];
  wrapTx?: Hash;
  fundTx?: Hash;
  sweepTx?: Hash;
};
export type Snapshot = {
  label: string;
  at: string;
  block: string;
  rawAverage: number | null;
  rawEntries: number;
  rawClients: number;
  publishedBand: number;
  reviewCount: number;
};
export type PublishRecord = {
  label: string;
  requestTx?: Hash;
  handle?: Hash;
  band?: number;
  finalizeTx?: Hash;
  outcome?: 'BandPublished' | 'InsufficientData';
};
export type EvalState = {
  agentId: string;
  customers: Record<string, Customer>;
  sybils: { name: string; address: Address; fundTx?: Hash; feedbackTx?: Hash }[];
  publishes: PublishRecord[];
  snapshots: Snapshot[];
  checks?: unknown;
  txs: TxRecord[];
};

export function loadEval(): EvalState {
  const d = loadDeployments();
  if (!d.demoAgent) throw new Error('no demo agent recorded');
  if (!existsSync(EVAL_FILE)) return { agentId: d.demoAgent.agentId, customers: {}, sybils: [], publishes: [], snapshots: [], txs: [] };
  return JSON.parse(readFileSync(EVAL_FILE, 'utf8')) as EvalState;
}

export function saveEval(s: EvalState) {
  writeFileSync(EVAL_FILE, `${JSON.stringify(s, null, 2)}\n`);
}

export const reputationAbi = parseAbi([
  'function getClients(uint256 agentId) view returns (address[])',
  'function getSummary(uint256 agentId, address[] clientAddresses, string tag1, string tag2) view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals)',
  'function giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)',
]);

/** Raw ERC-8004 score (registry getSummary over every client), our published band, our review count. */
export async function snapshot(label: string): Promise<Snapshot> {
  const d = loadDeployments();
  const agentId = BigInt(d.demoAgent!.agentId);
  const pub = d.product!.contracts.ScorePublisher!.address;
  const book = d.product!.contracts.ReviewBook!.address;
  // The public RPC is load-balanced and a node can lag a block or two: wait until it has seen the last
  // transaction we recorded, or a snapshot right after a publish can still show the old state.
  const ev = existsSync(EVAL_FILE) ? loadEval() : null;
  const minBlock = ev?.txs.reduce((m, t) => (BigInt(t.block) > m ? BigInt(t.block) : m), 0n) ?? 0n;
  let block = await publicClient.getBlockNumber({ cacheTime: 0 });
  for (let i = 0; i < 30 && block <= minBlock; i++) {
    await new Promise((r) => setTimeout(r, 2_000));
    block = await publicClient.getBlockNumber({ cacheTime: 0 });
  }
  const clients = await publicClient.readContract({ address: ADDRESSES.reputationRegistry, abi: reputationAbi, functionName: 'getClients', args: [agentId], blockNumber: block });
  let rawAverage: number | null = null;
  let rawEntries = 0;
  if (clients.length > 0) {
    const [count, value, decimals] = await publicClient.readContract({
      address: ADDRESSES.reputationRegistry,
      abi: reputationAbi,
      functionName: 'getSummary',
      args: [agentId, clients, '', ''],
      blockNumber: block,
    });
    rawEntries = Number(count);
    rawAverage = count > 0n ? Number(value) / 10 ** decimals : null;
  }
  const publishedBand = (await publicClient.readContract({
    address: pub,
    abi: readArtifact('ScorePublisher.sol', 'ScorePublisher').abi,
    functionName: 'publishedBand',
    args: [agentId],
    blockNumber: block,
  })) as number;
  const reviewCount = (await publicClient.readContract({
    address: book,
    abi: readArtifact('ReviewBook.sol', 'ReviewBook').abi,
    functionName: 'reviewCount',
    args: [agentId],
    blockNumber: block,
  })) as bigint;
  return {
    label,
    at: new Date().toISOString(),
    block: block.toString(),
    rawAverage,
    rawEntries,
    rawClients: clients.length,
    publishedBand: Number(publishedBand),
    reviewCount: Number(reviewCount),
  };
}

export function printSnapshot(s: Snapshot) {
  console.log(
    `  [${s.label}] raw ERC-8004 average ${s.rawAverage === null ? 'none' : s.rawAverage.toFixed(2)} (${s.rawEntries} entries, ${s.rawClients} clients); ` +
      `published band ${s.publishedBand}; reviews ${s.reviewCount}`,
  );
}

/** Spent so far this phase = start balance minus the deployer's balance now (generated wallets are swept back). */
export async function budgetLine(deployer: Address) {
  const balance = await publicClient.getBalance({ address: deployer });
  const spent = PHASE2_START_BALANCE - balance;
  return {
    balance,
    spent,
    left: PHASE2_BUDGET - spent,
    text: `Phase 2 spent so far ${formatEther(spent)} of ${formatEther(PHASE2_BUDGET)} tBNB budget (${formatEther(PHASE2_BUDGET - spent)} left); deployer balance ${formatEther(balance)} tBNB`,
  };
}

/** Median gasUsed of recorded transactions whose label contains `kind`, or the fallback if none yet. */
export function measuredGas(s: EvalState, kind: string, fallback: bigint): { gas: bigint; note: string } {
  const xs = s.txs.filter((t) => t.label.includes(kind) && t.status === 'success').map((t) => BigInt(t.gasUsed));
  if (xs.length === 0) return { gas: fallback, note: 'upper estimate' };
  xs.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const max = xs[xs.length - 1];
  return { gas: max, note: `highest of ${xs.length} measured` };
}
