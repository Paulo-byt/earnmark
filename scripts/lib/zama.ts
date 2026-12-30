// Zama SDK (@zama-fhe/sdk, Node transport) for a given script wallet: encryption of inputs,
// public decryption with KMS proof, and user decryption (EIP-712 permit signed locally, no gas).
// Same configuration that worked in Phase 0 (scripts/bsc/probe-run.ts).
import { ZamaSDK, memoryStorage } from '@zama-fhe/sdk';
import { bscTestnet as zamaBscTestnet } from '@zama-fhe/sdk/chains';
import { node } from '@zama-fhe/sdk/node';
import { createConfig } from '@zama-fhe/sdk/viem';
import type { Address, Hex } from 'viem';
import type { PrivateKeyAccount } from 'viem/accounts';

import { publicClient, walletClientFor } from './chain.js';
import { RPC_URL } from './config.js';

export const zamaChain = { ...zamaBscTestnet, network: RPC_URL } as const;

export function makeSdk(account: PrivateKeyAccount) {
  return new ZamaSDK(
    createConfig({
      chains: [zamaChain],
      publicClient,
      walletClient: walletClientFor(account),
      storage: memoryStorage,
      relayers: { [zamaChain.id]: node() },
    }),
  );
}

export type Sdk = ReturnType<typeof makeSdk>;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Encrypts one uint64 for `contractAddress`, bound to `userAddress` (the future msg.sender). */
export async function encryptU64(sdk: Sdk, value: bigint, contractAddress: Address, userAddress: Address) {
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ value, type: 'euint64' }],
    contractAddress,
    userAddress,
  });
  return { handle: encryptedValues[0] as Hex, inputProof: inputProof as Hex };
}

export async function encryptU8(sdk: Sdk, value: number, contractAddress: Address, userAddress: Address) {
  const { encryptedValues, inputProof } = await sdk.encrypt({
    values: [{ value: BigInt(value), type: 'euint8' }],
    contractAddress,
    userAddress,
  });
  return { handle: encryptedValues[0] as Hex, inputProof: inputProof as Hex };
}

/** Public decryption with KMS proof; retries for a few minutes while the coprocessors catch up. */
export async function publicDecrypt(sdk: Sdk, handle: Hex, log = console.log) {
  const deadline = Date.now() + 5 * 60_000;
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await sdk.decryption.decryptPublicValues([handle]);
      return { value: r.clearValues[handle as keyof typeof r.clearValues], proof: r.decryptionProof as Hex };
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      if (Date.now() > deadline) throw new Error(`public decryption still failing after 5 minutes: ${msg}`);
      log(`    public decryption attempt ${attempt} not ready (${msg.split('\n')[0].slice(0, 140)}); retrying in 15s`);
      await sleep(15_000);
    }
  }
}

/** User decryption of handles held by `contractAddress`, as the SDK's wallet. Retries while not ready. */
export async function userDecrypt(sdk: Sdk, handle: Hex, contractAddress: Address, log = console.log) {
  const deadline = Date.now() + 3 * 60_000;
  for (let attempt = 1; ; attempt++) {
    try {
      const values = await sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress }]);
      return values[handle as keyof typeof values];
    } catch (e) {
      const msg = (e as Error).message ?? String(e);
      // An ACL refusal is final: do not retry it.
      if (/not authorized|not allowed|unauthorized|acl/i.test(msg) || Date.now() > deadline) throw e;
      log(`    user decryption attempt ${attempt} failed (${msg.split('\n')[0].slice(0, 140)}); retrying in 15s`);
      await sleep(15_000);
    }
  }
}
