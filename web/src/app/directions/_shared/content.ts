// Shared copy for the four design-direction previews (Phase 3, Step 2). Exact wording from the brief.

export const SUBHEAD =
  'Earnmark lets only paying customers review an AI agent. Each review is weighted by what they spent, sealed with Zama FHE, and only a fair star band is published to ERC-8004.';

export const CTA_PRIMARY = 'See a live agent score';
export const CTA_SECONDARY = 'How it works';

export const NAV = [
  { href: '#how', label: 'How it works' },
  { href: '#live', label: 'Live score' },
  { href: '#why', label: 'Why it matters' },
  { href: 'https://github.com/Paulo-byt/earnmark#readme', label: 'Docs' },
] as const;

export const STATS = [
  { value: '59.2%', text: 'of reviewers on BNB Chain’s agent registry are Sybil accounts.' },
  { value: '100%', text: 'of feedback carries no proof that the reviewer ever paid.' },
  { value: '$0.0042', text: 'is all it takes to post one fake review.' },
] as const;
export const STATS_SOURCE = 'Source: arXiv 2606.26028, measured on BNB Smart Chain.';

export const STEPS = [
  { title: 'Pay the agent', text: 'Checkout in confidential cUSDC. A 2% fee makes reviewing yourself cost real money.' },
  { title: 'Review once per payment', text: 'One review per receipt, tied to your own payment to that exact agent.' },
  { title: 'Weight it privately', text: 'Your spend weights the review under Zama FHE, capped per payer. Nobody sees the amount.' },
  { title: 'Publish a fair band', text: 'Only a half-star band is decrypted and posted to the official ERC-8004 Reputation Registry.' },
] as const;

export const TWO_SCORES_TITLE = 'Same agent. Two scores.';
export const TWO_SCORES_INTRO = 'Kestrel Trend Agent (demo), live on BSC testnet.';
export const RAW_TITLE = 'Raw ERC-8004 average';
export const RAW_NOTE = 'Anyone can post. No payment needed.';
export const VERIFIED_TITLE = 'Earnmark verified band';
export const VERIFIED_NOTE = 'Paying customers only. Weighted by sealed spend, capped per payer.';

export const FOOTER_1 = 'Earnmark · testnet demo for the BNB Privacy Hackathon';
export const FOOTER_2 = 'Prior work: MARC, Receipt8004 · Built with Zama FHEVM on BNB Chain';

/** Encrypted amounts are never shown as a number. */
export const SEALED_AMOUNT = '●●●● cUSDC';

/**
 * Illustrative feed rows for the previews. Every row is labelled "example" on screen.
 * Honesty notes: each review's star score is an encrypted euint8 and its weight is computed under FHE, so a row
 * never shows a rating or weight value. Whether a review hit the per-payer cap is also computed privately, so rows
 * show only what is public: a payment happened (amount sealed) and a review was accepted, or the attempt reverted.
 */
export type FeedRow = { who: string; paid: boolean; status: 'weighted' | 'rejected' };
export const EXAMPLE_FEED: FeedRow[] = [
  { who: '0x4a7e…09f1', paid: true, status: 'weighted' },
  { who: '0x91d0…44c2', paid: false, status: 'rejected' },
  { who: '0x1c3b…a7e0', paid: true, status: 'weighted' },
  { who: '0xe82f…5b19', paid: true, status: 'weighted' },
  { who: '0x91d0…44c2', paid: false, status: 'rejected' },
  { who: '0x7b55…c3d8', paid: true, status: 'weighted' },
  { who: '0x0f6a…e214', paid: true, status: 'weighted' },
  { who: '0x3398…7d0a', paid: false, status: 'rejected' },
];

export const MARQUEE = [
  'Receipt sealed',
  'Review weighted privately',
  'Sybil review rejected',
  'Band posted to ERC-8004',
  'Capped per payer',
  'No payment, no review',
];
