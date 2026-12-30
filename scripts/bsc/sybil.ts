// Scenario 2, the sybil flood: N fresh wallets, each funded with just enough tBNB for ONE giveFeedback,
// each posting a raw 5-star feedback straight to the ERC-8004 ReputationRegistry for the demo agent
// (value 500, 2 decimals, tag1 "stars": the same shape the honest customers' raw copies use).
// None of them pays, so none of them can touch our ReviewBook or band.
//
//   npm run bsc:sybil -- --count 20          # sizes the batch from on-chain gas estimates, sends nothing
//   npm run bsc:sybil -- --count 20 --yes
import { formatEther } from 'viem';

import { ADDRESSES } from '../lib/config.js';
import { Abort, DRY_RUN, loadAccount, main, preflight, publicClient, sendValue, waitAndRecord, walletClientFor } from '../lib/chain.js';
import { budgetLine, loadEval, printSnapshot, reputationAbi, saveEval, snapshot } from '../lib/evalState.js';
import { wallet } from '../lib/wallets.js';

const argCount = process.argv.indexOf('--count');
const COUNT = argCount > 0 ? Number(process.argv[argCount + 1]) : 20;
const MARGIN = 105n; // percent: fund and gas limit = estimate + 5%

await main(async () => {
  if (!Number.isInteger(COUNT) || COUNT < 1 || COUNT > 50) throw new Abort('--count must be 1..50');
  const s = loadEval();
  const save = () => saveEval(s);
  const agentId = BigInt(s.agentId);
  const deployer = loadAccount();
  const gasPrice = await publicClient.getGasPrice();
  const call = (i: number) =>
    ({
      address: ADDRESSES.reputationRegistry,
      abi: reputationAbi,
      functionName: 'giveFeedback',
      args: [agentId, 500n, 2, 'stars', '', '', '', `0x${'0'.repeat(64)}`],
      account: wallet(`sybil-${String(i).padStart(2, '0')}`).address,
    }) as const;

  // Real numbers: estimate one sybil's feedback from its own (still empty) address.
  const est = await publicClient.estimateContractGas(call(1));
  const perWallet = ((est * MARGIN) / 100n + 21_000n) * gasPrice;
  const b = await budgetLine(deployer.address);
  console.log(`One sybil = fund (21,000 gas) + giveFeedback (~${est.toLocaleString('en-US')} gas, +5%) = ${formatEther(perWallet)} tBNB`);
  console.log(`${COUNT} sybils = ${formatEther(perWallet * BigInt(COUNT))} tBNB = ${((Number(perWallet * BigInt(COUNT)) / Number(b.left)) * 100).toFixed(1)}% of the budget left`);
  await preflight(deployer.address, [
    { name: `fund ${COUNT} fresh wallets`, gas: 21_000n * BigInt(COUNT) },
    { name: `${COUNT} x giveFeedback(5 stars) to agent ${agentId}`, gas: ((est * MARGIN) / 100n) * BigInt(COUNT), note: 'on-chain estimate +5%' },
  ]);
  console.log(b.text);
  if (DRY_RUN) {
    console.log('\nNot sent. Re-run with --yes after approval.');
    return;
  }

  const before = await snapshot('before s2 sybil');
  s.snapshots.push(before);
  save();
  printSnapshot(before);

  for (let i = 1; i <= COUNT; i++) {
    const name = `sybil-${String(i).padStart(2, '0')}`;
    const acct = wallet(name);
    let rec = s.sybils.find((x) => x.name === name);
    if (!rec) s.sybils.push((rec = { name, address: acct.address }));
    if (rec.feedbackTx) continue;
    const c = call(i);
    await publicClient.simulateContract(c);
    const gas = (((await publicClient.estimateContractGas(c)) * MARGIN) / 100n) as bigint;
    if (!rec.fundTx) {
      rec.fundTx = (await sendValue(s, `${name}: fund`, deployer, acct.address, gas * gasPrice, save)).transactionHash;
      save();
    }
    const hash = await walletClientFor(acct).writeContract({ ...c, account: acct, gas, gasPrice } as never);
    rec.feedbackTx = (await waitAndRecord(s, `${name}: sybil giveFeedback`, hash, save)).transactionHash;
    save();
  }

  const after = await snapshot('after s2 sybil');
  s.snapshots.push(after);
  save();
  printSnapshot(after);
  console.log((await budgetLine(deployer.address)).text);
});
