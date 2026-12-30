// Runs one plan of test customers (scripts/bsc/eval-plan.ts) against the demo agent on BSC testnet:
//   deployer: mint test USDC (once), approve cUSDCMock (once), wrap cUSDC straight to each customer, send
//             each customer just enough tBNB for its own transactions
//   customer: pay (encrypted amount) -> review (encrypted stars) -> optional raw ERC-8004 copy of the stars
//   customer: sweep the unused tBNB back to the deployer
// Every transaction is simulated first; state is saved after each one in deployments/eval.json, so a re-run
// continues where it stopped. Keys of generated wallets: .keys/ (git-ignored), never printed.
//
//   npm run bsc:customers -- s1          # prints the batch and its cost, sends nothing
//   npm run bsc:customers -- s1 --yes    # sends
import { type Address, decodeEventLog, encodeAbiParameters, formatEther, parseAbi, parseGwei, parseUnits } from 'viem';

import { ADDRESSES } from '../lib/config.js';
import { Abort, DRY_RUN, type Step, loadAccount, loadDeployments, main, preflight, publicClient, readArtifact, sendCall, sendValue } from '../lib/chain.js';
import { type Customer, budgetLine, loadEval, measuredGas, printSnapshot, reputationAbi, saveEval, snapshot } from '../lib/evalState.js';
import { wallet } from '../lib/wallets.js';
import { encryptU64, encryptU8, makeSdk } from '../lib/zama.js';
import { PLANS } from './eval-plan.js';

const USDC = parseAbi([
  'function mint(address to, uint256 amount)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
]);
const CUSDC = parseAbi([
  'function wrap(address to, uint256 amount) returns (bytes32)',
  'function confidentialTransferAndCall(address to, bytes32 encryptedAmount, bytes inputProof, bytes data) returns (bytes32)',
]);
const MAX_MINT = 1_000_000n * 10n ** 6n;
const RAW_TAG1 = 'stars';

