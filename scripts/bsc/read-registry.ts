// Read-only: reads the probe's feedback back from the ERC-8004 ReputationRegistry on BSC testnet.
// Run: npm run bsc:read-registry
import { decodeEventLog, parseAbi } from 'viem';

import { ADDRESSES, FEEDBACK_TAG1, FEEDBACK_TAG2, addrLink } from '../lib/config.js';
import { Abort, checkChain, loadDeployments, main, publicClient } from '../lib/chain.js';

const repAbi = parseAbi([
  'function getSummary(uint256 agentId, address[] clientAddresses, string tag1, string tag2) view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals)',
  'function readFeedback(uint256 agentId, address clientAddress, uint64 feedbackIndex) view returns (int128 value, uint8 valueDecimals, string tag1, string tag2, bool isRevoked)',
  'function readAllFeedback(uint256 agentId, address[] clientAddresses, string tag1, string tag2, bool includeRevoked) view returns (address[] clients, uint64[] feedbackIndexes, int128[] values, uint8[] valueDecimals, string[] tag1s, string[] tag2s, bool[] revokedStatuses)',
  'function getLastIndex(uint256 agentId, address clientAddress) view returns (uint64)',
  'function getClients(uint256 agentId) view returns (address[])',
  'event NewFeedback(uint256 indexed agentId, address indexed clientAddress, uint64 feedbackIndex, int128 value, uint8 valueDecimals, string indexed indexedTag1, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)',
]);
const idAbi = parseAbi([
  'function ownerOf(uint256) view returns (address)',
  'function tokenURI(uint256) view returns (string)',
]);

await main(async () => {
  await checkChain();
  const d = loadDeployments();
  if (!d.probe || !d.agent) throw new Abort('deployments/bscTestnet.json needs both a probe and an agent.');
  const agentId = BigInt(d.agent.agentId);
  const client = d.probe.address;
  const rep = { address: ADDRESSES.reputationRegistry, abi: repAbi } as const;

  console.log(`ReputationRegistry ${ADDRESSES.reputationRegistry}`);
  console.log(
    `agentId ${agentId}  (owner ${await publicClient.readContract({ address: ADDRESSES.identityRegistry, abi: idAbi, functionName: 'ownerOf', args: [agentId] })})`,
  );
  const uri = await publicClient.readContract({
    address: ADDRESSES.identityRegistry,
    abi: idAbi,
    functionName: 'tokenURI',
    args: [agentId],
  });
  const prefix = 'data:application/json;base64,';
  if (uri.startsWith(prefix)) {
    const file = JSON.parse(Buffer.from(uri.slice(prefix.length), 'base64').toString('utf8')) as {
      name: string;
      registrations: unknown;
    };
    console.log(`agentURI decodes to "${file.name}", registrations ${JSON.stringify(file.registrations)}`);
  }
  console.log(`client filter = probe ${client}\n  ${addrLink(client)}\n`);

  const [count, value, decimals] = await publicClient.readContract({
    ...rep,
    functionName: 'getSummary',
    args: [agentId, [client], FEEDBACK_TAG1, FEEDBACK_TAG2],
  });
  console.log(
    `getSummary(agentId, [probe], "${FEEDBACK_TAG1}", "${FEEDBACK_TAG2}") -> count ${count}, summaryValue ${value}, decimals ${decimals}`,
  );
  const all = await publicClient.readContract({
    ...rep,
    functionName: 'getSummary',
    args: [agentId, [client], '', ''],
  });
  console.log(
    `getSummary(agentId, [probe], "", "")                          -> count ${all[0]}, summaryValue ${all[1]}, decimals ${all[2]}`,
  );

  const last = await publicClient.readContract({ ...rep, functionName: 'getLastIndex', args: [agentId, client] });
  console.log(`getLastIndex(agentId, probe) -> ${last}`);
  for (let i = 1n; i <= last; i++) {
    const [v, dec, t1, t2, revoked] = await publicClient.readContract({
      ...rep,
      functionName: 'readFeedback',
      args: [agentId, client, i],
    });
    console.log(
      `readFeedback(agentId, probe, ${i}) -> value ${v}, valueDecimals ${dec}, tag1 "${t1}", tag2 "${t2}", isRevoked ${revoked}`,
    );
  }

  const clients = await publicClient.readContract({ ...rep, functionName: 'getClients', args: [agentId] });
  console.log(`getClients(agentId) -> [${clients.join(', ')}]`);

  // NewFeedback events, read from the blocks of the recorded post transactions.
  for (const run of d.runs.filter((r) => r.postTx)) {
    const receipt = await publicClient.getTransactionReceipt({ hash: run.postTx! });
    for (const l of receipt.logs) {
      if (l.address.toLowerCase() !== ADDRESSES.reputationRegistry.toLowerCase()) continue;
      const ev = decodeEventLog({ abi: repAbi, ...l });
      if (ev.eventName === 'NewFeedback') {
        console.log(
          `NewFeedback in block ${receipt.blockNumber}: agentId ${ev.args.agentId}, client ${ev.args.clientAddress}, index ${ev.args.feedbackIndex}, value ${ev.args.value}, decimals ${ev.args.valueDecimals}, tag1 "${ev.args.tag1}", tag2 "${ev.args.tag2}"`,
        );
      }
    }
  }
});
