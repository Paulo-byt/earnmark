// Shared helpers for the BSC testnet scripts: key loading (never printed), clients,
// balance and cost preflight, artifacts, and the deployments/bscTestnet.json record.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

import {
  type Abi,
  type Address,
  type Hash,
  type Hex,
  type TransactionReceipt,
  createPublicClient,
  createWalletClient,
  encodeDeployData,
  formatEther,
  formatGwei,
  http,
} from 'viem';
import { type PrivateKeyAccount, privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';

import { CHAIN_ID, RPC_URL, txLink } from './config.js';

export const ROOT = path.resolve(import.meta.dirname, '..', '..');
/** Phase 2 scripts only send transactions with --yes (given after the user approved the printed batch). */
export const CONFIRMED = process.argv.includes('--yes');
export const DRY_RUN = process.argv.includes('--dry-run') || !CONFIRMED;

/** Gas is estimated, then multiplied by this before comparing with the balance. */
const SAFETY = 1.3;

export class Abort extends Error {}

/** Run a script body; print a plain message and exit 1 on failure. */
export async function main(fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    if (e instanceof Abort) {
      console.error(`\nABORTED: ${e.message}`);
    } else {
      console.error('\nFAILED:', (e as { shortMessage?: string }).shortMessage ?? (e as Error).message ?? e);
    }
    process.exitCode = 1;
  }
  // The Zama SDK's Node transport leaves worker threads alive after sdk.terminate(), which keeps
  // the process open forever (seen on the first testnet run). Every step is done and recorded by
  // now, so exit explicitly.
  process.exit(process.exitCode ?? 0);
}

export const publicClient = createPublicClient({ chain: bscTestnet, transport: http(RPC_URL) });

/** Loads DEPLOYER_PRIVATE_KEY from .env. The key itself is never printed or logged. */
export function loadAccount(): PrivateKeyAccount {
  const raw = process.env.DEPLOYER_PRIVATE_KEY?.trim();
  if (!raw) {
    throw new Abort('DEPLOYER_PRIVATE_KEY is empty. Paste the test wallet key after DEPLOYER_PRIVATE_KEY= in .env.');
  }
  const hex = raw.startsWith('0x') ? raw : `0x${raw}`;
  if (!/^0x[0-9a-fA-F]{64}$/.test(hex)) {
    throw new Abort('DEPLOYER_PRIVATE_KEY in .env is not 64 hex characters (with or without 0x).');
  }
  return privateKeyToAccount(hex as Hex);
}

/**
 * For --dry-run before the key is in .env: estimates can come from any address, so fall back
 * to a placeholder. Real runs always use loadAccount().
 */
export function dryRunAddress(): { address: Address; placeholder: boolean } {
  try {
    return { address: loadAccount().address, placeholder: false };
  } catch {
    return { address: '0x000000000000000000000000000000000000dEaD', placeholder: true };
  }
}

export function walletClientFor(account: PrivateKeyAccount) {
  return createWalletClient({ account, chain: bscTestnet, transport: http(RPC_URL) });
}

export async function checkChain() {
  const id = await publicClient.getChainId();
  if (id !== CHAIN_ID) throw new Abort(`RPC ${RPC_URL} is chain ${id}, expected ${CHAIN_ID} (BSC testnet).`);
}

export type Step = { name: string; gas: bigint; note?: string };

/**
 * Prints the balance, the gas price and the estimated cost of each step, and aborts
 * if the balance does not cover the total with a 30% margin.
 */
