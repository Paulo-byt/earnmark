// Read-only: records the raw ERC-8004 score, our published band and the review count for the demo agent
// into deployments/eval.json under a label. Sends nothing.
//
//   npm run bsc:snapshot -- "after publish s1"
import { main } from '../lib/chain.js';
import { loadEval, printSnapshot, saveEval, snapshot } from '../lib/evalState.js';

await main(async () => {
  const label = process.argv.slice(2).find((a) => !a.startsWith('--')) ?? 'manual';
  const s = loadEval();
  const snap = await snapshot(label);
  s.snapshots.push(snap);
  saveEval(s);
  printSnapshot(snap);
});
