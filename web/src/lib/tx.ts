// Sends one contract call from the connected wallet: simulate (eth_call) first so a call that would revert
// never reaches the wallet, estimate, send with a 20% gas margin, wait for the receipt.
import type { Abi, Address, Hash, TransactionReceipt } from 'viem';
import type { UseWalletClientReturnType } from 'wagmi';

import { publicClient } from './chain';

export type Call = { address: Address; abi: Abi | readonly unknown[]; functionName: string; args: readonly unknown[] };
type Wallet = NonNullable<UseWalletClientReturnType['data']>;

export async function sendCall(wallet: Wallet, call: Call, onSent?: (hash: Hash) => void): Promise<TransactionReceipt> {
  const account = wallet.account.address;
  await publicClient.simulateContract({ ...call, account } as never);
  const gas = await publicClient.estimateContractGas({ ...call, account } as never);
  const hash = await wallet.writeContract({ ...call, gas: (gas * 12n) / 10n, chain: wallet.chain } as never);
  onSent?.(hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (receipt.status !== 'success') throw new Error(`The transaction reverted on chain (${hash}).`);
  return receipt;
}