await main(async () => {
  const planName = process.argv.slice(2).find((a) => !a.startsWith('--'));
  const plan = planName ? PLANS[planName] : undefined;
  if (!planName || !plan) throw new Abort(`name a plan: ${Object.keys(PLANS).join(', ')}`);

  const d = loadDeployments();
  const s = loadEval();
  const save = () => saveEval(s);
  const agentId = BigInt(s.agentId);
  const checkout = d.product!.contracts.ReviewCheckout!.address;
  const book = d.product!.contracts.ReviewBook!.address;
  const deployer = loadAccount();
  const me = deployer.address;

  // ---- the plan, with each customer's wallet (created on first use) -----------------------------------
  for (const pc of plan.customers) {
    if (!s.customers[pc.name]) {
      s.customers[pc.name] = {
        name: pc.name,
        address: wallet(pc.name).address,
        scenario: planName,
        rawCopy: pc.rawCopy ?? true,
        payments: pc.payments.map((p) => ({ amount: parseUnits(p.amount, 6).toString(), stars: p.stars })),
      };
    }
  }
  save();
  const customers = plan.customers.map((pc) => s.customers[pc.name]);
  const total = customers.flatMap((c) => c.payments).reduce((a, p) => a + BigInt(p.amount), 0n);

  // ---- gas per kind: measured on testnet where we have it, upper estimates otherwise ------------------
  const pay = measuredGas(s, ': pay', 1_900_000n);
  const review = measuredGas(s, ': review', 2_100_000n);
  const raw = measuredGas(s, ': raw', 200_000n);
  const wrap = measuredGas(s, ': wrap', 400_000n);
  const gasPrice = await publicClient.getGasPrice();
  const fundFor = (c: Customer) => {
    const n = BigInt(c.payments.length);
    const g = n * (pay.gas + review.gas + (c.rawCopy ? raw.gas : 0n)) + 21_000n; // + its own sweep
    return (g * gasPrice * 13n) / 10n;
  };

  const usdcBal = await publicClient.readContract({ address: ADDRESSES.usdcMock, abi: USDC, functionName: 'balanceOf', args: [me] });
  const allowance = await publicClient.readContract({ address: ADDRESSES.usdcMock, abi: USDC, functionName: 'allowance', args: [me, ADDRESSES.cUSDCMock] });
  const pending = customers.filter((c) => !c.wrapTx);
  const needWrap = pending.reduce((a, c) => a + c.payments.reduce((b, p) => b + BigInt(p.amount), 0n), 0n);
  const mints = needWrap > usdcBal ? (needWrap - usdcBal + MAX_MINT - 1n) / MAX_MINT : 0n;

  const steps: Step[] = [];
  if (mints > 0n) steps.push({ name: `deployer: mint test USDC x${mints}`, gas: 60_000n * mints });
  if (allowance < needWrap) steps.push({ name: 'deployer: approve cUSDCMock', gas: 50_000n });
  for (const c of customers) {
    const n = c.payments.length;
    steps.push({ name: `${c.name}: wrap ${Number(c.payments.reduce((a, p) => a + BigInt(p.amount), 0n)) / 1e6} cUSDC to it (deployer)`, gas: c.wrapTx ? 0n : wrap.gas, note: wrap.note });
    steps.push({ name: `${c.name}: fund ${formatEther(fundFor(c))} tBNB for its own gas (deployer)`, gas: c.fundTx ? 0n : 21_000n, note: 'unused tBNB is swept back' });
    steps.push({ name: `${c.name}: ${n} x pay`, gas: BigInt(c.payments.filter((p) => !p.payTx).length) * pay.gas, note: pay.note });
    steps.push({ name: `${c.name}: ${n} x encrypted review (${c.payments.map((p) => `${p.stars}★`).join(', ')})`, gas: BigInt(c.payments.filter((p) => !p.reviewTx).length) * review.gas, note: review.note });
    if (c.rawCopy) steps.push({ name: `${c.name}: ${n} x raw ERC-8004 copy of the stars`, gas: BigInt(c.payments.filter((p) => !p.rawTx).length) * raw.gas, note: raw.note });
    steps.push({ name: `${c.name}: sweep leftover tBNB back`, gas: c.sweepTx ? 0n : 21_000n });
  }
  console.log(`Plan ${planName}: ${plan.title}. ${customers.length} customers, ${Number(total) / 1e6} cUSDC in payments.`);
  const pf = await preflight(me, steps);
  console.log((await budgetLine(me)).text);
  const txCount =
    Number(mints) +
    (allowance < needWrap ? 1 : 0) +
    customers.reduce((a, c) => {
      const left = (k: 'payTx' | 'reviewTx' | 'rawTx') => c.payments.filter((p) => !p[k]).length;
      return a + (c.wrapTx ? 0 : 1) + (c.fundTx ? 0 : 1) + left('payTx') + left('reviewTx') + (c.rawCopy ? left('rawTx') : 0) + (c.sweepTx ? 0 : 1);
    }, 0);
  console.log(`Transactions in this batch: ${txCount}`);
  if (DRY_RUN) {
    console.log('\nNot sent. Re-run with --yes after approval.');
    return;
  }
  void pf;

  const before = await snapshot(`before ${planName}`);
  s.snapshots.push(before);
  save();
  printSnapshot(before);

  const sdk = makeSdk(deployer); // encryption only needs the contract and the future sender's address
  try {
    // ---- deployer: test money ------------------------------------------------------------------------
    let bal = await publicClient.readContract({ address: ADDRESSES.usdcMock, abi: USDC, functionName: 'balanceOf', args: [me] });
    while (bal < needWrap) {
      const amt = needWrap - bal > MAX_MINT ? MAX_MINT : needWrap - bal;
      await sendCall(s, `${planName}: deployer mint USDCMock`, deployer, { address: ADDRESSES.usdcMock, abi: USDC, functionName: 'mint', args: [me, amt] }, save);
      bal += amt;
    }
    const al = await publicClient.readContract({ address: ADDRESSES.usdcMock, abi: USDC, functionName: 'allowance', args: [me, ADDRESSES.cUSDCMock] });
    if (al < needWrap) await sendCall(s, `${planName}: deployer approve cUSDCMock`, deployer, { address: ADDRESSES.usdcMock, abi: USDC, functionName: 'approve', args: [ADDRESSES.cUSDCMock, needWrap] }, save);

    for (const c of customers) {
      const acct = wallet(c.name);
      const sum = c.payments.reduce((a, p) => a + BigInt(p.amount), 0n);
      if (!c.wrapTx) {
        c.wrapTx = (await sendCall(s, `${c.name}: wrap`, deployer, { address: ADDRESSES.cUSDCMock, abi: CUSDC, functionName: 'wrap', args: [c.address, sum] }, save)).transactionHash;
        save();
      }
      if (!c.fundTx) {
        c.fundTx = (await sendValue(s, `${c.name}: fund`, deployer, c.address, fundFor(c), save)).transactionHash;
        save();
      }
      for (const [j, p] of c.payments.entries()) {
        const tag = `${c.name} #${j + 1}`;
        if (!p.payTx) {
          const enc = await encryptU64(sdk, BigInt(p.amount), ADDRESSES.cUSDCMock, c.address);
          const data = encodeAbiParameters([{ type: 'uint256' }], [agentId]);
          const r = await sendCall(s, `${tag}: pay`, acct, { address: ADDRESSES.cUSDCMock, abi: CUSDC, functionName: 'confidentialTransferAndCall', args: [checkout, enc.handle, enc.inputProof, data] }, save);
          const ev = r.logs
            .filter((l) => l.address.toLowerCase() === checkout.toLowerCase())
            .map((l) => {
              try {
                return decodeEventLog({ abi: readArtifact('ReviewCheckout.sol', 'ReviewCheckout').abi, data: l.data, topics: l.topics });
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
          const r = await sendCall(s, `${tag}: review`, acct, {
            address: book,
            abi: readArtifact('ReviewBook.sol', 'ReviewBook').abi,
            functionName: 'submitReview',
            args: [agentId, BigInt(p.receiptId!), enc.handle, enc.inputProof],
          }, save);
          p.reviewTx = r.transactionHash;
          save();
        }
        if (c.rawCopy && !p.rawTx) {
          const r = await sendCall(s, `${tag}: raw ERC-8004 feedback`, acct, {
            address: ADDRESSES.reputationRegistry,
            abi: reputationAbi,
            functionName: 'giveFeedback',
            args: [agentId, BigInt(p.stars * 100), 2, RAW_TAG1, '', '', '', `0x${'0'.repeat(64)}`],
          }, save);
          p.rawTx = r.transactionHash;
          save();
        }
      }
      if (!c.sweepTx) c.sweepTx = await sweep(s, c.name, me, save);
      save();
    }
  } finally {
    sdk.terminate();
  }

  const after = await snapshot(`after ${planName}`);
  s.snapshots.push(after);
  save();
  printSnapshot(after);
  console.log((await budgetLine(me)).text);
});

/** Sends everything but the transfer's own gas back to the deployer. Returns the tx hash or 'nothing' if dust. */
async function sweep(s: ReturnType<typeof loadEval>, name: string, to: Address, save: () => void) {
  const acct = wallet(name);
  const gasPrice = await publicClient.getGasPrice();
  // The public RPC is load-balanced: a node that has not seen this wallet's last transaction reports a stale,
  // higher balance, and sweeping that much is rejected (seen twice). Nothing else touches this wallet, so its
  // true balance is exactly: what the deployer funded minus the gas of its own recorded transactions.
  const c = s.customers[name];
  const funded = (await publicClient.getTransaction({ hash: c.fundTx! })).value;
  const own = s.txs.filter((t) => t.label.startsWith(`${name} #`) && t.status === 'success');
  const spentWei = own.reduce((a, t) => a + BigInt(t.gasUsed) * parseGwei(t.gasPriceGwei), 0n);
  const expected = funded - spentWei;
  const latest = await publicClient.getBalance({ address: acct.address });
  const bal = latest < expected ? latest : expected;
  const keep = 21_000n * gasPrice;
  if (bal <= keep * 2n) return 'nothing' as `0x${string}`;
  return (await sendValue(s, `${name}: sweep`, acct, to, bal - keep, save, gasPrice)).transactionHash;
}
