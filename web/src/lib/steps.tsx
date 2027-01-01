'use client';
// A step list: each step shows waiting / working / done / failed / skipped, an optional note and tx link.
// A working step also shows how long it has been running, so a slow step is never a silent spinner.
import { useCallback, useEffect, useState } from 'react';

import { txUrl } from './chain';
import type { CallStages } from './tx';

export type StepState = 'waiting' | 'working' | 'done' | 'failed' | 'skipped';
export type Step = { label: string; state: StepState; note?: string; hash?: string; startedAt?: number; took?: number };

export function useSteps(labels: string[]) {
  const [steps, setSteps] = useState<Step[]>([]);
  const reset = useCallback(() => setSteps(labels.map((label) => ({ label, state: 'waiting' }))), [labels]);
  const update = useCallback(
    (i: number, patch: Partial<Step>) =>
      setSteps((s) =>
        s.map((x, j) => {
          if (j !== i) return x;
          const next = { ...x, ...patch };
          if (patch.state === 'working' && x.state !== 'working') {
            next.startedAt = Date.now();
            next.took = undefined;
          }
          if (patch.state && patch.state !== 'working' && x.state === 'working') {
            if (x.startedAt) next.took = Date.now() - x.startedAt;
            // a progress note ("confirm in your wallet", "waiting for BSC testnet…") is stale once the step ends
            if (!('note' in patch)) next.note = undefined;
          }
          return next;
        }),
      ),
    [],
  );
  const busy = steps.some((s) => s.state === 'working');
  return { steps, reset, update, busy, clear: () => setSteps([]) };
}

/** Plain-words notes for one wallet transaction inside step i: checking, waiting for the wallet, waiting for a block. */
export function callNotes(update: (i: number, patch: Partial<Step>) => void, i: number): CallStages {
  return {
    onCheck: () => update(i, { note: 'checking it will go through…' }),
    onWallet: () => update(i, { note: 'confirm in your wallet' }),
    onSent: (hash) => update(i, { hash, note: 'sent · waiting for BSC testnet to confirm (usually a few seconds)' }),
  };
}

const WORDS: Record<StepState, string> = { waiting: 'waiting', working: 'in progress', done: 'done', failed: 'failed', skipped: 'skipped' };

function Elapsed({ since }: { since: number }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((now - since) / 1000));
  // Not announced every second: the live region re-reads the list on note changes, not on this counter.
  return (
    <span className="step-time tnum" aria-hidden="true">
      {s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`}
    </span>
  );
}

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
              {s.state === 'working' && s.startedAt ? <Elapsed since={s.startedAt} /> : null}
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
