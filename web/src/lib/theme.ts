'use client';
// Theme switching. Follows the system until the visitor chooses; the choice is remembered (TH-2).
// Every colour is a CSS variable on :root, so setting data-theme swaps them all in one step. The change is shown
// with the View Transitions API as one hard-edged top-to-bottom wipe (280 ms, --theme-wipe in globals.css):
// pixels are never blended, so contrast never dips. Without the API, or with reduced motion, it is instant.

export type Theme = 'light' | 'dark';
export const THEME_KEY = 'earnmark-theme';
const CHROME: Record<Theme, string> = { light: '#f6f2ea', dark: '#0c0b09' };

export const currentTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light');
export const systemTheme = (): Theme => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

function apply(t: Theme) {
  const root = document.documentElement;
  root.dataset.theme = t;
  root.style.colorScheme = t;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = CHROME[t];
  window.dispatchEvent(new CustomEvent('earnmark-theme', { detail: t }));
}

type VT = { ready: Promise<void>; finished: Promise<void> };
type DocVT = Document & { startViewTransition?: (cb: () => void) => VT };

export function switchTheme(next: Theme, remember = true) {
  if (remember) {
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {}
  }
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const doc = document as DocVT;
  root.classList.add('theme-switching'); // no per-element colour transitions during the switch
  const done = () => requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  if (!doc.startViewTransition || reduce) {
    apply(next);
    done();
    return;
  }
  const vt = doc.startViewTransition(() => apply(next));
  // A transition skipped by a newer one rejects `ready` with an AbortError: expected, not an error.
  vt.ready.catch(() => {});
  vt.finished.catch(() => {}).finally(done);
}
