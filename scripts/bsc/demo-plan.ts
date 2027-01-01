// The Phase 5 demo story on a NEW ERC-8004 agent, in plain numbers. One source of truth for both
// scripts/demo-story-sim.ts (the real contracts on the local mock FHEVM, free) and the testnet runner.
// Written up with expected results in docs/demo/DEMO_PLAN.md.
//
// Amounts are in cUSDC (6 decimals). Every paying customer also posts the same stars straight to the ERC-8004
// Reputation Registry (value stars*100, 2 decimals, tag1 "stars"), the way a plain ERC-8004 review works today,
// so the "raw average" shows what an unweighted public score says.

export const STORY_AGENT = {
  name: 'Wren Market Research (demo)',
  description:
    'A demo agent for Earnmark on BNB testnet. It does no real work: its customers are test wallets run by the Earnmark team to show verified-spend reviews.',
};

export type StoryPayment = { amount: string; stars: number };
export type StoryCustomer = { name: string; payments: StoryPayment[] };

/** Beat 1: three honest customers, each paying a different amount, one review each. Then publish. */
export const HONEST: StoryCustomer[] = [
  { name: 'demo-ana', payments: [{ amount: '900', stars: 3 }] },
  { name: 'demo-ben', payments: [{ amount: '600', stars: 4 }] },
  { name: 'demo-cai', payments: [{ amount: '500', stars: 3 }] },
];

/** The unpaid wallets of beats 2 and 3. */
export const FAKES = ['demo-fake-1', 'demo-fake-2', 'demo-fake-3', 'demo-fake-4', 'demo-fake-5', 'demo-fake-6'];

/** Beat 2: unpaid wallets try to review through Earnmark. Each is sent as a real transaction that fails. */
export const FAKE_ATTEMPTS = [
  { wallet: 'demo-fake-1', receipt: 'receipt of demo-ana' as const, stars: 5, expectError: 'NotReceiptPayer' },
  { wallet: 'demo-fake-2', receipt: 'made-up receipt number' as const, stars: 5, expectError: 'UnknownReceipt' },
];
/** A receipt id far above any real one (the checkout had issued 19 receipts on 1 January 2027). */
export const MADE_UP_RECEIPT = 999_999n;

/** Beat 3: every unpaid wallet posts 5 stars straight to the ERC-8004 registry, which allows it. */
export const FAKE_RAW_STARS = 5;

/** Beat 4: a whale pays 15,000 cUSDC over three payments (3 receipts, so a publish is allowed) and gives 5 stars. */
export const WHALE: StoryCustomer = {
  name: 'demo-whale',
  payments: [
    { amount: '5000', stars: 5 },
    { amount: '5000', stars: 5 },
    { amount: '5000', stars: 5 },
  ],
};
