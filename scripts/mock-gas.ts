// Measures gas of each probe call on the in-process mock FHEVM (no testnet, no keys).
// Mock host contracts are not the deployed BSC ones, so treat these as first estimates only;
// the testnet scripts re-estimate against the real chain before sending.
// Run: npx hardhat run scripts/mock-gas.ts
import { network } from 'hardhat';
import type { Hex } from 'viem';

const { fhevm, viem } = await network.create();
const publicClient = await viem.getPublicClient();
const [owner, agentOwner] = await viem.getWalletClients();

const gas = async (hash: Hex) => (await publicClient.waitForTransactionReceipt({ hash })).gasUsed;

const registry = await viem.deployContract('MockReputationRegistry');
await registry.write.setAgentOwner([1n, agentOwner.account.address]);
const { contract: probe, deploymentTransaction } = await viem.sendDeploymentTransaction('EncryptedProbe', [
  registry.address,
]);
const deployGas = await gas(deploymentTransaction.hash);

const { encryptedValues, inputProof } = await fhevm.client.encryptValues({
  values: [
    { type: 'euint64', value: 1_500n },
    { type: 'euint64', value: 1_000n },
  ],
  contractAddress: probe.address,
  userAddress: owner.account.address,
});
const submitGas = await gas(
  await probe.write.submit([encryptedValues[0] as Hex, encryptedValues[1] as Hex, inputProof as Hex]),
);
const pub = await fhevm.helpers.decryptPublicUint8WithSignatures({ euint8: await probe.read.getBand() });
const finalizeGas = await gas(await probe.write.finalize([pub.clearValue, pub.checkSignaturesArgs.decryptionProof]));
const postGas = await gas(await probe.write.postToRegistry([1n]));

console.log(
  JSON.stringify(
    {
      deployGas: String(deployGas),
      submitGas: String(submitGas),
      finalizeGas: String(finalizeGas),
      postToRegistryGas_mockRegistry: String(postGas),
    },
    null,
    2,
  ),
);
