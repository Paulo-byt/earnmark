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
