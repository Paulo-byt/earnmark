// Confirms .env is usable WITHOUT printing the key: reports only whether DEPLOYER_PRIVATE_KEY is
// set and well-formed, the public address it controls, its tBNB balance, and the RPC in use.
// Run: npm run env:check
import { formatEther } from 'viem';

import { Abort, loadAccount, main, publicClient } from './lib/chain.js';
import { RPC_URL } from './lib/config.js';

await main(async () => {
  const raw = process.env.DEPLOYER_PRIVATE_KEY?.trim() ?? '';
  console.log(`DEPLOYER_PRIVATE_KEY: ${raw ? 'set' : 'NOT SET'}`);
  if (!raw) throw new Abort('paste the test wallet key after DEPLOYER_PRIVATE_KEY= in .env, save, and run again.');
  const account = loadAccount(); // validates format; never prints the key
  console.log('DEPLOYER_PRIVATE_KEY: well-formed (64 hex characters)');
  console.log(`Address it controls:  ${account.address}`);
  console.log(`RPC:                  ${RPC_URL}`);
  console.log(`Chain id:             ${await publicClient.getChainId()}`);
  console.log(`Balance:              ${formatEther(await publicClient.getBalance({ address: account.address }))} tBNB`);
});
