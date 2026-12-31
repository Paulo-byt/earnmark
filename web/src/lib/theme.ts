'use client';
// Theme switching. Follows the system until the visitor chooses; the choice is remembered (TH-2).
// The switch is one circular reveal of the new theme (≤ 300 ms) using the View Transitions API: every pixel
// flips from the old theme to the new one at once, so text never passes through low contrast mid-switch.
// Without the API, or with reduced motion, the switch is instant.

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

export function switchTheme(next: Theme, origin?: { x: number; y: number }, remember = true) {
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
  const x = origin?.x ?? window.innerWidth - 40;
  const y = origin?.y ?? 34;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  const vt = doc.startViewTransition(() => apply(next));
  vt.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 280, easing: 'cubic-bezier(0.23, 1, 0.32, 1)', pseudoElement: '::view-transition-new(root)' },
      );
    })
    .catch(() => {});
  vt.finished.finally(done);
}
