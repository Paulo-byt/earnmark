// Runs the Phase 5 demo story (docs/demo/DEMO_PLAN.md, inputs in scripts/bsc/demo-plan.ts) on BSC testnet, on a NEW
// ERC-8004 agent. Beat by beat, each beat checked against the expected results of the local simulation
// (docs/demo/demo-sim.json): any difference stops the run. State after every transaction goes to
// deployments/demo-story.json (public data only), so a re-run continues where it stopped.
//
// Stop rules: the dry run aborts if its estimate is more than 10% above the approved plan; the real run aborts as
// soon as what it has spent passes the plan plus 10%.
// Throwaway wallets: keys only in .keys/demo-wallets.json (git-ignored), deleted at the end after the sweeps.
//
//   npm run bsc:demo-story            # dry run: prints the batch and its cost, sends nothing
//   npm run bsc:demo-story -- --yes   # sends
//   npm run bsc:demo-story -- --report  # rewrites docs/demo/DEMO_RUN.md from the state file, sends nothing
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import {
  type Abi,
  type Address,
  BaseError,
  ContractFunctionRevertedError,
  type Hash,
  decodeEventLog,
  encodeAbiParameters,
  formatEther,
  formatGwei,
  hexToBigInt,
  parseAbi,
  parseGwei,
  parseUnits,
} from 'viem';
import type { PrivateKeyAccount } from 'viem/accounts';

import { ADDRESSES, CHAIN_ID, addrLink, txLink } from '../lib/config.js';
import {
  Abort,
  DRY_RUN,
  ROOT,
  type TxRecord,
  loadAccount,
  loadDeployments,
  main,
  preflight,
  publicClient,
  readArtifact,
  sendCall,
  sendValue,
  waitAndRecord,
  walletClientFor,
} from '../lib/chain.js';
import { reputationAbi } from '../lib/evalState.js';
import { wallet } from '../lib/wallets.js';
import { encryptU64, encryptU8, makeSdk, publicDecrypt } from '../lib/zama.js';
import { FAKES, FAKE_ATTEMPTS, FAKE_RAW_STARS, HONEST, MADE_UP_RECEIPT, STORY_AGENT, type StoryCustomer, WHALE } from './demo-plan.js';

const STATE_FILE = path.join(ROOT, 'deployments', 'demo-story.json');
const KEYS = path.join(ROOT, '.keys', 'demo-wallets.json');
const SIM = path.join(ROOT, 'docs', 'demo', 'demo-sim.json');
const RUN_MD = path.join(ROOT, 'docs', 'demo', 'DEMO_RUN.md');
const REG_FILE = path.join(ROOT, 'docs', 'demo', 'wren-agent-registration.json');
const REPORT_ONLY = process.argv.includes('--report');

// The approved plan (DEMO_PLAN.md): 53 transactions, 25,484,000 gas at 0.1 gwei.
const PLAN_GAS = 25_484_000n;
const PLAN_TBNB = PLAN_GAS * parseGwei('0.1');
const OVER = 110n; // percent
// Highest measured gas on testnet so far (deployments/eval.json), rounded up: the plan's per-step numbers.
const G = { register: 650_000n, mint: 53_000n, approve: 47_000n, wrap: 387_000n, pay: 1_795_000n, review: 1_050_000n, raw: 190_000n, fail: 150_000n, publish: 1_600_000n, send: 21_000n };

const USDC = parseAbi(['function mint(address to, uint256 amount)', 'function approve(address spender, uint256 amount) returns (bool)', 'function allowance(address owner, address spender) view returns (uint256)', 'function balanceOf(address) view returns (uint256)']);
const CUSDC = parseAbi(['function wrap(address to, uint256 amount) returns (bytes32)', 'function confidentialTransferAndCall(address to, bytes32 encryptedAmount, bytes inputProof, bytes data) returns (bytes32)']);
const IDENTITY = parseAbi(['function register(string agentURI) returns (uint256 agentId)', 'function ownerOf(uint256 tokenId) view returns (address)', 'event Registered(uint256 indexed agentId, string agentURI, address indexed owner)']);
const LAST_ID_SLOT = '0xa040f782729de4970518741823ec1276cbcd41a0c7493f62d173341566a04e00';

