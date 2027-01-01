// A real first-time run through the app, recorded on BSC testnet by scripts/e2e/stranger-journey.mjs with a brand-new
// wallet (Phase 4). The landing's "No wallet?" column shows it; it stays hidden while this is null, so the page never
// shows a placeholder run. Regenerated only by that script.
export type WalkStep = { step: string; wallet: string; result: string; tx?: string; seconds?: number };
export type Walkthrough = { date: string; wallet: string; receiptId: string; steps: WalkStep[] };

export const WALKTHROUGH: Walkthrough | null = null;
