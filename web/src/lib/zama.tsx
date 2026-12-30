'use client';
// Zama SDK in the browser: web() relayer (WASM, single-threaded without COOP/COEP), IndexedDB storage for the
// user-decryption key pair, the connected MetaMask account as signer. Built only on the client (dynamic
// imports), rebuilt when the account or network changes. Same SDK calls as scripts/lib/zama.ts.
import type { ZamaSDK } from '@zama-fhe/sdk';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Address, Hex, PublicClient, WalletClient } from 'viem';
import { useConnection, useWalletClient } from 'wagmi';

import { CHAIN_ID, RPC_URL } from '@/generated/deployment';
import { explainError, publicClient } from './chain';

type ZamaState = { sdk: ZamaSDK | null; error: string | null };
const ZamaContext = createContext<ZamaState>({ sdk: null, error: null });

export function ZamaSdkProvider({ children }: { children: ReactNode }) {
  const { address, chainId } = useConnection();
  const { data: walletClient } = useWalletClient({ chainId: CHAIN_ID });
  const [state, setState] = useState<ZamaState>({ sdk: null, error: null });

  useEffect(() => {
    if (!walletClient || !address || chainId !== CHAIN_ID) {
      setState({ sdk: null, error: null });
      return;
    }
    let cancelled = false;
    let sdk: ZamaSDK | null = null;
    (async () => {
      const [{ ZamaSDK, indexedDBStorage }, { web }, { createConfig }, { bscTestnet: preset }] = await Promise.all([
        import('@zama-fhe/sdk'),
        import('@zama-fhe/sdk/web'),
        import('@zama-fhe/sdk/viem'),
        import('@zama-fhe/sdk/chains'),
      ]);
      if (cancelled) return;
      const chain = { ...preset, network: RPC_URL } as const;
      sdk = new ZamaSDK(
        createConfig({
          chains: [chain],
          publicClient: publicClient as unknown as PublicClient,
          walletClient: walletClient as unknown as WalletClient,
          storage: indexedDBStorage,
          relayers: { [chain.id]: web() },
        }),
      );
      setState({ sdk, error: null });
    })().catch((e) => !cancelled && setState({ sdk: null, error: `Could not start the Zama SDK: ${explainError(e)}` }));
    return () => {
      cancelled = true;
      sdk?.terminate();
    };
  }, [walletClient, address, chainId]);

  return <ZamaContext.Provider value={state}>{children}</ZamaContext.Provider>;
}

export const useZama = () => useContext(ZamaContext);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Encrypts one value for `contractAddress`, bound to `userAddress` (the future msg.sender). */
export async function encryptOne(sdk: ZamaSDK, type: 'euint64' | 'euint8', value: bigint, contractAddress: Address, userAddress: Address) {
  const { encryptedValues, inputProof } = await sdk.encrypt({ values: [{ value, type }], contractAddress, userAddress });
  return { handle: encryptedValues[0] as Hex, inputProof: inputProof as Hex };
}

const isAclRefusal = (msg: string) => /not authorized|not allowed|unauthorized|acl|permission/i.test(msg);

/** User decryption (EIP-712 signature once, no gas). Retries for up to 2 minutes while the network catches up. */
export async function userDecrypt(sdk: ZamaSDK, handle: Hex, contractAddress: Address, onRetry?: (n: number) => void) {
  const deadline = Date.now() + 120_000;
  for (let attempt = 1; ; attempt++) {
    try {
      const values = await sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress }]);
      return values[handle as keyof typeof values] as bigint | boolean;
    } catch (e) {
      const msg = explainError(e);
      if (isAclRefusal(msg) || /rejected/i.test(msg) || Date.now() > deadline) throw e;
      onRetry?.(attempt);
      await sleep(10_000);
    }
  }
}

/** Public decryption with the KMS proof. Retries for up to 5 minutes while the coprocessors catch up. */
export async function publicDecrypt(sdk: ZamaSDK, handle: Hex, onRetry?: (n: number, why: string) => void) {
  const deadline = Date.now() + 5 * 60_000;
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await sdk.decryption.decryptPublicValues([handle]);
      return { value: r.clearValues[handle as keyof typeof r.clearValues], proof: r.decryptionProof as Hex };
    } catch (e) {
      if (Date.now() > deadline) throw e;
      onRetry?.(attempt, explainError(e));
      await sleep(15_000);
    }
  }
}
