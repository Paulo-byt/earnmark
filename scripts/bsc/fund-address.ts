// Sends a little tBNB from the deployer to a public address (the user's own MetaMask test account for the
// browser journey). Counts toward the Phase 2 budget. Refuses the deployer itself and amounts over 0.002 tBNB.
//
//   npm run bsc:fund -- 0xAddress 0.0008          # prints the transfer, sends nothing
//   npm run bsc:fund -- 0xAddress 0.0008 --yes
import { getAddress, parseEther } from 'viem';

import { Abort, DRY_RUN, loadAccount, main, preflight, sendValue } from '../lib/chain.js';
import { budgetLine, loadEval, saveEval } from '../lib/evalState.js';

await main(async () => {
  const [toRaw, amountRaw] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  if (!toRaw || !amountRaw) throw new Abort('usage: npm run bsc:fund -- 0xAddress 0.0008 [--yes]');
  const to = getAddress(toRaw); // throws on a malformed address or a bad checksum
  const value = parseEther(amountRaw);
  if (value <= 0n || value > parseEther('0.002')) throw new Abort('amount must be above 0 and at most 0.002 tBNB');
  const deployer = loadAccount();
  if (to === deployer.address) throw new Abort('that is the deployer itself');
  await preflight(deployer.address, [{ name: `send ${amountRaw} tBNB to ${to}`, gas: 21_000n, note: `+ ${amountRaw} tBNB value` }]);
  console.log((await budgetLine(deployer.address)).text);
  if (DRY_RUN) {
    console.log('\nNot sent. Re-run with --yes after approval.');
    return;
  }
  const s = loadEval();
  const r = await sendValue(s, `fund browser-test wallet ${to}`, deployer, to, value, () => saveEval(s));
  console.log(`done: ${r.transactionHash}`);
  console.log((await budgetLine(deployer.address)).text);
});
