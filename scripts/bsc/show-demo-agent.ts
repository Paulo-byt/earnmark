// Read-only: shows the Phase 2 demo agent as the IdentityRegistry stores it, and checks that the
// on-chain registration file equals docs/demo-agent-registration.json. Sends nothing.
//
//   npm run bsc:show-demo-agent
import { readFileSync } from 'node:fs';
import path from 'node:path';

import { parseAbi } from 'viem';

import { ADDRESSES } from '../lib/config.js';
import { Abort, ROOT, loadDeployments, main, publicClient } from '../lib/chain.js';

const abi = parseAbi([
  'function tokenURI(uint256) view returns (string)',
  'function ownerOf(uint256) view returns (address)',
  'function getAgentWallet(uint256) view returns (address)',
]);

await main(async () => {
  const d = loadDeployments();
  if (!d.demoAgent) throw new Abort('no demo agent recorded yet.');
  const id = BigInt(d.demoAgent.agentId);
  const reg = ADDRESSES.identityRegistry;
  const [uri, owner, wallet] = await Promise.all([
    publicClient.readContract({ address: reg, abi, functionName: 'tokenURI', args: [id] }),
    publicClient.readContract({ address: reg, abi, functionName: 'ownerOf', args: [id] }),
    publicClient.readContract({ address: reg, abi, functionName: 'getAgentWallet', args: [id] }),
  ]);
  const onChain = JSON.parse(Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64').toString('utf8'));
  const local = JSON.parse(readFileSync(path.join(ROOT, 'docs', 'demo-agent-registration.json'), 'utf8'));
  console.log(`agentId        ${id}`);
  console.log(`name           ${onChain.name}`);
  console.log(`description    ${onChain.description}`);
  console.log(`owner          ${owner}`);
  // The registry sets agentWallet = the registering address at register(); ReviewCheckout pays agentWallet
  // (or the owner when it is zero).
  console.log(`agentWallet    ${wallet} (ReviewCheckout pays this address)`);
  console.log(`docs copy matches on-chain file: ${JSON.stringify(onChain) === JSON.stringify(local)}`);
});