type Pay = { amount: string; stars: number; receiptId?: string; payTx?: Hash; reviewTx?: Hash; rawTx?: Hash };
type Cust = { name: string; address: Address; payments: Pay[]; wrapTx?: Hash; fundTx?: Hash; sweepTx?: Hash | 'nothing' };
type Fake = { name: string; address: Address; fundTx?: Hash; rawTx?: Hash; sweepTx?: Hash | 'nothing' };
type Attempt = { wallet: string; receipt: string; receiptId: string; expectError: string; simulatedError?: string; tx?: Hash; status?: string; gasUsed?: string };
type Snap = { label: string; block: string; rawAverage: number | null; rawEntries: number; publishedBand: number; reviewCount: number; expected?: { rawAverage: number | null; publishedBand: number; reviewCount: number }; matches?: boolean };
type Publish = { beat: string; requestTx?: Hash; handle?: Hash; band?: number; finalizeTx?: Hash; outcome?: string };
type State = {
  agentId?: string;
  agentName: string;
  registerTx?: Hash;
  setup: { mintTx?: Hash; approveTx?: Hash };
  customers: Record<string, Cust>;
  fakes: Record<string, Fake>;
  attempts: Attempt[];
  publishAfterFakes?: string;
  publishes: Publish[];
  snapshots: Snap[];
  startBalance?: string;
  endBalance?: string;
  keysDeleted?: boolean;
  txs: TxRecord[];
};

const loadState = (): State =>
  existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : { agentName: STORY_AGENT.name, setup: {}, customers: {}, fakes: {}, attempts: [], publishes: [], snapshots: [], txs: [] };
const u = (a: string) => parseUnits(a, 6);
const spentSoFar = (s: State) => s.txs.reduce((a, t) => a + parseGwei(t.gasPriceGwei) * BigInt(t.gasUsed), 0n);
const walletOf = (name: string) => wallet(name, KEYS);

function errorName(e: unknown) {
  const r = e instanceof BaseError ? (e.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null) : null;
  return r?.data?.errorName ?? r?.reason ?? ((e as { shortMessage?: string }).shortMessage ?? String(e)).split('\n')[0].slice(0, 200);
}

