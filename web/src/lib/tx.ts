// Sends one contract call from the connected wallet: simulate (eth_call) first so a call that would revert
// never reaches the wallet, estimate, check there is enough tBNB for gas, send with a 20% gas margin, wait for
// the receipt.
import type { Abi, Address, Hash, TransactionReceipt } from 'viem';
import type { UseWalletClientReturnType } from 'wagmi';

import { NoGasError, publicClient } from './chain';

export type Call = { address: Address; abi: Abi | readonly unknown[]; functionName: string; args: readonly unknown[] };
type Wallet = NonNullable<UseWalletClientReturnType['data']>;
/** Called as the call moves on: checking (simulate + estimate), waiting for the wallet, sent. */
export type CallStages = { onCheck?: () => void; onWallet?: () => void; onSent?: (hash: Hash) => void };

export async function sendCall(wallet: Wallet, call: Call, stages?: CallStages | ((hash: Hash) => void)): Promise<TransactionReceipt> {
  const st: CallStages = typeof stages === 'function' ? { onSent: stages } : (stages ?? {});
  const account = wallet.account.address;
  st.onCheck?.();
  await publicClient.simulateContract({ ...call, account } as never);
  const gas = await publicClient.estimateContractGas({ ...call, account } as never);
  const limit = (gas * 12n) / 10n;
  // A node's gas estimate doesn't check the balance, and a wallet with no tBNB fails with a confusing message,
  // so check here and say it plainly before the wallet opens.
  const [balance, gasPrice] = await Promise.all([publicClient.getBalance({ address: account }), publicClient.getGasPrice()]);
  const need = limit * gasPrice;
  if (balance < need) throw new NoGasError(balance, need);
  st.onWallet?.();
  const hash = await wallet.writeContract({ ...call, gas: limit, chain: wallet.chain } as never);
  st.onSent?.(hash);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
  if (receipt.status !== 'success') throw new Error(`The transaction reverted on chain (${hash}).`);
  return receipt;
}
