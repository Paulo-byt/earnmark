// Registers the demo agent "Demo Trading Agent" in the ERC-8004 IdentityRegistry on BSC testnet.
//
// Where the registration file lives: on chain, as the agentURI itself, in a base64
// `data:application/json;base64,...` URI. EIP-8004 allows this ("If the owner wants to store
// the entire registration file on-chain, the agentURI SHOULD use a base64-encoded data URI").
// Why: nothing to host or keep online, it cannot change or disappear, and it costs one
// transaction. A readable copy is written to docs/agent-registration.json.
//
// The file's `registrations` entry needs the agentId before it exists, so the script reads the
// registry's next id from storage (ERC-7201 slot of IdentityRegistryStorage._lastId) and checks
// the id in the Registered event afterwards.
//
// Run: npm run bsc:register-agent            (sends 1 transaction)
//      npm run bsc:register-agent -- --dry-run
import { writeFileSync } from 'node:fs';
import path from 'node:path';

import { decodeEventLog, hexToBigInt, parseAbi } from 'viem';

import { ADDRESSES, CHAIN_ID, addrLink } from '../lib/config.js';
import {
  Abort,
  DRY_RUN,
  ROOT,
  dryRunAddress,
  ensureFunds,
  loadAccount,
  loadDeployments,
  main,
  preflight,
  publicClient,
  saveDeployments,
  waitAndRecord,
  walletClientFor,
} from '../lib/chain.js';

const identityAbi = parseAbi([
  'function register(string agentURI) returns (uint256 agentId)',
  'function ownerOf(uint256 tokenId) view returns (address)',
  'function tokenURI(uint256 tokenId) view returns (string)',
  'event Registered(uint256 indexed agentId, string agentURI, address indexed owner)',
]);

// keccak256(abi.encode(uint256(keccak256("erc8004.identity.registry")) - 1)) & ~bytes32(uint256(0xff))
// First field of IdentityRegistryStorage is `uint256 _lastId` (the next agentId to mint).
const LAST_ID_SLOT = '0xa040f782729de4970518741823ec1276cbcd41a0c7493f62d173341566a04e00';

function registrationFile(agentId: bigint) {
  return {
    type: 'https://eips.ethereum.org/EIPS/eip-8004#registration-v1',
    name: 'Demo Trading Agent',
    description:
      'Demo agent for the Verified-Spend Agent Reviews Phase 0 probe (BNB Privacy Hackathon, BSC testnet). Not a real trading service.',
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
  if (d.agent && !process.argv.includes('--force')) {
    throw new Abort(`agent ${d.agent.agentId} is already recorded. Pass --force to register another one.`);
  }

  const slot = await publicClient.getStorageAt({ address: ADDRESSES.identityRegistry, slot: LAST_ID_SLOT });
  const predictedId = hexToBigInt(slot ?? '0x0');
  // Sanity check of the slot: the previous id must exist and the predicted one must not.
  if (predictedId > 0n) {
    await publicClient.readContract({
      address: ADDRESSES.identityRegistry,
      abi: identityAbi,
      functionName: 'ownerOf',
      args: [predictedId - 1n],
    });
  }
  const free = await publicClient
    .readContract({
      address: ADDRESSES.identityRegistry,
      abi: identityAbi,
      functionName: 'ownerOf',
      args: [predictedId],
    })
    .then(() => false)
    .catch(() => true);
  if (!free) throw new Abort(`storage slot check failed: agentId ${predictedId} already exists.`);
  console.log(`Next agentId on the IdentityRegistry: ${predictedId}`);

  const file = registrationFile(predictedId);
  const agentURI = toDataUri(file);
  console.log(`Registration file: ${JSON.stringify(file).length} bytes of JSON, agentURI ${agentURI.length} bytes`);

  const from = DRY_RUN ? dryRunAddress() : { address: loadAccount().address, placeholder: false };
  if (from.placeholder) console.log('(no key in .env yet: estimating from a placeholder address)');
  const gas = await publicClient.estimateContractGas({
    address: ADDRESSES.identityRegistry,
    abi: identityAbi,
    functionName: 'register',
    args: [agentURI],
    account: from.address,
  });
  const { gasPrice } = await preflight(from.address, [{ name: 'IdentityRegistry.register(agentURI)', gas }]);
  if (DRY_RUN) {
    console.log('\n--dry-run: nothing sent.');
    return;
  }

  const account = loadAccount();
  const wallet = walletClientFor(account);
  await ensureFunds(account.address, gas, gasPrice, 'register');
  console.log('\nRegistering "Demo Trading Agent"...');
  const hash = await wallet.writeContract({
    address: ADDRESSES.identityRegistry,
    abi: identityAbi,
    functionName: 'register',
    args: [agentURI],
    gas: (gas * 12n) / 10n,
    gasPrice,
  });
  const receipt = await waitAndRecord(d, 'IdentityRegistry.register "Demo Trading Agent"', hash);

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

  const out = path.join(ROOT, 'docs', 'agent-registration.json');
  writeFileSync(out, `${JSON.stringify(file, null, 2)}\n`);
  d.agent = {
    agentId: agentId.toString(),
    owner: account.address,
    registerTx: hash,
    agentURIBytes: agentURI.length,
    registrationFile: 'docs/agent-registration.json',
  };
  saveDeployments(d);

  console.log(`\nRegistered agentId ${agentId}, owner ${account.address}`);
  console.log(`  ${addrLink(ADDRESSES.identityRegistry)}`);
  console.log('  saved to deployments/bscTestnet.json; readable registration file in docs/agent-registration.json');
  if (agentId !== predictedId) {
    console.log(
      `\nWARNING: someone registered first, so the real agentId ${agentId} differs from the ${predictedId} written in the file's "registrations" entry. Everything else works; fixing the entry needs one setAgentURI transaction (not sent).`,
    );
  }
});