export async function preflight(address: Address, steps: Step[]) {
  await checkChain();
  const [balance, gasPrice] = await Promise.all([publicClient.getBalance({ address }), publicClient.getGasPrice()]);
  console.log(`Network   BSC testnet (chain ${CHAIN_ID}) via ${RPC_URL}`);
  console.log(`Wallet    ${address}`);
  console.log(`Balance   ${formatEther(balance)} tBNB`);
  console.log(`Gas price ${formatGwei(gasPrice)} gwei`);
  let total = 0n;
  for (const s of steps) {
    const cost = s.gas * gasPrice;
    total += cost;
    console.log(
      `  - ${s.name}: ~${s.gas.toLocaleString('en-US')} gas = ${formatEther(cost)} tBNB${s.note ? `  (${s.note})` : ''}`,
    );
  }
  const needed = (total * BigInt(Math.round(SAFETY * 100))) / 100n;
  console.log(`Estimated total ${formatEther(total)} tBNB (needs ${formatEther(needed)} with a 30% margin)`);
  if (balance < needed) {
    throw new Abort(
      `balance ${formatEther(balance)} tBNB is below the ${formatEther(needed)} tBNB needed. Top up the wallet from a BSC testnet faucet and run again.`,
    );
  }
  return { balance, gasPrice, total };
}

/** Re-checks the balance right before one transaction. */
export async function ensureFunds(address: Address, gas: bigint, gasPrice: bigint, label: string) {
  const balance = await publicClient.getBalance({ address });
  const needed = (gas * gasPrice * BigInt(Math.round(SAFETY * 100))) / 100n;
  if (balance < needed) {
    throw new Abort(`${label}: balance ${formatEther(balance)} tBNB is below ${formatEther(needed)} tBNB. Stopping.`);
  }
}

export function readArtifact(sourcePath: string, name: string): { abi: Abi; bytecode: Hex } {
  const file = path.join(ROOT, 'artifacts', 'contracts', sourcePath, `${name}.json`);
  if (!existsSync(file)) throw new Abort(`missing ${file}. Run "npm run compile" first.`);
  const j = JSON.parse(readFileSync(file, 'utf8')) as { abi: Abi; bytecode: Hex };
  return { abi: j.abi, bytecode: j.bytecode };
}

// ---------------------------------------------------------------------------------------------
// deployments/bscTestnet.json
// ---------------------------------------------------------------------------------------------

export type TxRecord = {
  label: string;
  hash: Hash;
  block: string;
  gasUsed: string;
  gasPriceGwei: string;
  costTbnb: string;
  status: string;
  link: string;
  at: string;
};

export type RunRecord = {
  round: string;
  a: string;
  b: string;
  submitTx?: Hash;
  bandHandle?: Hex;
  band?: number;
  finalizeTx?: Hash;
  agentId?: string;
  postTx?: Hash;
  feedbackIndex?: string;
};

export type DeployedContract = { address: Address; deployTx: Hash; block: string; args: string[] };

export type Deployments = {
  chainId: number;
  /** Phase 0 probe and its agent (agent 3523 carries probe feedback: never reuse it for the demo). */
  probe?: { address: Address; deployer: Address; deployTx: Hash; block: string };
  agent?: { agentId: string; owner: Address; registerTx: Hash; agentURIBytes: number; registrationFile: string };
  runs: RunRecord[];
  /** Phase 2 product deployment. */
  product?: {
    token: Address;
    tokenKind: 'cUSDCMock' | 'own';
    deployer: Address;
    params: Record<string, string>;
    contracts: Partial<Record<'FeeVault' | 'ReviewCheckout' | 'ReviewBook' | 'ScorePublisher' | 'TestCUSD', DeployedContract>>;
    wiring: { setReviewBook?: Hash; setScorePublisher?: Hash };
  };
  demoAgent?: { agentId: string; owner: Address; registerTx: Hash; agentURIBytes: number; name: string };
  tokenCheck?: Record<string, string>;
  txs: TxRecord[];
};

const DEPLOYMENTS_FILE = path.join(ROOT, 'deployments', 'bscTestnet.json');

export function loadDeployments(): Deployments {
  if (!existsSync(DEPLOYMENTS_FILE)) return { chainId: CHAIN_ID, runs: [], txs: [] };
  return JSON.parse(readFileSync(DEPLOYMENTS_FILE, 'utf8')) as Deployments;
}

export function saveDeployments(d: Deployments) {
  mkdirSync(path.dirname(DEPLOYMENTS_FILE), { recursive: true });
  writeFileSync(DEPLOYMENTS_FILE, `${JSON.stringify(d, null, 2)}\n`);
}

