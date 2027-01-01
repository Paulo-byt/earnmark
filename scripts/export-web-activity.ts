// Writes web/src/generated/activity.ts: the featured agent's real on-chain activity for the landing page's live feed,
// plus a score snapshot used as the "last known" value before the browser's own chain read returns. When the Phase 5
// demo story exists, also writes web/src/generated/story.ts: its recorded beat results for the "Two scores" headline.
//
// Sources:
//   1. The featured agent's run record: deployments/demo-story.json (Phase 5 demo story, agent 3534) when it exists,
//      otherwise deployments/eval.json (Phase 2 evaluation, agent 3524). Every payment, review, unpaid raw post,
//      refused review attempt and publish, with tx hashes.
//   2. A log scan from the end of that record to the chain head (publicnode allows eth_getLogs in 5,000-block
//      chunks; the default public RPC refuses logs), to pick up anything done since, e.g. app users' payments.
//
// Public facts only: wallet, receipt id, tx hash, block time, published band. Never an amount or a star rating of a
// single review (the run records keep those for our own test wallets; they stay out of the web app on purpose). The
// story file carries only totals the demo itself announces (what the whale spent, the 1,000 cap).
//
//   npm run export-web-activity
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createPublicClient, http, parseAbiItem, type Address, type Hex } from 'viem';
import { bscTestnet } from 'viem/chains';

import { ADDRESSES, DEFAULT_RPC_URL } from './lib/config.js';
import { Abort, ROOT, loadDeployments, main } from './lib/chain.js';

const LOG_RPC = 'https://bsc-testnet-rpc.publicnode.com';
const CHUNK = 5_000n;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Row =
  | { kind: 'review'; who: Address; receiptId: number; reviewed: boolean; payTx: Hex | null; reviewTx: Hex | null; at: string | null; block: number }
  | { kind: 'unpaid'; who: Address; tx: Hex; at: string; block: number }
  | { kind: 'refused'; who: Address; receiptId: number; reason: 'not-payer' | 'unknown-receipt'; tx: Hex; at: string; block: number }
  | { kind: 'publish'; band: number; tx: Hex; at: string; block: number };

type TxInfo = { hash: Hex; block: string; at: string };
type EvalJson = {
  agentId: string;
  customers: Record<string, { address: Address; payments: { payTx: Hex; receiptId: string; reviewTx?: Hex }[] }>;
  sybils: { address: Address; feedbackTx: Hex }[];
  publishes: { finalizeTx: Hex; band: number; outcome: string }[];
  txs: TxInfo[];
};
type StoryJson = {
  agentId: string;
  agentName: string;
  customers: Record<string, { name: string; address: Address; payments: { amount: string; payTx: Hex; receiptId: string; reviewTx?: Hex }[] }>;
  fakes: Record<string, { name: string; address: Address; rawTx?: Hex }>;
  attempts: { wallet: string; receiptId: string; expectError: string; simulatedError?: string; tx?: Hex; status?: string }[];
  publishAfterFakes?: string;
  publishes: { beat: string; finalizeTx?: Hex; band?: number; outcome?: string }[];
  snapshots: { label: string; block: string; rawAverage: number | null; rawEntries: number; publishedBand: number; reviewCount: number; matches?: boolean }[];
  txs: TxInfo[];
};

