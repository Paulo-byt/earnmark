'use client';
// A plain step list: each step shows waiting / working / done / failed, an optional note and tx link.
import { useCallback, useState } from 'react';

import { txUrl } from './chain';

export type StepState = 'waiting' | 'working' | 'done' | 'failed' | 'skipped';
export type Step = { label: string; state: StepState; note?: string; hash?: string };

export function useSteps(labels: string[]) {
  const [steps, setSteps] = useState<Step[]>([]);
  const reset = useCallback(() => setSteps(labels.map((label) => ({ label, state: 'waiting' }))), [labels]);
  const update = useCallback((i: number, patch: Partial<Step>) => setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...patch } : x))), []);
  const busy = steps.some((s) => s.state === 'working');
  return { steps, reset, update, busy, clear: () => setSteps([]) };
}

const MARK: Record<StepState, string> = { waiting: '[ ]', working: '[…]', done: '[✓]', failed: '[✗]', skipped: '[–]' };

export function StepList({ steps }: { steps: Step[] }) {
  if (steps.length === 0) return null;
  return (
    <ol>
      {steps.map((s) => (
        <li key={s.label}>
          {MARK[s.state]} {s.label}
          {s.state === 'working' ? ' (working…)' : ''}
          {s.note ? ` — ${s.note}` : ''}
          {s.hash ? (
            <>
              {' '}
              <a href={txUrl(s.hash)} target="_blank" rel="noreferrer">
                tx
              </a>
            </>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