type Call = {
  address: Address;
  abi: Abi | readonly unknown[];
  functionName: string;
  args?: readonly unknown[];
};

/** Where a transaction record goes: deployments/bscTestnet.json by default, or another log (the eval state). */
export type TxLog = { txs: TxRecord[] };
export type Saver = () => void;

/**
 * Simulates (eth_call), estimates, re-checks funds, sends with a 20% gas margin and records the receipt.
 * A simulated revert throws before any gas is spent.
 */
export async function sendCall(d: TxLog, label: string, account: PrivateKeyAccount, call: Call, save?: Saver) {
  const wallet = walletClientFor(account);
  await publicClient.simulateContract({ ...call, account } as never);
  const gas = await publicClient.estimateContractGas({ ...call, account } as never);
  const gasPrice = await publicClient.getGasPrice();
  await ensureFunds(account.address, gas, gasPrice, label);
  const hash = await wallet.writeContract({ ...call, gas: (gas * 12n) / 10n, gasPrice } as never);
  return waitAndRecord(d, label, hash, save);
}

/** Deploys bytecode + constructor args after an on-chain estimate; returns the address and receipt. */
export async function deployContract(
  d: Deployments,
  label: string,
  account: PrivateKeyAccount,
  art: { abi: Abi; bytecode: Hex },
  args: readonly unknown[],
) {
  const wallet = walletClientFor(account);
  const gas = await publicClient.estimateGas({
    account,
    data: encodeDeployData({ abi: art.abi, bytecode: art.bytecode, args }),
  });
  const gasPrice = await publicClient.getGasPrice();
  await ensureFunds(account.address, gas, gasPrice, label);
  const hash = await wallet.deployContract({ abi: art.abi, bytecode: art.bytecode, args, gas: (gas * 12n) / 10n, gasPrice } as never);
  const receipt = await waitAndRecord(d, label, hash);
  if (!receipt.contractAddress) throw new Abort(`${label}: no contract address in the receipt.`);
  return { address: receipt.contractAddress, receipt };
}

/** Plain tBNB transfer (funding or sweeping a generated wallet). Simulated first like every other send. */
export async function sendValue(d: TxLog, label: string, account: PrivateKeyAccount, to: Address, value: bigint, save?: Saver, fixedGasPrice?: bigint) {
  const wallet = walletClientFor(account);
  // A sweep computes `value` from one gas price reading; it must send with that same price.
  const gasPrice = fixedGasPrice ?? (await publicClient.getGasPrice());
  await publicClient.call({ account, to, value, gas: 21_000n, gasPrice });
  const balance = await publicClient.getBalance({ address: account.address });
  if (balance < value + 21_000n * gasPrice) throw new Abort(`${label}: balance ${formatEther(balance)} tBNB is too low. Stopping.`);
  const hash = await wallet.sendTransaction({ to, value, gas: 21_000n, gasPrice } as never);
  return waitAndRecord(d, label, hash, save);
}

/** Waits for the receipt, records gas and cost, and fails loudly on a revert. */
export async function waitAndRecord(d: TxLog, label: string, hash: Hash, save: Saver = () => saveDeployments(d as Deployments)): Promise<TransactionReceipt> {
  console.log(`  sent ${label}: ${txLink(hash)}`);
  const receipt = await publicClient.waitForTransactionReceipt({ hash, timeout: 180_000 });
  const cost = receipt.gasUsed * receipt.effectiveGasPrice;
  d.txs.push({
    label,
    hash,
    block: receipt.blockNumber.toString(),
    gasUsed: receipt.gasUsed.toString(),
    gasPriceGwei: formatGwei(receipt.effectiveGasPrice),
    costTbnb: formatEther(cost),
    status: receipt.status,
    link: txLink(hash),
    at: new Date().toISOString(),
  });
  save();
  console.log(
    `  mined in block ${receipt.blockNumber}: status ${receipt.status}, gas ${receipt.gasUsed}, cost ${formatEther(cost)} tBNB`,
  );
  if (receipt.status !== 'success') throw new Abort(`${label} reverted on chain (${txLink(hash)}).`);
  return receipt;
}