await main(async () => {
  const d = loadDeployments();
  const p = d.product;
  if (!p?.contracts.ReviewCheckout || !p.contracts.ReviewBook || !p.contracts.ScorePublisher) throw new Abort('product contracts missing.');
  if (!d.demoAgent) throw new Abort('no demo agent recorded.');
  const checkout = p.contracts.ReviewCheckout.address as Address;
  const reviewBook = p.contracts.ReviewBook.address as Address;
  const publisher = p.contracts.ScorePublisher.address as Address;

  const storyFile = path.join(ROOT, 'deployments', 'demo-story.json');
  const story = existsSync(storyFile) ? (JSON.parse(readFileSync(storyFile, 'utf8')) as StoryJson) : null;
  const useStory = !!story?.agentId;
  const ev = useStory ? null : (JSON.parse(readFileSync(path.join(ROOT, 'deployments', 'eval.json'), 'utf8')) as EvalJson);
  const agentId = BigInt(useStory ? story!.agentId : d.demoAgent.agentId);
  if (ev && BigInt(ev.agentId) !== agentId) throw new Abort('eval.json is for a different agent.');
  const recordTxs = (useStory ? story!.txs : ev!.txs) as TxInfo[];
  const txInfo = new Map(recordTxs.map((t) => [t.hash.toLowerCase(), { at: t.at, block: Number(t.block) }]));
  const info = (h: Hex) => {
    const i = txInfo.get(h.toLowerCase());
    if (!i) throw new Abort(`tx ${h} is not in the run record's txs.`);
    return i;
  };

  const rows: Row[] = [];
  const customers = Object.values(useStory ? story!.customers : ev!.customers);
  for (const c of customers) {
    for (const pay of c.payments) {
      const at = info(pay.reviewTx ?? pay.payTx);
      rows.push({ kind: 'review', who: c.address, receiptId: Number(pay.receiptId), reviewed: !!pay.reviewTx, payTx: pay.payTx, reviewTx: pay.reviewTx ?? null, ...at });
    }
  }
  if (useStory) {
    const s = story!;
    for (const a of s.attempts) {
      if (!a.tx || a.status !== 'reverted') continue;
      rows.push({ kind: 'refused', who: s.fakes[a.wallet].address, receiptId: Number(a.receiptId), reason: a.expectError === 'NotReceiptPayer' ? 'not-payer' : 'unknown-receipt', tx: a.tx, ...info(a.tx) });
    }
    for (const f of Object.values(s.fakes)) if (f.rawTx) rows.push({ kind: 'unpaid', who: f.address, tx: f.rawTx, ...info(f.rawTx) });
    for (const pub of s.publishes) if (pub.outcome === 'BandPublished' && pub.finalizeTx) rows.push({ kind: 'publish', band: pub.band!, tx: pub.finalizeTx, ...info(pub.finalizeTx) });
  } else {
    for (const s of ev!.sybils) rows.push({ kind: 'unpaid', who: s.address, tx: s.feedbackTx, ...info(s.feedbackTx) });
    for (const pub of ev!.publishes) if (pub.outcome === 'BandPublished') rows.push({ kind: 'publish', band: pub.band, tx: pub.finalizeTx, ...info(pub.finalizeTx) });
  }
  if (useStory) writeStory(story!, BigInt(p.params.cap));

  // ---- scan for anything after the run record ----
  const logs = createPublicClient({ chain: bscTestnet, transport: http(LOG_RPC, { timeout: 30_000, retryCount: 3, retryDelay: 1_000 }) });
  const evalEnd = BigInt(Math.max(...recordTxs.map((t) => Number(t.block))));
  const head = await logs.getBlockNumber();
  const paidEv = parseAbiItem('event Paid(uint256 indexed receiptId, uint256 indexed agentId, address indexed payer, address payout)');
  const reviewEv = parseAbiItem('event ReviewSubmitted(uint256 indexed agentId, uint256 indexed receiptId)');
  const bandEv = parseAbiItem('event BandPublished(uint256 indexed agentId, uint8 band, uint64 feedbackIndex, uint64 revokedIndex)');
  const feedbackEv = parseAbiItem(
    'event NewFeedback(uint256 indexed agentId, address indexed clientAddress, uint64 feedbackIndex, int128 value, uint8 valueDecimals, string indexed indexedTag1, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)',
  );

  const ranges: [bigint, bigint][] = [];
  // publicnode keeps only about the last 50,000 blocks of logs; older blocks are covered by contract reads below.
  const LOG_WINDOW = 48_000n;
  const scanFrom = evalEnd + 1n > head - LOG_WINDOW ? evalEnd + 1n : head - LOG_WINDOW;
  if (scanFrom > evalEnd + 1n) console.log(`blocks ${evalEnd + 1n}..${scanFrom - 1n} are older than the RPC's log window: covered by getReceipt reads, without tx hashes`);
  for (let from = scanFrom; from <= head; from += CHUNK) ranges.push([from, from + CHUNK - 1n > head ? head : from + CHUNK - 1n]);
  console.log(`scanning blocks ${scanFrom}..${head} in ${ranges.length} chunks on ${LOG_RPC}`);

  type Found = { paid: { receiptId: bigint; payer: Address; tx: Hex; block: bigint }[]; reviews: Map<bigint, { tx: Hex; block: bigint }>; bands: { band: number; tx: Hex; block: bigint }[]; feedback: { client: Address; tx: Hex; block: bigint }[] };
  const found: Found = { paid: [], reviews: new Map(), bands: [], feedback: [] };
  const scan = async ([fromBlock, toBlock]: [bigint, bigint]) => {
    for (let attempt = 0; ; attempt++) {
      try {
        // One query at a time: publicnode rejects bursts.
        const a = await logs.getLogs({ address: checkout, event: paidEv, args: { agentId }, fromBlock, toBlock });
        const b = await logs.getLogs({ address: reviewBook, event: reviewEv, args: { agentId }, fromBlock, toBlock });
        const c = await logs.getLogs({ address: publisher, event: bandEv, args: { agentId }, fromBlock, toBlock });
        const f = await logs.getLogs({ address: ADDRESSES.reputationRegistry as Address, event: feedbackEv, args: { agentId }, fromBlock, toBlock });
        for (const l of a) found.paid.push({ receiptId: l.args.receiptId!, payer: l.args.payer!, tx: l.transactionHash, block: l.blockNumber });
        for (const l of b) found.reviews.set(l.args.receiptId!, { tx: l.transactionHash, block: l.blockNumber });
        for (const l of c) found.bands.push({ band: Number(l.args.band), tx: l.transactionHash, block: l.blockNumber });
        for (const l of f) found.feedback.push({ client: l.args.clientAddress!, tx: l.transactionHash, block: l.blockNumber });
        return;
      } catch (e) {
        if (attempt >= 4) throw e;
        await sleep(1_500 * (attempt + 1));
      }
    }
  };
  for (let i = 0; i < ranges.length; i++) {
    await scan(ranges[i]);
    if (i % 10 === 9) process.stdout.write(`  ${i + 1}/${ranges.length}\n`);
  }

  const times = new Map<bigint, string>();
  const timeOf = async (block: bigint) => {
    if (!times.has(block)) times.set(block, new Date(Number((await logs.getBlock({ blockNumber: block })).timestamp) * 1000).toISOString());
    return times.get(block)!;
  };
  const payers = new Set(customers.map((c) => c.address.toLowerCase()));
  for (const pd of found.paid) {
    payers.add(pd.payer.toLowerCase());
    const rv = found.reviews.get(pd.receiptId);
    const block = rv?.block ?? pd.block;
    rows.push({ kind: 'review', who: pd.payer, receiptId: Number(pd.receiptId), reviewed: !!rv, payTx: pd.tx, reviewTx: rv?.tx ?? null, at: await timeOf(block), block: Number(block) });
  }
  for (const b of found.bands) rows.push({ kind: 'publish', band: b.band, tx: b.tx, at: await timeOf(b.block), block: Number(b.block) });
  for (const f of found.feedback) {
    const c = f.client.toLowerCase();
    if (c === publisher.toLowerCase() || payers.has(c)) continue; // our own band entry, or a paying customer's raw copy
    rows.push({ kind: 'unpaid', who: f.client, tx: f.tx, at: await timeOf(f.block), block: Number(f.block) });
  }
  // Receipts for this agent that neither eval.json nor the log window covers (state reads: payer and used only).
  const pub0 = createPublicClient({ chain: bscTestnet, transport: http(DEFAULT_RPC_URL, { timeout: 30_000, retryCount: 3 }) });
  const rcAbi = [parseAbiItem('function receiptCount() view returns (uint256)'), parseAbiItem('function getReceipt(uint256 receiptId) view returns (address payer, uint256 agentId, bytes32 amount, bool used)')] as const;
  const known = new Set(rows.filter((r) => r.kind === 'review').map((r) => (r as { receiptId: number }).receiptId));
  const total = Number(await pub0.readContract({ address: checkout, abi: rcAbi, functionName: 'receiptCount' }));
  for (let id = 1; id <= total; id++) {
    if (known.has(id)) continue;
    const [payer, rAgent, , used] = await pub0.readContract({ address: checkout, abi: rcAbi, functionName: 'getReceipt', args: [BigInt(id)] });
    if (rAgent !== agentId) continue;
    payers.add(payer.toLowerCase());
    rows.push({ kind: 'review', who: payer, receiptId: id, reviewed: used, payTx: null, reviewTx: null, at: null, block: Number(scanFrom) - 1 });
    console.log(`receipt #${id}: from state reads (payer ${payer}, used ${used}); no tx hash`);
  }
  rows.sort((x, y) => x.block - y.block || ((x as { receiptId?: number }).receiptId ?? 0) - ((y as { receiptId?: number }).receiptId ?? 0));

  // ---- score snapshot (the "last known" value shown before the browser's live read returns) ----
  const pub = createPublicClient({ chain: bscTestnet, transport: http(DEFAULT_RPC_URL, { timeout: 30_000, retryCount: 3 }) });
  const repAbi = [
    parseAbiItem('function getClients(uint256 agentId) view returns (address[])'),
    parseAbiItem('function getSummary(uint256 agentId, address[] clientAddresses, string tag1, string tag2) view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals)'),
  ] as const;
  const clients = await pub.readContract({ address: ADDRESSES.reputationRegistry as Address, abi: repAbi, functionName: 'getClients', args: [agentId] });
  const [count, value, decimals] = await pub.readContract({ address: ADDRESSES.reputationRegistry as Address, abi: repAbi, functionName: 'getSummary', args: [agentId, clients, '', ''] });
  const band = await pub.readContract({ address: publisher, abi: [parseAbiItem('function publishedBand(uint256) view returns (uint8)')], functionName: 'publishedBand', args: [agentId] });
  const snapshot = { rawAvg: count > 0n ? Number(value) / 10 ** decimals : null, rawCount: Number(count), rawClients: clients.length, band: Number(band), at: new Date().toISOString() };

  const out = `// GENERATED by scripts/export-web-activity.ts (npm run export-web-activity). Do not edit by hand.
// Real on-chain activity for agent ${agentId} on BSC testnet (${useStory ? 'Phase 5 demo story: docs/demo/DEMO_RUN.md' : 'Phase 2 evaluation'}). Public facts only: no amounts, no ratings.

export type ActivityRow =
  | { kind: 'review'; who: \`0x\${string}\`; receiptId: number; reviewed: boolean; payTx: \`0x\${string}\` | null; reviewTx: \`0x\${string}\` | null; at: string | null; block: number }
  | { kind: 'unpaid'; who: \`0x\${string}\`; tx: \`0x\${string}\`; at: string; block: number }
  | { kind: 'refused'; who: \`0x\${string}\`; receiptId: number; reason: 'not-payer' | 'unknown-receipt'; tx: \`0x\${string}\`; at: string; block: number }
  | { kind: 'publish'; band: number; tx: \`0x\${string}\`; at: string; block: number };

export const ACTIVITY_META = ${JSON.stringify({ exportedAt: new Date().toISOString(), scannedToBlock: Number(head) })} as const;

/** Score as read when this file was generated. Shown only until the browser's own chain read returns. */
export const SCORE_SNAPSHOT = ${JSON.stringify(snapshot)} as const;

export const ACTIVITY: ActivityRow[] = ${JSON.stringify(rows, null, 1)};
`;
  const file = path.join(ROOT, 'web', 'src', 'generated', 'activity.ts');
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, out);
  const k = (kind: Row['kind']) => rows.filter((r) => r.kind === kind).length;
  console.log(`wrote ${path.relative(ROOT, file)}: ${k('review')} reviews/payments, ${k('refused')} refused review attempts, ${k('unpaid')} unpaid raw posts, ${k('publish')} publishes; snapshot ${JSON.stringify(snapshot)}`);
});