await main(async () => {
  const s = loadState();
  const save = () => writeFileSync(STATE_FILE, `${JSON.stringify(s, null, 2)}\n`);
  if (REPORT_ONLY) return writeReport(s);

  const d = loadDeployments();
  const checkout = d.product!.contracts.ReviewCheckout!.address;
  const book = d.product!.contracts.ReviewBook!.address;
  const pub = d.product!.contracts.ScorePublisher!.address;
  const checkoutAbi = readArtifact('ReviewCheckout.sol', 'ReviewCheckout').abi;
  // ReviewBook calls the checkout to consume a receipt; the checkout's errors bubble up, so decode with both.
  const bookAbi = [...readArtifact('ReviewBook.sol', 'ReviewBook').abi, ...checkoutAbi.filter((x) => x.type === 'error')] as Abi;
  const pubAbi = readArtifact('ScorePublisher.sol', 'ScorePublisher').abi;
  const sim = JSON.parse(readFileSync(SIM, 'utf8')) as { snapshots: { label: string; rawAverage: number | null; publishedBand: number; reviewCount: number }[] };
  const expected = (prefix: string) => sim.snapshots.find((x) => x.label.startsWith(prefix))!;
  const deployer = loadAccount();
  const me = deployer.address;
  const gasPrice = await publicClient.getGasPrice();

  // ---- the wallets (created on first use, in the throwaway key file) ----------------------------------
  const mkCust = (c: StoryCustomer) => (s.customers[c.name] ??= { name: c.name, address: walletOf(c.name).address, payments: c.payments.map((p) => ({ ...p })) });
  HONEST.forEach(mkCust);
  mkCust(WHALE);
  for (const f of FAKES) s.fakes[f] ??= { name: f, address: walletOf(f).address };
  save();

  // ---- dry run / plan check ----------------------------------------------------------------------------
  let registerGas = G.register;
  if (!s.agentId) {
    const next = hexToBigInt((await publicClient.getStorageAt({ address: ADDRESSES.identityRegistry, slot: LAST_ID_SLOT })) ?? '0x0');
    registerGas = await publicClient.estimateContractGas({ address: ADDRESSES.identityRegistry, abi: IDENTITY, functionName: 'register', args: [agentUri(next)], account: me });
    console.log(`Next agentId: ${next} (plan expects 3534)`);
  }
  const perCustomer = (c: StoryCustomer) => G.wrap + 2n * G.send + BigInt(c.payments.length) * (G.pay + G.review + G.raw);
  const parts: [string, number, bigint][] = [
    ['setup: register, mint, approve', 3, registerGas + G.mint + G.approve],
    ['beat 1: 3 honest customers + publish', 20, HONEST.reduce((a, c) => a + perCustomer(c), 0n) + G.publish],
    ['beat 2: 2 funds + 2 failing reviews', 4, 2n * G.send + 2n * G.fail],
    ['beat 3: 4 funds + 6 raw 5-star feedbacks + 2 sweeps', 12, 4n * G.send + 6n * G.raw + 2n * G.send],
    ['beat 4: whale + publish', 14, perCustomer(WHALE) + G.publish],
  ];
  const pf = await preflight(me, parts.map(([name, n, gas]) => ({ name: `${name} (${n} tx)`, gas })));
  const planLimit = (PLAN_TBNB * OVER) / 100n;
  console.log(`Plan: 53 transactions, ${formatEther(PLAN_TBNB)} tBNB. This estimate: ${parts.reduce((a, p) => a + p[1], 0)} transactions, ${formatEther(pf.total)} tBNB.`);
  if (pf.total > planLimit) throw new Abort(`estimate ${formatEther(pf.total)} tBNB is more than 10% above the plan (${formatEther(PLAN_TBNB)}). Not sending.`);
  if (DRY_RUN) {
    console.log('\nWithin the plan. Not sent. Re-run with --yes after approval.');
    return;
  }
  s.startBalance ??= formatEther(pf.balance);
  save();

  const guard = () => {
    const spent = spentSoFar(s);
    if (spent > planLimit) throw new Abort(`spent ${formatEther(spent)} tBNB, more than the plan plus 10% (${formatEther(planLimit)}). Stopping.`);
  };
  const call = async (label: string, acct: PrivateKeyAccount, c: Parameters<typeof sendCall>[3]) => {
    const r = await sendCall(s, label, acct, c, save);
    guard();
    return r;
  };
  const value = async (label: string, acct: PrivateKeyAccount, to: Address, v: bigint, gp?: bigint) => {
    const r = await sendValue(s, label, acct, to, v, save, gp);
    guard();
    return r;
  };
  const check = async (label: string, prefix: string) => {
    const snap = await snapshot(label, BigInt(s.agentId!), pub, pubAbi, book, bookAbi, s);
    const e = expected(prefix);
    snap.expected = { rawAverage: e.rawAverage, publishedBand: e.publishedBand, reviewCount: e.reviewCount };
    snap.matches = snap.publishedBand === e.publishedBand && snap.reviewCount === e.reviewCount && Math.abs((snap.rawAverage ?? -1) - (e.rawAverage ?? -1)) < 0.005;
    s.snapshots = s.snapshots.filter((x) => x.label !== label);
    s.snapshots.push(snap);
    save();
    console.log(`  [${label}] raw ${snap.rawAverage} (${snap.rawEntries} entries), band ${snap.publishedBand}, reviews ${snap.reviewCount}; expected raw ${e.rawAverage}, band ${e.publishedBand}, reviews ${e.reviewCount}: ${snap.matches ? 'MATCH' : 'DIFFERENT'}`);
    if (!snap.matches) throw new Abort(`${label}: the chain differs from the plan. Stopping before the next beat.`);
  };
  const sweep = async (name: string) => {
    const acct = walletOf(name);
    const rec = s.customers[name] ?? s.fakes[name];
    if (rec.sweepTx) return;
    const funded = (await publicClient.getTransaction({ hash: rec.fundTx! })).value;
    // The public RPC is load-balanced and can report a stale balance; the true balance is what was funded minus
    // the gas of this wallet's own recorded transactions.
    const own = s.txs.filter((t) => t.label.startsWith(`${name}:`));
    const expectedBal = funded - own.reduce((a, t) => a + BigInt(t.gasUsed) * parseGwei(t.gasPriceGwei), 0n);
    const latest = await publicClient.getBalance({ address: acct.address });
    const bal = latest < expectedBal ? latest : expectedBal;
    const gp = await publicClient.getGasPrice();
    const keep = G.send * gp;
    if (bal <= keep * 2n) {
      rec.sweepTx = 'nothing';
      save();
      console.log(`  ${name}: ${formatEther(bal)} tBNB left, less than two sweeps' gas; left in place`);
      return;
    }
    rec.sweepTx = (await value(`${name}: sweep leftover tBNB back`, acct, me, bal - keep, gp)).transactionHash;
    save();
  };
  const publish = async (beat: string) => {
    let rec = s.publishes.find((p) => p.beat === beat);
    if (rec?.finalizeTx) return;
    if (!rec) s.publishes.push((rec = { beat }));
    const agentId = BigInt(s.agentId!);
    let handle = (await publicClient.readContract({ address: pub, abi: pubAbi, functionName: 'pendingBandOf', args: [agentId] })) as Hash;
    if (/^0x0*$/.test(handle)) {
      rec.requestTx = (await call(`${beat}: requestPublish`, deployer, { address: pub, abi: pubAbi, functionName: 'requestPublish', args: [agentId] })).transactionHash;
      handle = (await publicClient.readContract({ address: pub, abi: pubAbi, functionName: 'pendingBandOf', args: [agentId] })) as Hash;
    }
    rec.handle = handle;
    save();
    const sdk = makeSdk(deployer);
    try {
      console.log('  public decryption of the band via the Zama relayer ...');
      const { value: band, proof } = await publicDecrypt(sdk, handle);
      rec.band = Number(band);
      save();
      const r = await call(`${beat}: finalizePublish (band ${rec.band})`, deployer, { address: pub, abi: pubAbi, functionName: 'finalizePublish', args: [agentId, rec.band, proof] });
      rec.finalizeTx = r.transactionHash;
      for (const l of r.logs.filter((x) => x.address.toLowerCase() === pub.toLowerCase())) {
        try {
          const ev = decodeEventLog({ abi: pubAbi, data: l.data, topics: l.topics });
          if (ev.eventName === 'BandPublished' || ev.eventName === 'InsufficientData') rec.outcome = ev.eventName;
        } catch {
          /* not ours */
        }
      }
      save();
    } finally {
      sdk.terminate();
    }
  };
  const rawFeedback = (agentId: bigint, stars: number) =>
    ({ address: ADDRESSES.reputationRegistry, abi: reputationAbi, functionName: 'giveFeedback', args: [agentId, BigInt(stars * 100), 2, 'stars', '', '', '', `0x${'0'.repeat(64)}`] }) as const;

  // ==== setup ============================================================================================
  if (!s.agentId) {
    const next = hexToBigInt((await publicClient.getStorageAt({ address: ADDRESSES.identityRegistry, slot: LAST_ID_SLOT })) ?? '0x0');
    const r = await call(`setup: register "${STORY_AGENT.name}"`, deployer, { address: ADDRESSES.identityRegistry, abi: IDENTITY, functionName: 'register', args: [agentUri(next)] });
    const ev = r.logs
      .filter((l) => l.address.toLowerCase() === ADDRESSES.identityRegistry.toLowerCase())
      .map((l) => {
        try {
          return decodeEventLog({ abi: IDENTITY, ...l });
        } catch {
          return undefined;
        }
      })
      .find((e) => e?.eventName === 'Registered');
    if (!ev || ev.eventName !== 'Registered') throw new Abort('no Registered event.');
    s.agentId = ev.args.agentId.toString();
    s.registerTx = r.transactionHash;
    save();
    writeFileSync(REG_FILE, `${JSON.stringify(registrationFile(ev.args.agentId), null, 2)}\n`);
    console.log(`Registered agent ${s.agentId}`);
    if (ev.args.agentId !== next) throw new Abort(`agent id ${s.agentId} differs from the predicted ${next}: the registration file's self-reference is wrong. Stopping so you can decide.`);
  }
  const agentId = BigInt(s.agentId);
  const totalCusdc = [...HONEST, WHALE].flatMap((c) => c.payments).reduce((a, p) => a + u(p.amount), 0n);
  if (!s.setup.mintTx) {
    s.setup.mintTx = (await call('setup: deployer mints 17,000 test USDC', deployer, { address: ADDRESSES.usdcMock, abi: USDC, functionName: 'mint', args: [me, totalCusdc] })).transactionHash;
    save();
  }
  if (!s.setup.approveTx) {
    s.setup.approveTx = (await call('setup: deployer approves cUSDC to wrap it', deployer, { address: ADDRESSES.usdcMock, abi: USDC, functionName: 'approve', args: [ADDRESSES.cUSDCMock, totalCusdc] })).transactionHash;
    save();
  }

  const sdk = makeSdk(deployer); // encryption only needs the contract and the future sender's address
  try {
    const runCustomer = async (c: Cust, beat: string) => {
      const acct = walletOf(c.name);
      const sum = c.payments.reduce((a, p) => a + u(p.amount), 0n);
      if (!c.wrapTx) {
        c.wrapTx = (await call(`${beat}: deployer wraps ${Number(sum) / 1e6} cUSDC to ${c.name}`, deployer, { address: ADDRESSES.cUSDCMock, abi: CUSDC, functionName: 'wrap', args: [c.address, sum] })).transactionHash;
        save();
      }
      if (!c.fundTx) {
        const fund = ((BigInt(c.payments.length) * (G.pay + G.review + G.raw) + G.send) * gasPrice * 13n) / 10n;
        c.fundTx = (await value(`${beat}: deployer funds ${c.name} with ${formatEther(fund)} tBNB for its own gas`, deployer, c.address, fund)).transactionHash;
        save();
      }
      for (const [j, p] of c.payments.entries()) {
        const tag = `${c.name}: #${j + 1}`;
        if (!p.payTx) {
          const enc = await encryptU64(sdk, u(p.amount), ADDRESSES.cUSDCMock, c.address);
          const r = await call(`${tag} pays ${p.amount} cUSDC (encrypted)`, acct, { address: ADDRESSES.cUSDCMock, abi: CUSDC, functionName: 'confidentialTransferAndCall', args: [checkout, enc.handle, enc.inputProof, encodeAbiParameters([{ type: 'uint256' }], [agentId])] });
          const ev = r.logs
            .filter((l) => l.address.toLowerCase() === checkout.toLowerCase())
            .map((l) => {
              try {
                return decodeEventLog({ abi: checkoutAbi, data: l.data, topics: l.topics });
              } catch {
                return null;
              }
            })
            .find((e) => e?.eventName === 'Paid');
          if (!ev) throw new Abort(`${tag}: no Paid event in ${r.transactionHash}`);
          p.payTx = r.transactionHash;
          p.receiptId = (ev.args as unknown as { receiptId: bigint }).receiptId.toString();
          save();
          console.log(`    receipt #${p.receiptId}`);
        }
        if (!p.reviewTx) {
          const enc = await encryptU8(sdk, p.stars, book, c.address);
          p.reviewTx = (await call(`${tag} reviews receipt #${p.receiptId} (stars encrypted)`, acct, { address: book, abi: bookAbi, functionName: 'submitReview', args: [agentId, BigInt(p.receiptId!), enc.handle, enc.inputProof] })).transactionHash;
          save();
        }
        if (!p.rawTx) {
          p.rawTx = (await call(`${tag} posts ${p.stars} stars as plain ERC-8004 feedback`, acct, rawFeedback(agentId, p.stars))).transactionHash;
          save();
        }
      }
      await sweep(c.name);
    };

    // ==== beat 1 ==========================================================================================
    console.log('\n== Beat 1: honest customers ==');
    for (const c of HONEST) await runCustomer(s.customers[c.name], 'beat 1');
    await publish('beat 1');
    await check('after beat 1 (publish)', 'beat 1: after publish');

    // ==== beat 2 ==========================================================================================
    console.log('\n== Beat 2: unpaid wallets try to review through Earnmark ==');
    const rawEst = async (name: string) => (await publicClient.estimateContractGas({ ...rawFeedback(agentId, FAKE_RAW_STARS), account: s.fakes[name].address } as never)) as bigint;
    for (const a of FAKE_ATTEMPTS) {
      const f = s.fakes[a.wallet];
      if (!f.fundTx) {
        const fund = ((G.fail + (await rawEst(f.name)) * 2n + G.send) * gasPrice * 12n) / 10n;
        f.fundTx = (await value(`beat 2: deployer funds ${f.name} with ${formatEther(fund)} tBNB`, deployer, f.address, fund)).transactionHash;
        save();
      }
    }
    const anaReceipt = s.customers['demo-ana'].payments[0].receiptId!;
    for (const a of FAKE_ATTEMPTS) {
      let rec = s.attempts.find((x) => x.wallet === a.wallet);
      if (rec?.tx) continue;
      const receiptId = a.receipt === 'receipt of demo-ana' ? BigInt(anaReceipt) : MADE_UP_RECEIPT;
      if (!rec) s.attempts.push((rec = { wallet: a.wallet, receipt: a.receipt, receiptId: receiptId.toString(), expectError: a.expectError }));
      const acct = walletOf(a.wallet);
      const enc = await encryptU8(sdk, a.stars, book, acct.address);
      const c = { address: book, abi: bookAbi, functionName: 'submitReview', args: [agentId, receiptId, enc.handle, enc.inputProof] } as const;
      let simErr = 'NOT REJECTED';
      try {
        await publicClient.simulateContract({ ...c, account: acct } as never);
      } catch (e) {
        simErr = errorName(e);
      }
      rec.simulatedError = simErr;
      save();
      if (simErr !== a.expectError) throw new Abort(`${a.wallet}: simulation gave "${simErr}", expected ${a.expectError}. Not sent.`);
      const gp = await publicClient.getGasPrice();
      const hash = await walletClientFor(acct).writeContract({ ...c, gas: G.fail, gasPrice: gp } as never);
      console.log(`  sent ${a.wallet}: submitReview with ${a.receipt} #${receiptId} (expected to fail with ${a.expectError}): ${txLink(hash)}`);
      const r = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
      s.txs.push({ label: `${a.wallet}: tries to review with ${a.receipt} #${receiptId} (fails: ${a.expectError})`, hash, block: r.blockNumber.toString(), gasUsed: r.gasUsed.toString(), gasPriceGwei: formatGwei(r.effectiveGasPrice), costTbnb: formatEther(r.gasUsed * r.effectiveGasPrice), status: r.status, link: txLink(hash), at: new Date().toISOString() });
      rec.tx = hash;
      rec.status = r.status;
      rec.gasUsed = r.gasUsed.toString();
      save();
      console.log(`  mined in block ${r.blockNumber}: status ${r.status}, gas ${r.gasUsed}`);
      guard();
      if (r.status !== 'reverted') throw new Abort(`${a.wallet}: the review did NOT fail on chain. Stopping.`);
    }
    await check('after beat 2 (fake reviews rejected)', 'beat 2');

    // ==== beat 3 ==========================================================================================
    console.log('\n== Beat 3: unpaid wallets post 5 stars straight to ERC-8004 ==');
    for (const name of FAKES) {
      const f = s.fakes[name];
      if (f.rawTx) continue;
      const acct = walletOf(name);
      const gp = await publicClient.getGasPrice();
      const gas = ((await rawEst(name)) * 105n) / 100n;
      if (!f.fundTx) {
        f.fundTx = (await value(`beat 3: deployer funds ${name} with one feedback's gas`, deployer, f.address, gas * gp)).transactionHash;
        save();
      }
      const c = rawFeedback(agentId, FAKE_RAW_STARS);
      await publicClient.simulateContract({ ...c, account: acct } as never);
      const hash = await walletClientFor(acct).writeContract({ ...c, account: acct, gas, gasPrice: gp } as never);
      f.rawTx = (await waitAndRecord(s, `${name}: posts ${FAKE_RAW_STARS} stars straight to ERC-8004 (never paid)`, hash, save)).transactionHash;
      save();
      guard();
    }
    try {
      await publicClient.simulateContract({ address: pub, abi: pubAbi, functionName: 'requestPublish', args: [agentId], account: me });
      s.publishAfterFakes = 'NOT REJECTED';
    } catch (e) {
      s.publishAfterFakes = errorName(e);
    }
    save();
    console.log(`  publish right now (simulated, not sent): ${s.publishAfterFakes}`);
    if (s.publishAfterFakes !== 'NotEnoughNewReviews') throw new Abort(`publish after the fakes: expected NotEnoughNewReviews, got ${s.publishAfterFakes}.`);
    for (const a of FAKE_ATTEMPTS) await sweep(a.wallet);
    await check('after beat 3 (unpaid 5-star raw feedback)', 'beat 3');

    // ==== beat 4 ==========================================================================================
    console.log('\n== Beat 4: a whale ==');
    await runCustomer(s.customers[WHALE.name], 'beat 4');
    await publish('beat 4');
    await check('after beat 4 (whale, publish)', 'beat 4');
  } finally {
    sdk.terminate();
  }

  // ==== wrap up ===========================================================================================
  for (const name of FAKES) if (!s.fakes[name].sweepTx) await sweep(name);
  const allSwept = [...Object.values(s.customers), ...Object.values(s.fakes)].every((x) => x.sweepTx);
  if (allSwept && existsSync(KEYS)) {
    rmSync(KEYS);
    s.keysDeleted = true;
  }
  s.endBalance = formatEther(await publicClient.getBalance({ address: me }));
  save();
  console.log(`\nDone. ${s.txs.length} transactions, ${formatEther(spentSoFar(s))} tBNB. Throwaway keys deleted: ${s.keysDeleted === true}`);
  writeReport(s);
});

