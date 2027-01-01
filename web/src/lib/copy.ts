// Shared copy. Encrypted amounts are never shown as a number.
export const SEALED_AMOUNT = '●●●●\u00a0cUSDC';
// Main site address. The old https://verified-spend-reviews.vercel.app keeps working as an alternate.
export const SITE_URL = 'https://earnmark-app.vercel.app';
// "Why it matters" stats come from the Phase 3 brief; the paper: Xiong et al., "Can Trustless Agents Be Trusted?
// An Empirical Study of the ERC-8004 Decentralized AI Agent Ecosystem". All three were checked against the paper on
// 2026-12-31: 59.2% (BSC reviewers), 100% (§7.4: no payment proof or task linkage), $0.0042 (introduction: the
// median cost to fabricate or destroy a reputation on BSC, not the cost of one review).
export const STATS_SOURCE = 'Source: arXiv 2606.26028, measured on BNB Smart Chain: 100% from §7.4, $0.0042 from the introduction.';
export const STATS_SOURCE_URL = 'https://arxiv.org/abs/2606.26028';

// Free tBNB. Checked 2027-01-01 against https://docs.bnbchain.org/bnb-smart-chain/developers/faucet/ and the faucet
// page: the web faucet needs 0.002 BNB on BSC mainnet in the address and gives up to 0.3 tBNB a day; the docs name
// @bnbchain_official_bot (Telegram) as an official route, asked in a plain message, and list no mainnet requirement.
export const FAUCET_URL = 'https://www.bnbchain.org/en/testnet-faucet';
export const FAUCET_BOT = '@bnbchain_official_bot';
export const FAUCET_BOT_URL = 'https://t.me/bnbchain_official_bot';
export const faucetBotMessage = (address?: string) => `I would like to get tBNB to my wallet ${address ?? '0x…'}`;
/** One full try (get cUSDC, pay, review) used about 0.0005 tBNB of gas on testnet; publishing adds about 0.00015. */
export const JOURNEY_TBNB = 0.001;
