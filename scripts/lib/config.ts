// Shared settings for the BSC testnet scripts. Every address here was checked
// against its source on 30 Dec 2026 (see docs/notes and docs/PHASE0_REPORT.md).
import 'dotenv/config';

import { getAddress } from 'viem';

/** Public BSC testnet RPC that the Zama SDK's `bscTestnet` preset uses. Override with BSC_TESTNET_RPC_URL. */
export const DEFAULT_RPC_URL = 'https://bsc-testnet.bnbchain.org';
export const RPC_URL = process.env.BSC_TESTNET_RPC_URL?.trim() || DEFAULT_RPC_URL;
export const CHAIN_ID = 97;
export const EXPLORER = 'https://testnet.bscscan.com';

export const ADDRESSES = {
  // ERC-8004 registries (github.com/erc-8004/erc-8004-contracts README, "BSC Testnet")
  identityRegistry: getAddress('0x8004A818BFB912233c491871b3d84c89A494BD9e'),
  reputationRegistry: getAddress('0x8004B663056A597Dffe9eCcC1965A193B7388713'),
  // Zama protocol registry (github.com/zama-ai/protocol-registry testnet.json, bsc_testnet)
  cUSDCMock: getAddress('0xbD875FBC6048461f703691793049Da082CeF9e78'),
  // cUSDCMock.underlying(): USDCMock, public mint(address,uint256), max 1,000,000 tokens per call (docs/notes/cusdc-route.md)
  usdcMock: getAddress('0xF468c93b4F9c5Fc72698d0674B7C5c61ceD124DC'),
  zamaAcl: getAddress('0x9Adac873Ae2f737AF011f0778305Cff0B220ac36'),
  zamaKmsVerifier: getAddress('0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB'),
  zamaHcuLimit: getAddress('0x7bDfa66E82659de3e47C6bc69E97B82f7142441E'),
  zamaWrapperRegistry: getAddress('0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43'),
} as const;

export const FEEDBACK_TAG1 = 'verified-spend';
export const FEEDBACK_TAG2 = 'phase0-probe';
export const PRODUCT_TAG2 = 'fhe-band-v1';

/** Phase 1 default parameters (docs/design/phase1-contracts.md). */
export const PARAMS = {
  feeBps: 200n,
  cap: 1_000_000_000n, // 1,000 cUSDC (6 decimals)
  minPayment: 1_000_000n, // 1 cUSDC
  minReal: 3,
  publishEvery: 3n,
} as const;

export const txLink = (hash: string) => `${EXPLORER}/tx/${hash}`;
export const addrLink = (addr: string) => `${EXPLORER}/address/${addr}`;
