// Read-only estimates for docs/gas-log.md. Sends no transaction.
//  (a) one plain ERC-8004 giveFeedback from a fresh wallet (sybil demo), plus the transfer that funds it
//  (b) one encrypted review submission: probe.submit with a fresh 2 x euint64 encryption via the relayer
// Run: npm run bsc:estimate-extras
import { ZamaSDK, memoryStorage } from '@zama-fhe/sdk';
import { bscTestnet as zamaBscTestnet } from '@zama-fhe/sdk/chains';
import { node } from '@zama-fhe/sdk/node';
import { createConfig } from '@zama-fhe/sdk/viem';
import { type Hex, formatEther, formatGwei, parseAbi } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';

import { ADDRESSES, RPC_URL } from '../lib/config.js';
import {
  Abort,
  checkChain,
  loadAccount,
  loadDeployments,
  main,
  publicClient,
  readArtifact,
  walletClientFor,
} from '../lib/chain.js';

const repAbi = parseAbi([
  'function giveFeedback(uint256 agentId, int128 value, uint8 valueDecimals, string tag1, string tag2, string endpoint, string feedbackURI, bytes32 feedbackHash)',
]);

await main(async () => {
  await checkChain();
  const d = loadDeployments();
  if (!d.agent) throw new Abort('no agent recorded yet.');
  const agentId = BigInt(d.agent.agentId);
  const gasPrice = await publicClient.getGasPrice();
  const fmt = (gas: bigint) =>
    `${gas.toLocaleString('en-US')} gas = ${formatEther(gas * gasPrice)} tBNB at ${formatGwei(gasPrice)} gwei`;

  // (a) A brand-new address (no balance, never a client of this agent: the first feedback also
  // appends the client to the registry's _clients list, the most expensive case).
  const fresh = privateKeyToAccount(generatePrivateKey()).address;
  const args = [agentId, 100n, 0, 'starred', '', '', '', `0x${'00'.repeat(32)}` as Hex] as const;
  const fbGas = await publicClient.estimateContractGas({
    address: ADDRESSES.reputationRegistry,
    abi: repAbi,
    functionName: 'giveFeedback',
    args,
    account: fresh,
  });
  const fundGas = await publicClient.estimateGas({ account: loadAccount().address, to: fresh, value: 1n });
  console.log(`(a) giveFeedback from fresh wallet ${fresh}: ${fmt(fbGas)}`);
  console.log(`    plus funding that wallet (plain transfer): ${fmt(fundGas)}`);
  console.log(
    `    per sybil wallet ~${formatEther((fbGas + fundGas) * gasPrice)} tBNB; x20 ~${formatEther(20n * (fbGas + fundGas) * gasPrice)} tBNB`,
  );

  // (b) Encrypted submission against the deployed probe (estimate only; the input is never sent).
  if (!d.probe) throw new Abort('no probe recorded yet.');
  const account = loadAccount();
  const { abi } = readArtifact('probe/EncryptedProbe.sol', 'EncryptedProbe');
  const stage = Number(await publicClient.readContract({ address: d.probe.address, abi, functionName: 'stage' }));
  if (stage !== 0 && stage !== 3) {
    console.log('(b) skipped: the probe has an open round, so submit() would revert in an estimate.');
    return;
  }
  const chain = { ...zamaBscTestnet, network: RPC_URL } as const;
  const sdk = new ZamaSDK(
    createConfig({
      chains: [chain],
      publicClient,
      walletClient: walletClientFor(account),
      storage: memoryStorage,
      relayers: { [chain.id]: node() },
    }),
  );
  try {
    const { encryptedValues, inputProof } = await sdk.encrypt({
      values: [
        { value: 250_000_000n, type: 'euint64' },
        { value: 100_000_000n, type: 'euint64' },
      ],
      contractAddress: d.probe.address,
      userAddress: account.address,
    });
    const subGas = await publicClient.estimateContractGas({
      address: d.probe.address,
      abi,
      functionName: 'submit',
      args: [encryptedValues[0] as Hex, encryptedValues[1] as Hex, inputProof],
      account,
    });
    console.log(`(b) encrypted submission (probe.submit: 2 x euint64 in, 1 compare, 1 select, ACL): ${fmt(subGas)}`);
  } finally {
    sdk.terminate();
  }
});