/** web/src/generated/story.ts: the demo story's recorded results, read from the chain after each beat (DEMO_RUN.md). */
function writeStory(s: StoryJson, capUnits: bigint) {
  const snap = (prefix: string) => {
    const x = s.snapshots.find((y) => y.label.startsWith(prefix));
    if (!x || !x.matches) throw new Abort(`demo story: snapshot "${prefix}" missing or not matching the plan.`);
    return x;
  };
  const b1 = snap('after beat 1');
  const b3 = snap('after beat 3');
  const b4 = snap('after beat 4');
  const sim = JSON.parse(readFileSync(path.join(ROOT, 'docs', 'demo', 'demo-sim.json'), 'utf8')) as { bandBeat4WithoutCap: number };
  const whale = Object.values(s.customers).find((c) => c.name === 'demo-whale')!;
  const spent = whale.payments.reduce((a, x) => a + BigInt(x.amount), 0n);
  const fakeRaw = Object.values(s.fakes).flatMap((f) => (f.rawTx ? [f.rawTx] : []));
  const at = (h: Hex) => s.txs.find((t) => t.hash.toLowerCase() === h.toLowerCase())!.at;
  const pub = (beat: string) => s.publishes.find((x) => x.beat === beat)!.finalizeTx!;
  const data = {
    agentId: s.agentId,
    agentName: s.agentName,
    date: new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(s.txs[0].at)),
    runDoc: 'https://github.com/Paulo-byt/earnmark/blob/main/docs/demo/DEMO_RUN.md',
    beat1: { rawAverage: b1.rawAverage, band: b1.publishedBand, block: Number(b1.block), publishTx: pub('beat 1') },
    beat2: { refused: s.attempts.filter((a) => a.status === 'reverted').map((a) => ({ error: a.simulatedError, tx: a.tx })) },
    beat3: { unpaid: fakeRaw.length, stars: 5, rawBefore: b1.rawAverage, rawAfter: b3.rawAverage, band: b3.publishedBand, block: Number(b3.block), txs: fakeRaw, firstAt: at(fakeRaw[0]), lastAt: at(fakeRaw[fakeRaw.length - 1]) },
    beat4: { spentCusdc: Number(spent), countedCusdc: Number((spent * 1_000_000n < capUnits ? spent * 1_000_000n : capUnits) / 1_000_000n), bandBefore: b3.publishedBand, bandAfter: b4.publishedBand, bandWithoutCap: sim.bandBeat4WithoutCap, rawAfter: b4.rawAverage, block: Number(b4.block), publishTx: pub('beat 4') },
  };
  const out = `// GENERATED by scripts/export-web-activity.ts from deployments/demo-story.json. Do not edit by hand.
// The Phase 5 demo story on agent ${s.agentId}, as read from BSC testnet after each beat (docs/demo/DEMO_RUN.md).
// The customers are demo wallets run by the Earnmark author. Totals only: no single review's amount or stars.

export const STORY = ${JSON.stringify(data, null, 1)} as const;
`;
  const file = path.join(ROOT, 'web', 'src', 'generated', 'story.ts');
  writeFileSync(file, out);
  console.log(`wrote ${path.relative(ROOT, file)}: beat 3 raw ${data.beat3.rawBefore} -> ${data.beat3.rawAfter}, band ${data.beat3.band}; whale ${data.beat4.spentCusdc} spent, ${data.beat4.countedCusdc} counted, band ${data.beat4.bandBefore} -> ${data.beat4.bandAfter}`);
}