function registrationFile(agentId: bigint) {
  return {
    type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1',
    name: STORY_AGENT.name,
    description: STORY_AGENT.description,
    image: '',
    services: [],
    x402Support: false,
    active: false,
    registrations: [{ agentId: Number(agentId), agentRegistry: `eip155:${CHAIN_ID}:${ADDRESSES.identityRegistry}` }],
    supportedTrust: ['reputation'],
  };
}
function agentUri(agentId: bigint) {
  return `data:application/json;base64,${Buffer.from(JSON.stringify(registrationFile(agentId)), 'utf8').toString('base64')}`;
}

async function snapshot(label: string, agentId: bigint, pub: Address, pubAbi: Abi, book: Address, bookAbi: Abi, s: State): Promise<Snap> {
  // Wait until the (load-balanced) RPC has seen our last transaction.
  const minBlock = s.txs.reduce((m, t) => (BigInt(t.block) > m ? BigInt(t.block) : m), 0n);
  let block = await publicClient.getBlockNumber({ cacheTime: 0 });
  for (let i = 0; i < 30 && block <= minBlock; i++) {
    await new Promise((r) => setTimeout(r, 2_000));
    block = await publicClient.getBlockNumber({ cacheTime: 0 });
  }
  const clients = await publicClient.readContract({ address: ADDRESSES.reputationRegistry, abi: reputationAbi, functionName: 'getClients', args: [agentId], blockNumber: block });
  let rawAverage: number | null = null;
  let rawEntries = 0;
  if (clients.length > 0) {
    const [count, v, dec] = await publicClient.readContract({ address: ADDRESSES.reputationRegistry, abi: reputationAbi, functionName: 'getSummary', args: [agentId, clients, '', ''], blockNumber: block });
    rawEntries = Number(count);
    rawAverage = count > 0n ? Number(v) / 10 ** dec : null;
  }
  const publishedBand = Number(await publicClient.readContract({ address: pub, abi: pubAbi, functionName: 'publishedBand', args: [agentId], blockNumber: block }));
  const reviewCount = Number(await publicClient.readContract({ address: book, abi: bookAbi, functionName: 'reviewCount', args: [agentId], blockNumber: block }));
  return { label, block: block.toString(), rawAverage, rawEntries, publishedBand, reviewCount };
}

