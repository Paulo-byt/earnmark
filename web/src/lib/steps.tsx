'use client';
// A step list: each step shows waiting / working / done / failed / skipped, an optional note and tx link.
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

const WORDS: Record<StepState, string> = { waiting: 'waiting', working: 'in progress', done: 'done', failed: 'failed', skipped: 'skipped' };

export function StepList({ steps }: { steps: Step[] }) {
  if (steps.length === 0) return null;
  return (
    <ol className="steplist" aria-live="polite">
      {steps.map((s) => (
        <li key={s.label} data-state={s.state}>
          <span className="step-mark" aria-hidden="true" />
          <span className="step-body">
            <span className="step-label">
              {s.label}
              <span className="sr-only"> — {WORDS[s.state]}</span>
            </span>
            {s.note ? <span className="step-note">{s.note}</span> : null}
          </span>
          {s.hash ? (
            <a className="step-tx" href={txUrl(s.hash)} target="_blank" rel="noreferrer">
              View tx<span className="sr-only"> on BscScan (opens in a new tab)</span> ↗
            </a>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
