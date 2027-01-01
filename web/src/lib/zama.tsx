'use client';
// Zama SDK in the browser: web() relayer (WASM, single-threaded without COOP/COEP), IndexedDB storage for the
// user-decryption key pair, the connected MetaMask account as signer. Built only on the client (dynamic
// imports), rebuilt when the account or network changes. Same SDK calls as scripts/lib/zama.ts.
import type { ZamaSDK } from '@zama-fhe/sdk';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { BaseError, UserRejectedRequestError, type Address, type Hex, type PublicClient, type WalletClient } from 'viem';
import { useConnection, useWalletClient } from 'wagmi';

import { CHAIN_ID, RPC_URL } from '@/generated/deployment';
import { RelayerError, explainError, publicClient } from './chain';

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

const isRejection = (e: unknown) =>
  (e instanceof BaseError && !!e.walk((x) => x instanceof UserRejectedRequestError)) || /user rejected|user denied|\b4001\b/i.test(String((e as Error)?.message));
const isAclRefusal = (e: unknown) => /not authorized|not allowed|unauthorized|\bacl\b|permission/i.test(String((e as Error)?.message));

/** Encrypts one value for `contractAddress`, bound to `userAddress` (the future msg.sender). Runs in the browser and
 *  fetches Zama's public key and a proof from the relayer; failures become a RelayerError (nothing was sent). */
export async function encryptOne(sdk: ZamaSDK, type: 'euint64' | 'euint8', value: bigint, contractAddress: Address, userAddress: Address) {
  try {
    const { encryptedValues, inputProof } = await sdk.encrypt({ values: [{ value, type }], contractAddress, userAddress });
    return { handle: encryptedValues[0] as Hex, inputProof: inputProof as Hex };
  } catch (e) {
    throw new RelayerError('encrypt', e);
  }
}

/** User decryption (EIP-712 signature once, no gas). Retries every 10 s for up to 2 minutes while the network
 *  catches up; a refusal in the wallet or an access refusal stops at once. */
export async function userDecrypt(sdk: ZamaSDK, handle: Hex, contractAddress: Address, onRetry?: (n: number) => void) {
  const deadline = Date.now() + 120_000;
  for (let attempt = 1; ; attempt++) {
    try {
      const values = await sdk.decryption.decryptValues([{ encryptedValue: handle, contractAddress }]);
      return values[handle as keyof typeof values] as bigint | boolean;
    } catch (e) {
      if (isRejection(e)) throw e;
      if (isAclRefusal(e)) throw new Error('Only the wallet this value belongs to can decrypt it.');
      if (Date.now() > deadline) throw new RelayerError('decrypt', e);
      onRetry?.(attempt);
      await sleep(10_000);
    }
  }
}

/** Public decryption with the KMS proof. Retries every 15 s for up to 5 minutes while the coprocessors catch up. */
export async function publicDecrypt(sdk: ZamaSDK, handle: Hex, onRetry?: (n: number) => void) {
  const deadline = Date.now() + 5 * 60_000;
  for (let attempt = 1; ; attempt++) {
    try {
      const r = await sdk.decryption.decryptPublicValues([handle]);
      return { value: r.clearValues[handle as keyof typeof r.clearValues], proof: r.decryptionProof as Hex };
    } catch (e) {
      if (Date.now() > deadline) throw new RelayerError('publish', e);
      onRetry?.(attempt);
      await sleep(15_000);
    }
  }
}
