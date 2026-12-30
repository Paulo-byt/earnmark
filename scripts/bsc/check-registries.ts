// Read-only: confirms the deployed ERC-8004 registries on BSC testnet match the
// signatures this project calls. Sends no transaction.
// Run: npm run bsc:check-registries
import { createPublicClient, http, getAddress, toFunctionSelector } from 'viem';
import { bscTestnet } from 'viem/chains';

import { ADDRESSES, RPC_URL } from '../lib/config.js';

const IMPL_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';

const reputationSigs = [
  'function giveFeedback(uint256,int128,uint8,string,string,string,string,bytes32)',
  'function readFeedback(uint256,address,uint64)',
  'function getSummary(uint256,address[],string,string)',
  'function readAllFeedback(uint256,address[],string,string,bool)',
  'function getLastIndex(uint256,address)',
  'function getClients(uint256)',
  'function revokeFeedback(uint256,uint64)',
  'function appendResponse(uint256,address,uint64,string,bytes32)',
  'function getIdentityRegistry()',
  'function getVersion()',
  // Older spec draft shape, checked to prove it is NOT what is deployed:
  'function giveFeedback(uint256,uint8,bytes32,bytes32,string,bytes32,bytes)',
];
const identitySigs = [
  'function register()',
  'function register(string)',
  'function register(string,(string,bytes)[])',
  'function setAgentURI(uint256,string)',
  'function tokenURI(uint256)',
  'function ownerOf(uint256)',
  'function getAgentWallet(uint256)',
  'function getMetadata(uint256,string)',
  'function isAuthorizedOrOwner(address,uint256)',
  'function getVersion()',
];

const client = createPublicClient({ chain: bscTestnet, transport: http(RPC_URL) });

async function inspect(name: string, proxy: `0x${string}`, sigs: string[]) {
  const proxyCode = await client.getCode({ address: proxy });
  const slot = await client.getStorageAt({ address: proxy, slot: IMPL_SLOT });
  const impl = getAddress(`0x${(slot ?? '0x').slice(-40)}`);
  const implCode = (await client.getCode({ address: impl })) ?? '0x';
  console.log(`\n${name}`);
  console.log(`  proxy          ${proxy} (code ${((proxyCode?.length ?? 2) - 2) / 2} bytes)`);
  console.log(`  implementation ${impl} (code ${(implCode.length - 2) / 2} bytes)`);
  for (const sig of sigs) {
    const sel = toFunctionSelector(sig);
    // A selector appears in the dispatcher as PUSH4 <selector> (0x63 + 4 bytes); solc
    // shortens one with a leading zero byte to PUSH3 (0x62 + 3 bytes).
    const code = implCode.toLowerCase();
    const s = sel.slice(2);
    const present = code.includes(`63${s}`) || (s.startsWith('00') && code.includes(`62${s.slice(2)}`));
    console.log(`  ${present ? 'FOUND  ' : 'MISSING'} ${sel} ${sig.replace('function ', '')}`);
  }
  return impl;
}

const versionAbi = [
  { type: 'function', name: 'getVersion', stateMutability: 'pure', inputs: [], outputs: [{ type: 'string' }] },
] as const;
const idRegAbi = [
  {
    type: 'function',
    name: 'getIdentityRegistry',
    stateMutability: 'view',
    inputs: [],
    outputs: [{ type: 'address' }],
  },
] as const;

console.log(`RPC ${RPC_URL}, chainId ${await client.getChainId()}, block ${await client.getBlockNumber()}`);
await inspect('IdentityRegistry', ADDRESSES.identityRegistry, identitySigs);
await inspect('ReputationRegistry', ADDRESSES.reputationRegistry, reputationSigs);
const [idv, repv, linked] = await Promise.all([
  client.readContract({ address: ADDRESSES.identityRegistry, abi: versionAbi, functionName: 'getVersion' }),
  client.readContract({ address: ADDRESSES.reputationRegistry, abi: versionAbi, functionName: 'getVersion' }),
  client.readContract({ address: ADDRESSES.reputationRegistry, abi: idRegAbi, functionName: 'getIdentityRegistry' }),
]);
console.log(`\nIdentityRegistry.getVersion()          = ${idv}`);
console.log(`ReputationRegistry.getVersion()        = ${repv}`);
console.log(`ReputationRegistry.getIdentityRegistry() = ${linked}`);
