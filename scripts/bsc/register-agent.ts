// Registers the Phase 2 demo agent "Kestrel Trend Agent (demo)" in the ERC-8004 IdentityRegistry on BSC testnet.
// (Phase 0 used this script for agent 3523, which carries probe feedback and is never reused for the demo;
// its record stays in deployments/bscTestnet.json under "agent". The Phase 2 agent goes under "demoAgent".)
//
// Where the registration file lives: on chain, as the agentURI itself, in a base64
// `data:application/json;base64,...` URI. EIP-8004 allows this ("If the owner wants to store
// the entire registration file on-chain, the agentURI SHOULD use a base64-encoded data URI").
// Nothing to host, it cannot change or disappear, one transaction. A readable copy is written to
// docs/demo-agent-registration.json.
//
// The file's `registrations` entry needs the agentId before it exists, so the script reads the
// registry's next id from storage (ERC-7201 slot of IdentityRegistryStorage._lastId) and checks
// the id in the Registered event afterwards.
//
// register() sets agentWallet to the registering address (the deployer), so ReviewCheckout pays the deployer.
//
//   npm run bsc:register-agent            # prints the batch, sends nothing
//   npm run bsc:register-agent -- --yes   # sends 1 transaction
import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { decodeEventLog, hexToBigInt, parseAbi } from 'viem';

import { ADDRESSES, CHAIN_ID, addrLink } from '../lib/config.js';
import {
  Abort,
  DRY_RUN,
  ROOT,
  dryRunAddress,
  loadAccount,
  loadDeployments,
  main,
  preflight,
  publicClient,
  saveDeployments,
  sendCall,
} from '../lib/chain.js';

const identityAbi = parseAbi([
  'function register(string agentURI) returns (uint256 agentId)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'event Registered(uint256 indexed agentId, string agentURI, address indexed owner)',
]);

// keccak256(abi.encode(uint256(keccak256("erc8004.identity.registry")) - 1)) & ~bytes32(uint256(0xff))
// First field of IdentityRegistryStorage is `uint256 _lastId` (the next agentId to mint).
const LAST_ID_SLOT = '0xa040f782729de4970518741823ec1276cbcd41a0c7493f62d173341566a04e00';
// Not "Demo Trading Agent": agent 3523 already carries that name, and a duplicate would look like a lookalike agent.
const NAME = 'Kestrel Trend Agent (demo)';

function registrationFile(agentId: bigint) {
  return {
    type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1',
    name: NAME,
    description: 'A demo momentum-trading agent used to show verified-spend reviews on BNB testnet.',
    image: '',
    services: [],
    x402Support: false,
    active: false,
    registrations: [{ agentId: Number(agentId), agentRegistry: `eip155:${CHAIN_ID}:${ADDRESSES.identityRegistry}` }],
    supportedTrust: ['reputation'],
  };
}

const toDataUri = (json: object) =>
  `data:application/json;base64,${Buffer.from(JSON.stringify(json), 'utf8').toString('base64')}`;

await main(async () => {
  const d = loadDeployments();
  if (d.demoAgent) throw new Abort(`demo agent ${d.demoAgent.agentId} is already registered.`);

  const slot = await publicClient.getStorageAt({ address: ADDRESSES.identityRegistry, slot: LAST_ID_SLOT });
  const predictedId = hexToBigInt(slot ?? '0x0');
  // Sanity check of the slot: the previous id must exist and the predicted one must not.
  await publicClient.readContract({ address: ADDRESSES.identityRegistry, abi: identityAbi, functionName: 'ownerOf', args: [predictedId - 1n] });
  const free = await publicClient
    .readContract({ address: ADDRESSES.identityRegistry, abi: identityAbi, functionName: 'ownerOf', args: [predictedId] })
    .then(() => false)
    .catch(() => true);
  if (!free) throw new Abort(`storage slot check failed: agentId ${predictedId} already exists.`);
  console.log(`Next agentId on the IdentityRegistry: ${predictedId}`);

  const file = registrationFile(predictedId);
  const agentURI = toDataUri(file);
  console.log(`Registration file: ${JSON.stringify(file).length} bytes of JSON, agentURI ${agentURI.length} bytes`);

  const { address: me } = dryRunAddress();
  const gas = await publicClient.estimateContractGas({ address: ADDRESSES.identityRegistry, abi: identityAbi, functionName: 'register', args: [agentURI], account: me });
  await preflight(me, [{ name: `IdentityRegistry.register("${NAME}" data URI)`, gas }]);
  if (DRY_RUN) {
    console.log('\nNot sent. Re-run with --yes after approval.');
    return;
  }

  const account = loadAccount();
  const receipt = await sendCall(d, `IdentityRegistry.register "${NAME}" (Phase 2 demo agent)`, account, {
    address: ADDRESSES.identityRegistry,
    abi: identityAbi,
    functionName: 'register',
    args: [agentURI],
  });
  const ev = receipt.logs
    .filter((l) => l.address.toLowerCase() === ADDRESSES.identityRegistry.toLowerCase())
    .map((l) => {
      try {
        return decodeEventLog({ abi: identityAbi, ...l });
      } catch {
        return undefined;
      }
    })
    .find((e) => e?.eventName === 'Registered');
  if (!ev || ev.eventName !== 'Registered') throw new Abort('no Registered event in the receipt.');
  const agentId = ev.args.agentId;

  writeFileSync(path.join(ROOT, 'docs', 'demo-agent-registration.json'), `${JSON.stringify(file, null, 2)}\n`);
  d.demoAgent = { agentId: agentId.toString(), owner: account.address, registerTx: receipt.transactionHash, agentURIBytes: agentURI.length, name: NAME };
  saveDeployments(d);

  console.log(`\nRegistered agentId ${agentId}, owner ${account.address}`);
  console.log(`  ${addrLink(ADDRESSES.identityRegistry)}`);
  console.log('  saved to deployments/bscTestnet.json (demoAgent); readable file in docs/demo-agent-registration.json');
  if (agentId !== predictedId) {
    console.log(`\nWARNING: someone registered first, so the real agentId ${agentId} differs from the ${predictedId} in the file's "registrations" entry.`);
  }
});