// Function declarations (hoisted): main() runs at top-level await before later `const`s are initialised.
function BAND(b: number) {
  return b === 0 ? 'no band yet' : b >= 9 ? '5.0★' : `${((b + 1) / 2).toFixed(1)}–${((b + 2) / 2).toFixed(1)}★`;
}
function short(h: string) {
  return `${h.slice(0, 10)}…${h.slice(-6)}`;
}

function writeReport(s: State) {
  const rows = (pred: (t: TxRecord) => boolean) =>
    s.txs
      .filter(pred)
      .map((t) => `| ${t.label.replace(/\|/g, '/')} | [\`${short(t.hash)}\`](${t.link}) | ${t.status === 'success' ? 'success' : `**${t.status}** (expected)`} | ${Number(t.gasUsed).toLocaleString('en-US')} | ${t.costTbnb} |`)
      .join('\n');
  const head = '| Step | Transaction | Status | Gas | tBNB |\n|---|---|---|---|---|';
  const snap = (label: string) => s.snapshots.find((x) => x.label === label);
  const snapLine = (label: string) => {
    const x = snap(label);
    return x
      ? `Read from the chain at block ${x.block}: raw ERC-8004 average **${x.rawAverage?.toFixed(2) ?? '—'}** (${x.rawEntries} entries) · Earnmark band **${BAND(x.publishedBand)}** (band ${x.publishedBand}) · Earnmark reviews ${x.reviewCount} · ${x.matches ? 'matches the plan' : '**differs from the plan**'}`
      : '_Not reached yet._';
  };
  const spent = s.txs.reduce((a, t) => a + parseGwei(t.gasPriceGwei) * BigInt(t.gasUsed), 0n);
  const b1 = snap('after beat 1 (publish)');
  const b3 = snap('after beat 3 (unpaid 5-star raw feedback)');
  const b4 = snap('after beat 4 (whale, publish)');
  const inBeat = (re: RegExp) => (t: TxRecord) => re.test(t.label);
  const md = `# Demo run: the story on a new agent

Agent **${s.agentId ?? '(not registered yet)'} · ${s.agentName}** on BSC testnet · plan: [DEMO_PLAN.md](DEMO_PLAN.md) · generated
from [\`deployments/demo-story.json\`](../../deployments/demo-story.json) by \`npm run bsc:demo-story -- --report\`.

**The customers are demo wallets run by Paul (the Earnmark author), not real customers.** The agent does no real work;
its on-chain description says so. Everything below is a real BSC testnet transaction you can open.

## The headline

${b3 && b1 ? `**6 unpaid 5★ reviews: raw average ${b1.rawAverage?.toFixed(2)} → ${b3.rawAverage?.toFixed(2)}. Earnmark band: unchanged at ${BAND(b3.publishedBand)}.**` : '_Beat 3 not reached yet._'}

${b4 ? `Whale: **15,000 cUSDC spent, only 1,000 counted — a whale counts as one customer at most.** Without the cap the band would have jumped to 4.5–5.0★; with it, it moved one step (${BAND(b3?.publishedBand ?? 0)} → ${BAND(b4.publishedBand)}).` : ''}

## Agent

- Agent id **${s.agentId ?? '—'}** on the official ERC-8004 Identity Registry ([\`${ADDRESSES.identityRegistry}\`](${addrLink(ADDRESSES.identityRegistry)}))${s.registerTx ? `, registered in [\`${short(s.registerTx)}\`](${txLink(s.registerTx)})` : ''}.
- Registration file (stored on chain as a data URI): [\`wren-agent-registration.json\`](wren-agent-registration.json).

## Setup

${head}
${rows(inBeat(/^setup:/))}

## Beat 1: honest customers, first band

Three demo customers, each paying a different amount (900, 600 and 500 cUSDC; encrypted on chain) and reviewing once
(3★, 4★, 3★; encrypted on chain). Each also posts the same stars as plain ERC-8004 feedback, the way a review works
today. Then a publish: Zama's relayer decrypts only the band, with a proof checked on chain.

${head}
${rows(inBeat(/^beat 1:|^demo-(ana|ben|cai):/))}

${snapLine('after beat 1 (publish)')}

## Beat 2: fake reviews bounce

Two wallets that never paid try to review through Earnmark. Each was first simulated to confirm the exact error, then
sent as a real transaction with a fixed 150,000 gas limit, so the failure is on chain for anyone to open.

${s.attempts.map((a) => `- **${a.wallet}** used ${a.receipt} (#${a.receiptId}): ${a.status === 'reverted' ? 'failed on chain' : (a.status ?? 'not sent')}, error \`${a.simulatedError ?? '—'}\` (decoded from the simulation; BscScan may show only "execution reverted")${a.tx ? `: [\`${short(a.tx)}\`](${txLink(a.tx)})` : ''}`).join('\n')}

${head}
${rows(inBeat(/^beat 2:|tries to review/))}

${snapLine('after beat 2 (fake reviews rejected)')}

## Beat 3: raw average vs Earnmark

All six unpaid wallets post 5★ straight to the ERC-8004 Reputation Registry, which allows it. Earnmark can't even be
asked to publish: a publish simulated right after fails with \`${s.publishAfterFakes ?? '—'}\`, because unpaid wallets
add no Earnmark reviews.

${head}
${rows(inBeat(/^beat 3:|straight to ERC-8004|^demo-fake-\d: sweep/))}

${snapLine('after beat 3 (unpaid 5-star raw feedback)')}

## Beat 4: a whale can't buy the score

One demo wallet pays 15,000 cUSDC in three payments of 5,000 and gives 5★ each time. The cap is 1,000 cUSDC per payer
per agent, so only the first 1,000 counts; the other two reviews count with weight 0.

${head}
${rows(inBeat(/^beat 4:|^demo-whale:/))}

${snapLine('after beat 4 (whale, publish)')}

Without the cap (plain model, [\`demo-sim.json\`](demo-sim.json)): band 8 = 4.5–5.0★.

## Cost and clean-up

- ${s.txs.length} transactions, **${formatEther(spent)} tBNB** in gas (plan: 53 transactions, ≈ 0.0025 tBNB, at most 0.0033).
- Deployer balance: ${s.startBalance ?? '—'} tBNB before, ${s.endBalance ?? '—'} tBNB after (test money moved through the demo wallets and back; cUSDC payouts went to the agent wallet, which is the deployer).
- Leftover tBNB swept back from every wallet where it was worth more than a sweep's gas. ${Object.values(s.fakes).filter((f) => f.sweepTx === 'nothing').length} wallets (demo-fake-3 to 6, funded to within 5% of their one transaction) kept about 0.0000011 tBNB each, less than two sweeps' gas, so it stays.
- Throwaway keys deleted: **${s.keysDeleted ? 'yes' : 'not yet'}**.

## Wallets

| Wallet | Address | Role |
|---|---|---|
${[...Object.values(s.customers).map((c) => `| ${c.name} | [\`${c.address}\`](${addrLink(c.address)}) | demo customer (${c.payments.map((p) => `${p.amount} cUSDC`).join(' + ')}) |`), ...Object.values(s.fakes).map((f) => `| ${f.name} | [\`${f.address}\`](${addrLink(f.address)}) | unpaid wallet |`)].join('\n')}
`;
  writeFileSync(RUN_MD, md);
  console.log(`wrote ${path.relative(ROOT, RUN_MD)}`);
}
