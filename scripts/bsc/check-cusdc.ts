// Read-only: can anyone obtain test cUSDC (cUSDCMock) on BSC testnet?
// Uses eth_call / getCode only. Sends no transaction and changes no state.
// Run: npm run bsc:check-cusdc
import {
  createPublicClient,
  encodeFunctionData,
  getAddress,
  http,
  parseAbi,
  toFunctionSelector,
  type Address,
} from 'viem';
import { privateKeyToAccount, generatePrivateKey } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';

import { ADDRESSES, RPC_URL } from '../lib/config.js';

const client = createPublicClient({ chain: bscTestnet, transport: http(RPC_URL) });
const IMPL_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';

const wrapperAbi = parseAbi([
  'function underlying() view returns (address)',
  'function rate() view returns (uint256)',
  'function decimals() view returns (uint8)',
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function paused() view returns (bool)',
  'function owner() view returns (address)',
  'function maxTotalSupply() view returns (uint256)',
  'function wrap(address to, uint256 amount)',
]);
const erc20Abi = parseAbi([
  'function name() view returns (string)',
  'function symbol() view returns (string)',
  'function decimals() view returns (uint8)',
  'function totalSupply() view returns (uint256)',
  'function balanceOf(address) view returns (uint256)',
  'function mint(address to, uint256 amount)',
]);

// A throwaway address with no funds and no history: if it can mint, anyone can.
const stranger = privateKeyToAccount(generatePrivateKey()).address;

async function simulate(label: string, to: Address, data: `0x${string}`, from: Address) {
  try {
    await client.call({ account: from, to, data });
    console.log(`  OK      ${label}`);
    return true;
  } catch (e) {
    const msg = (e as { shortMessage?: string; details?: string }).details ?? (e as Error).message;
    console.log(`  REVERTS ${label}  -> ${String(msg).split('\n')[0]}`);
    return false;
  }
}

const w = ADDRESSES.cUSDCMock;
const implSlot = await client.getStorageAt({ address: w, slot: IMPL_SLOT });
const impl = getAddress(`0x${(implSlot ?? '0x').slice(-40)}`);
const read = <T>(fn: string) =>
  client.readContract({ address: w, abi: wrapperAbi, functionName: fn as never }) as Promise<T>;

const underlying = await read<Address>('underlying');
console.log('cUSDCMock (ERC-7984 wrapper)');
console.log(`  proxy ${w}  implementation ${impl}`);
console.log(`  name "${await read('name')}"  symbol ${await read('symbol')}  decimals ${await read('decimals')}`);
console.log(`  underlying ${underlying}  rate ${await read('rate')}  paused ${await read('paused')}`);
console.log(`  owner ${await read('owner')} (Zama BNB_TESTNET_DAO per protocol registry)`);

const code = ((await client.getCode({ address: underlying })) ?? '0x').toLowerCase();
const has = (sig: string) => code.includes(`63${toFunctionSelector(`function ${sig}`).slice(2)}`);
console.log(`\nUnderlying ERC-20 ${underlying} (${(code.length - 2) / 2} bytes of code, not a proxy)`);
const ur = <T>(fn: string, args: unknown[] = []) =>
  client.readContract({
    address: underlying,
    abi: erc20Abi,
    functionName: fn as never,
    args: args as never,
  }) as Promise<T>;
const decimals = await ur<number>('decimals');
console.log(
  `  name "${await ur('name')}"  symbol ${await ur('symbol')}  decimals ${decimals}  totalSupply ${await ur('totalSupply')}`,
);
for (const sig of ['mint(address,uint256)', 'owner()', 'hasRole(bytes32,address)', 'paused()']) {
  console.log(`  ${has(sig) ? 'has   ' : 'lacks '} ${sig}`);
}

// Unknown zero-argument selectors in the dispatcher: read them as uint256 views (likely the mint cap).
for (const sel of ['0x239c70ae', '0xbea5a5fa'] as const) {
  try {
    const ret = await client.call({ to: underlying, data: sel });
    const v = ret.data ? BigInt(ret.data) : undefined;
    console.log(`  view ${sel}() -> ${v} (${v === undefined ? '-' : Number(v) / 10 ** decimals} tokens)`);
  } catch {
    console.log(`  view ${sel}() -> reverts with no args`);
  }
}

console.log(`\nDry runs (eth_call from a fresh, unfunded address ${stranger}):`);
const unit = 10n ** BigInt(decimals);
const mintData = (amount: bigint) =>
  encodeFunctionData({ abi: erc20Abi, functionName: 'mint', args: [stranger, amount] });
const small = await simulate(`mint(stranger, 1,000 USDCMock)`, underlying, mintData(1_000n * unit), stranger);
await simulate(`mint(stranger, 1,000,000 USDCMock)`, underlying, mintData(1_000_000n * unit), stranger);
await simulate(`mint(stranger, 1,000,001 USDCMock)`, underlying, mintData(1_000_001n * unit), stranger);
const wrapData = encodeFunctionData({ abi: wrapperAbi, functionName: 'wrap', args: [stranger, 1n * unit] });
await simulate(
  `cUSDCMock.wrap(stranger, 1 USDCMock) with no balance/approval (expected to revert)`,
  w,
  wrapData,
  stranger,
);

const bal = await ur<bigint>('balanceOf', [stranger]);
console.log(`\nState unchanged: stranger's USDCMock balance is still ${bal}.`);
console.log(
  small
    ? '\nRESULT: anyone can mint USDCMock, approve cUSDCMock, then wrap() it into cUSDCMock (rate 1).'
    : '\nRESULT: USDCMock mint is not open to arbitrary callers; plan our own ERC-7984 test token.',
);
