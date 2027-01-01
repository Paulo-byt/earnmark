// Chain setup, small ABIs for the external contracts, formatting, and plain-language errors.
// Safe to import from server and client code (no browser APIs here).
import {
  BaseError,
  ChainMismatchError,
  ChainNotConfiguredError,
  ContractFunctionRevertedError,
  HttpRequestError,
  InsufficientFundsError,
  TimeoutError,
  UserRejectedRequestError,
  WaitForTransactionReceiptTimeoutError,
  createPublicClient,
  defineChain,
  http,
  parseAbi,
  type Hex,
} from 'viem';

import { ADDR, CHAIN_ID, EXPLORER, RPC_URL, checkoutAbi, reviewBookAbi, scorePublisherAbi } from '@/generated/deployment';

/** BSC testnet with the same public RPC the scripts and the Zama preset use (also offered to MetaMask). */
export const bscTestnet = defineChain({
  id: CHAIN_ID,
  name: 'BNB Smart Chain Testnet',
  nativeCurrency: { decimals: 18, name: 'BNB', symbol: 'tBNB' },
  rpcUrls: { default: { http: [RPC_URL] } },
  blockExplorers: { default: { name: 'BscScan', url: EXPLORER } },
  contracts: { multicall3: { address: '0xca11bde05977b3631167028862be2a173976ca11', blockCreated: 17422483 } },
  testnet: true,
});

export const publicClient = createPublicClient({ chain: bscTestnet, transport: http(RPC_URL) });

export const usdcAbi = parseAbi([
  'function mint(address to, uint256 amount)',
  'function approve(address spender, uint256 amount) returns (bool)',
  'function allowance(address owner, address spender) view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
]);

export const cusdcAbi = parseAbi([
  'function paused() view returns (bool)',
  'function wrap(address to, uint256 amount) returns (bytes32)',
  'function confidentialBalanceOf(address) view returns (bytes32)',
  'function confidentialTransferAndCall(address to, bytes32 encryptedAmount, bytes inputProof, bytes data) returns (bytes32)',
]);

/** The token call bubbles up our checkout's revert data, so decode with both ABIs. */
export const payAbi = [...cusdcAbi, ...checkoutAbi.filter((x) => x.type === 'error')] as const;

export const identityAbi = parseAbi([
  'function tokenURI(uint256) view returns (string)',
  'function ownerOf(uint256) view returns (address)',
  'function getAgentWallet(uint256) view returns (address)',
]);

export const reputationAbi = parseAbi([
  'function getClients(uint256 agentId) view returns (address[])',
  'function getSummary(uint256 agentId, address[] clientAddresses, string tag1, string tag2) view returns (uint64 count, int128 summaryValue, uint8 summaryValueDecimals)',
]);

export { ADDR, checkoutAbi, reviewBookAbi, scorePublisherAbi };

export const txUrl = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addrUrl = (a: string) => `${EXPLORER}/address/${a}`;
export const ZERO_HANDLE: Hex = `0x${'0'.repeat(64)}`;
export const isZeroHandle = (h: Hex | undefined) => !h || /^0x0*$/.test(h);

