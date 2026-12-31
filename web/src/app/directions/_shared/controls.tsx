'use client';
import { useEffect, useState } from 'react';
import { useConnect, useConnection } from 'wagmi';

import { CHAIN_ID, DEMO_AGENT_ID } from '@/generated/deployment';

const APP_HREF = `/agent/${DEMO_AGENT_ID}`;

export const THEME_KEY = 'earnmark-theme';
type Theme = 'light' | 'dark';

function systemTheme(): Theme {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/** Applies a theme to <html> and keeps the browser chrome (theme-color, color-scheme) in step (TH-6). */
function applyTheme(t: Theme) {
  const root = document.documentElement;
  root.dataset.theme = t;
  root.style.colorScheme = t;
  // Read the page background after the new theme's styles apply.
  requestAnimationFrame(() => {
    const el = document.querySelector<HTMLElement>('.dir-root') ?? document.body;
    const bg = getComputedStyle(el).backgroundColor;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = bg;
  });
}

/** Follows the system setting until the visitor chooses; the choice is remembered (TH-2). */
export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem(THEME_KEY);
    const initial: Theme = stored === 'light' || stored === 'dark' ? stored : systemTheme();
    setTheme(initial);
    applyTheme(initial);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (localStorage.getItem(THEME_KEY)) return; // the visitor's own choice wins
      const t = systemTheme();
      setTheme(t);
      applyTheme(t);
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className={className}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => {
        localStorage.setItem(THEME_KEY, next);
        setTheme(next);
        applyTheme(next);
      }}
    >
      {/* Both icons are drawn; CSS shows the one for the current theme, so there is no flash before hydration. */}
      <svg className="icon-sun" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
      </svg>
      <svg className="icon-moon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  );
}

/** MO-12: anything that moves on its own for more than 5 s can be paused. Hidden when reduced motion is on. */
export function MotionToggle({ className }: { className?: string }) {
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    document.documentElement.dataset.motion = paused ? 'paused' : 'on';
  }, [paused]);
  return (
    <button type="button" className={`motion-toggle ${className ?? ''}`} aria-pressed={paused} onClick={() => setPaused((p) => !p)}>
      <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        {paused ? <path d="M7 4.5v15l12.5-7.5z" /> : <path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" />}
      </svg>
      {paused ? 'Play motion' : 'Pause motion'}
    </button>
  );
}

export function ConnectButton({ className }: { className?: string }) {
  const { address, isConnected } = useConnection();
  const { connect, connectors, isPending } = useConnect();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (mounted && isConnected && address) {
    return (
      <a className={className} href={APP_HREF} aria-label={`Connected as ${address}. Open the app`}>
        {address.slice(0, 6)}…{address.slice(-4)}
      </a>
    );
  }
  return (
    <button
      type="button"
      className={className}
      disabled={isPending}
      onClick={() => {
        if (connectors[0]) connect({ connector: connectors[0], chainId: CHAIN_ID });
        else window.location.href = APP_HREF;
      }}
    >
      {isPending ? 'Connecting…' : 'Connect wallet'}
    </button>
  );
}

export function SkipLink() {
  return (
    <a className="skip-link" href="#main">
      Skip to content
    </a>
  );
}
