// A real first-time run through the app, recorded on BSC testnet by scripts/e2e/stranger-journey.mjs with a brand-new
// wallet (Phase 4, 2027-01-01). The landing's "No wallet?" column shows it; it stays hidden while this is null, so the
// page never shows a placeholder run. Every hash below is a real BSC testnet transaction from that wallet. The review
// hash was read from the chain after the run (the script's page check missed the confirmation; fixed since).
export type WalkStep = { step: string; wallet: string; result: string; tx?: string; seconds?: number };
export type Walkthrough = { date: string; wallet: string; receiptId: string; steps: WalkStep[] };

export const WALKTHROUGH: Walkthrough | null = {
  date: '1 January 2027',
  wallet: '0x495e49E6b4FC085FF8DC30A6eD9E5e8C5F47b2C8',
  receiptId: '19',
  steps: [
    {
      step: 'Mint test USDC',
      wallet: 'Confirm a transaction',
      result: '100 test USDC in the wallet',
      tx: '0xc6a4c418747d3a8d84490c4449f6325219f4f7588ef8b0436b42bb07fb0ef2da',
    },
    {
      step: 'Allow cUSDC to take it',
      wallet: 'Confirm a transaction',
      result: 'cUSDC may take the 100 USDC',
      tx: '0xdf5694e9087c9553c193993892866bca24b9535aea8ac130c36704d1688241e8',
    },
    {
      step: 'Wrap into encrypted cUSDC',
      wallet: 'Confirm a transaction',
      result: '100 cUSDC, balance sealed',
      tx: '0xe0bf8ecd2fec4ebc7640bdeeea000a04f6c8232ae0f37aa92febfe77ebeedf92',
    },
    { step: 'Check the balance', wallet: 'Sign a free decryption request (no gas)', result: 'Decrypted for the payer only' },
    {
      step: 'Pay 5 cUSDC to agent 3524',
      wallet: 'Confirm a transaction (amount already encrypted)',
      result: 'Receipt #19, amount sealed',
      tx: '0x742d580ec57e2672e1ccadd627b817ec5a1f6db257cfb859ed070f20ec634792',
    },
    {
      step: 'Review receipt #19',
      wallet: 'Confirm a transaction (stars already encrypted)',
      result: 'Review counted, stars sealed',
      tx: '0x474a157d57eabc4391d46d156a0e4d41fc7d56fee018bb474bd2fe5b74ff0c75',
    },
  ],
};
