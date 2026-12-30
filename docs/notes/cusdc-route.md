# Getting test cUSDC on BSC testnet

Checked on 30 Dec 2026 with `npm run bsc:check-cusdc`. The script only uses `eth_call` and `getCode`,
so it sends no transaction and changes no state.

## Result: route confirmed, no own token needed for Phase 1

Anyone can get cUSDCMock in three transactions from any funded wallet:

1. `USDCMock.mint(me, amount)`, where `amount` is at most 1,000,000 USDCMock (6 decimals) per call.
2. `USDCMock.approve(cUSDCMock, amount)`.
3. `cUSDCMock.wrap(me, amount)`, which mints `amount / rate()` cUSDCMock. `rate()` is 1.

## Evidence

| Item                     | Value                                                                                                                                                                                           |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| cUSDCMock proxy          | `0xbD875FBC6048461f703691793049Da082CeF9e78` ("Confidential USDC (Mock)", 6 decimals)                                                                                                           |
| cUSDCMock implementation | `0xc2200ccdB8900A7678F0223528536332c2496795`: Sourcify exact match, `ConfidentialWrapper` built on OpenZeppelin Confidential Contracts 0.5.3 `ERC7984ERC20Wrapper` and `@fhevm/solidity` 0.13.0 |
| Listed by Zama           | `BNB_CONFIDENTIAL_USDC_MOCK` in [zama-ai/protocol-registry](https://github.com/zama-ai/protocol-registry) `testnet.json`, with underlying `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`          |
| Underlying token         | `0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC`, "USD Coin (Mock)" / USDCMock, 6 decimals, not a proxy                                                                                             |
| Wrapper owner            | `0xE3c1b892…8d17` = Zama `BNB_TESTNET_DAO` (it can pause the wrapper)                                                                                                                           |
| `paused()`               | `false`                                                                                                                                                                                         |

The cUSDCMock implementation has **no mint or faucet function**. Its only way in is `wrap()`. The
verified code is:

```text
safeTransferFrom(underlying, msg.sender, this, roundedAmount)
_mint(to, amount / rate())
```

The underlying USDCMock has **no verified source** on Sourcify, and BscScan blocks automated reads.
Its Sepolia twin is listed by Zama as "Mock USDC. Minting restricted to 1M tokens". The deployed
bytecode was checked directly:

- `mint(address,uint256)` is present; `owner()`, `hasRole(...)` and `paused()` are absent, so there is
  no access control on mint.
- The zero-argument view `0x239c70ae` returns `1000000000000` (1,000,000 tokens): the per-call cap.
- Dry runs from a freshly generated, unfunded address:

| Dry run (`eth_call`)                           | Result                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------- |
| `mint(stranger, 1,000 USDCMock)`               | OK                                                               |
| `mint(stranger, 1,000,000 USDCMock)`           | OK                                                               |
| `mint(stranger, 1,000,001 USDCMock)`           | reverts `0x3a91f045(requested, cap = 1e12)`                      |
| `cUSDCMock.wrap(stranger, 1)` with no approval | reverts `ERC20InsufficientAllowance` (`0xfb8f41b2`), as expected |

## Gates that could close the route

- The DAO can `pause()` the wrapper, which blocks `wrap` and every confidential transfer.
- The wrapper has a blocklist (`isBlocked`, also checked against a deny-list selector on the
  underlying).
- Unverified underlying: if it is replaced or capped further, the dry run above will show it.
  Re-run `npm run bsc:check-cusdc` at the start of Phase 1.

## Phase 1 use (not built now)

- The checkout contract pulls payment with `confidentialTransferFrom`. Each payer must first call
  `cUSDCMock.setOperator(checkout, until)` (ERC-7984 operator, expiry in Unix seconds).
- Inside the contract, `FHE.fromExternal` the amount, then `FHE.allowTransient(amount, cUSDCMock)`,
  then `confidentialTransferFrom`. Credit the **returned** handle: an underfunded transfer moves
  an encrypted 0 instead of reverting.
- Per demo wallet: mint + approve + wrap + setOperator = 4 setup transactions before its first
  payment.

## Fallback plan (only if the route closes)

Deploy our own test token. Do not deploy it in Phase 0.

- `contracts/test/TestCUSD.sol`: OpenZeppelin Confidential Contracts `ERC7984` (same major version as
  the wrapper above, `@openzeppelin/confidential-contracts`) plus `ZamaBscConfig`, 6 decimals, and
  `mint(address to, uint64 amount)` limited to 1,000,000 units per call for anyone. Same
  `setOperator` / `confidentialTransferFrom` surface, so the checkout code does not change.
- Pin `@fhevm/solidity` through an `overrides` entry if the OpenZeppelin package pins another
  version (Zama skill guidance), and add mock-mode tests for mint, operator and transfer.
- Expected cost: one deployment of about 2–3M gas, about 0.0003 tBNB at 0.1 gwei.
