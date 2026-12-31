'use client';
// One switch for all motion: the visitor's "Pause motion" choice (remembered) and the system's reduced-motion
// setting. Scripted animations check useMotionAllowed(); CSS animations follow html[data-motion] and the media query.
import { useSyncExternalStore } from 'react';

const KEY = 'earnmark-motion';
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function isPaused() {
  return typeof document !== 'undefined' && document.documentElement.dataset.motion === 'paused';
}

export function setMotionPaused(paused: boolean) {
  document.documentElement.dataset.motion = paused ? 'paused' : 'on';
  try {
    localStorage.setItem(KEY, paused ? 'paused' : 'on');
  } catch {}
  notify();
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  return () => {
    listeners.delete(cb);
    mq.removeEventListener('change', cb);
  };
}

export const usePaused = () => useSyncExternalStore(subscribe, isPaused, () => false);

export const useReducedMotion = () =>
  useSyncExternalStore(
    subscribe,
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    () => true, // server: assume no motion; the client decides after hydration
  );

export function useMotionAllowed() {
  const paused = usePaused();
  const reduce = useReducedMotion();
  return !paused && !reduce;
}