/** cUSDC and USDCMock both use 6 decimals. */
export const DECIMALS = 6;
export function parseAmount(text: string): bigint | null {
  const t = text.trim();
  if (!/^\d+(\.\d{1,6})?$/.test(t)) return null;
  const [whole, frac = ''] = t.split('.');
  return BigInt(whole) * 10n ** 6n + BigInt(frac.padEnd(6, '0'));
}
export function formatAmount(units: bigint): string {
  const whole = units / 10n ** 6n;
  const frac = (units % 10n ** 6n).toString().padStart(6, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole.toString();
}

/** Band b (1..9) = spend-weighted average in [(b+1)/2, (b+2)/2) stars; band 9 = exactly 5.0. */
export function bandRange(band: number): { low: number; high: number; text: string } {
  const low = (band + 1) / 2;
  if (band >= 9) return { low: 5, high: 5, text: '5.0 stars' };
  return { low, high: low + 0.5, text: `${low.toFixed(1)} to ${(low + 0.5).toFixed(1)} stars` };
}
export function starGlyphs(value: number): string {
  const full = Math.floor(value);
  const half = value - full >= 0.5 ? '½' : '';
  return '★'.repeat(full) + half + '☆'.repeat(Math.max(0, 5 - full - (half ? 1 : 0)));
}

/** The wallet can't pay the gas for a call (checked before the wallet opens). */
export class NoGasError extends Error {
  constructor(
    public balance: bigint,
    public need: bigint,
  ) {
    super('not enough tBNB for gas');
    this.name = 'NoGasError';
  }
}

/** Zama's relayer (browser encryption, user and public decryption) failed or didn't answer. Nothing was sent. */
export class RelayerError extends Error {
  constructor(
    public what: 'encrypt' | 'decrypt' | 'publish',
    public cause: unknown,
  ) {
    super(`relayer ${what} failed`);
    this.name = 'RelayerError';
  }
}

const tbnb = (wei: bigint) => (Number(wei) / 1e18).toFixed(6);

const ERROR_TEXT: Record<string, (args: readonly unknown[]) => string> = {
  ReceiptAlreadyUsed: (a) => `You already reviewed with receipt #${a[0]}. One payment buys one review: pay again to review again.`,
  NotReceiptPayer: (a) => `Only the customer who paid can review with receipt #${a[0]}, and it belongs to another wallet.`,
  UnknownReceipt: (a) => `Receipt #${a[0]} doesn’t exist. Only paying customers can review: pay the agent in step III to get a receipt.`,
  WrongAgent: (a) => `Receipt #${a[0]} paid agent ${a[1]}, not agent ${a[2]}.`,
  UnknownAgent: (a) => `Agent ${a[0]} is not registered.`,
  NotEnoughNewReviews: (a) => `Publishing needs ${a[2]} new reviews since the last publish; there are ${a[1]}.`,
  NoPendingPublish: () => 'Nothing to finalize: request a publish first.',
  BandOutOfRange: (a) => `Band ${a[0]} is out of range.`,
  ReviewBookNotSet: () => 'The checkout is not wired to the review book yet.',
  BadCallbackData: () => 'The payment data was malformed.',
};

const REJECTED = 'You said no in your wallet, so nothing was sent. Press the button again when you’re ready.';
const RELAYER_TEXT: Record<RelayerError['what'], string> = {
  encrypt: 'Zama’s relayer, which encrypts amounts and ratings for this app, isn’t responding. Nothing was sent and no tBNB was spent. Try again in a minute.',
  decrypt: 'Zama’s relayer, which decrypts your own values for you, isn’t responding. Nothing was sent and no tBNB was spent. Try again in a minute.',
  publish:
    'Zama’s relayer hasn’t returned the band yet. Your publish request is saved on chain: press “Publish band” again later to finish it (no new request is needed).',
};

/** Turns wallet / viem / contract / relayer errors into one plain sentence that says what to do next. */
export function explainError(e: unknown): string {
  if (e instanceof NoGasError)
    return `Your wallet has ${tbnb(e.balance)} tBNB, and this step needs about ${tbnb(e.need)} tBNB for gas. Get free test BNB (step I explains how), then try again. Nothing was sent.`;
  if (e instanceof RelayerError) {
    const inner = e.cause instanceof BaseError ? e.cause : null;
    if (inner?.walk((x) => x instanceof UserRejectedRequestError) || /user rejected|user denied|4001/i.test(String((e.cause as Error)?.message))) return REJECTED;
    return RELAYER_TEXT[e.what];
  }
  if (e instanceof BaseError) {
    if (e.walk((x) => x instanceof UserRejectedRequestError)) return REJECTED;
    const revert = e.walk((x) => x instanceof ContractFunctionRevertedError) as ContractFunctionRevertedError | null;
    const name = revert?.data?.errorName;
    if (name) return ERROR_TEXT[name]?.(revert.data?.args ?? []) ?? `The contract rejected this (${name}).`;
    if (revert?.reason) return `The contract rejected this: ${revert.reason}`;
    if (e.walk((x) => x instanceof InsufficientFundsError)) return 'Your wallet doesn’t have enough tBNB for gas. Get free test BNB (step I explains how), then try again.';
    if (e.walk((x) => x instanceof ChainMismatchError || x instanceof ChainNotConfiguredError))
      return 'Your wallet is on another network. Switch it to BNB Smart Chain testnet (step I), then try again.';
    if (e.walk((x) => x instanceof WaitForTransactionReceiptTimeoutError))
      return 'BSC testnet hasn’t confirmed your transaction after 3 minutes. It may still go through: open “View tx” to check, then refresh this page.';
    if (e.walk((x) => x instanceof HttpRequestError || x instanceof TimeoutError))
      return 'Couldn’t reach BSC testnet. Check your connection and try again; nothing new was sent.';
    if (/already pending|-32002/i.test(e.message)) return 'Your wallet already has a request open. Open your wallet to finish or close it, then try again.';
    return e.shortMessage;
  }
  const msg = (e as Error)?.message ?? String(e);
  if (/user rejected|user denied/i.test(msg)) return REJECTED;
  if (/already pending|-32002/.test(msg)) return 'Your wallet already has a request open. Open your wallet to finish or close it, then try again.';
  if (/failed to fetch|network ?error|load failed/i.test(msg)) return 'Couldn’t reach the network. Check your connection and try again; nothing new was sent.';
  return msg.split('\n')[0].slice(0, 300);
}
