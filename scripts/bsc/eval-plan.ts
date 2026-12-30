// Scenario inputs for the Phase 2 testnet evaluation (docs/eval/results.md). These plain numbers are the
// ground truth: scripts/bsc/eval-report.ts replays them through test/helpers/bandModel.ts and compares the
// model's band with the one our contracts published on testnet.
//
// Amounts are in cUSDC (6 decimals). `rawCopy`: the customer ALSO posts the same stars directly to the
// ERC-8004 ReputationRegistry (value stars*100, 2 decimals, tag1 "stars"), the way a plain ERC-8004 review
// works today, so the "raw" column shows what an unweighted public score would say.

export type PlanCustomer = { name: string; payments: { amount: string; stars: number }[]; rawCopy?: boolean };
export type Plan = { title: string; customers: PlanCustomer[] };

export const PLANS: Record<string, Plan> = {
  // Scenario 1: five distinct honest paying customers, mixed scores and amounts.
  // Weighted average = (20*4 + 50*5 + 8*3 + 120*4 + 2*2) / 200 = 4.19 -> band 7 (4.0 to 4.5 stars).
  s1: {
    title: 'Five honest paying customers, mixed scores and amounts',
    customers: [
      { name: 's1-ada', payments: [{ amount: '20', stars: 4 }] },
      { name: 's1-bo', payments: [{ amount: '50', stars: 5 }] },
      { name: 's1-cy', payments: [{ amount: '8', stars: 3 }] },
      { name: 's1-dee', payments: [{ amount: '120', stars: 4 }] },
      { name: 's1-eli', payments: [{ amount: '2', stars: 2 }] },
    ],
  },
  // Scenario 3 (demo moment): three new distinct paying customers leave 2 stars.
  // Totals become ws 838+260 = 1098, tw 200+130 = 330 -> 3.33 -> band 5 (3.0 to 3.5).
  s3: {
    title: 'Three new paying customers leave 2 stars',
    customers: [
      { name: 's3-fay', payments: [{ amount: '40', stars: 2 }] },
      { name: 's3-gus', payments: [{ amount: '60', stars: 2 }] },
      { name: 's3-hal', payments: [{ amount: '30', stars: 2 }] },
    ],
  },
  // Scenario 4: a whale pays far above the 1,000 cUSDC cap (3 x 20,000) and gives 1 star each time.
  // Only the first 1,000 counts: ws 1098+1000 = 2098, tw 330+1000 = 1330 -> 1.58 -> band 2 (1.5 to 2.0),
  // the same band a payer of exactly 1,000 would cause. Without the cap: 61,098/60,330 = 1.01 -> band 1.
  s4: {
    title: 'Whale pays 60x the cap and gives 1 star',
    customers: [
      {
        name: 's4-whale',
        payments: [
          { amount: '20000', stars: 1 },
          { amount: '20000', stars: 1 },
          { amount: '20000', stars: 1 },
        ],
      },
    ],
  },
  // Scenario 5: wash trading. The agent owner funds 3 fresh wallets that pay the agent 1,000 cUSDC each
  // (the payout goes straight back to the owner) and give 5 stars. The cost is the 2% fee: 60 cUSDC.
  s5: {
    title: 'Wash: the agent owner pays the agent from 3 fresh wallets',
    customers: [
      { name: 's5-wash1', payments: [{ amount: '1000', stars: 5 }] },
      { name: 's5-wash2', payments: [{ amount: '1000', stars: 5 }] },
      { name: 's5-wash3', payments: [{ amount: '1000', stars: 5 }] },
    ],
  },
  // After the evaluation: two more reviews so the user's own browser review makes 3 new ones and the
  // user can press "Publish score" in the app. Not part of the evaluation table.
  helpers: {
    title: 'Two helper customers before the browser journey',
    customers: [
      { name: 'h-ivy', payments: [{ amount: '15', stars: 4 }], rawCopy: false },
      { name: 'h-jon', payments: [{ amount: '25', stars: 5 }], rawCopy: false },
    ],
  },
};
