'use client';
// Site chrome shared by the landing page and the app screens.
import { useEffect, useId, useRef, useState } from 'react';
import { useConnect, useConnection } from 'wagmi';

import { CHAIN_ID, DEMO_AGENT_ID } from '@/generated/deployment';
import { setMotionPaused, usePaused } from '@/lib/motion';
import { THEME_KEY, currentTheme, switchTheme, systemTheme, type Theme } from '@/lib/theme';

import s from './site.module.css';

export const APP_HREF = `/agent/${DEMO_AGENT_ID}`;

export function BrandMark({ className, size = 24 }: { className?: string; size?: number }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" fill="none">
      <circle cx="16" cy="16" r="14" stroke="currentColor" strokeWidth="2" />
      <circle cx="16" cy="16" r="9.5" stroke="currentColor" strokeWidth="1.2" strokeDasharray="1.6 1.9" />
      <path d="M12.2 10.5h7.6v2.4h-5v2h4.2v2.3h-4.2v2h5.2v2.4h-7.8z" fill="currentColor" />
    </svg>
  );
}

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<Theme | null>(null);
  useEffect(() => {
    setTheme(currentTheme());
    const onTheme = (e: Event) => setTheme((e as CustomEvent<Theme>).detail);
    window.addEventListener('earnmark-theme', onTheme);
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onSystem = () => {
      try {
        if (localStorage.getItem(THEME_KEY)) return; // the visitor's own choice wins
      } catch {}
      switchTheme(systemTheme(), undefined, false);
    };
    mq.addEventListener('change', onSystem);
    return () => {
      window.removeEventListener('earnmark-theme', onTheme);
      mq.removeEventListener('change', onSystem);
    };
  }, []);
  const next: Theme = theme === 'dark' ? 'light' : 'dark';
  return (
    <button
      type="button"
      className={`${s.iconBtn} ${className ?? ''}`}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        switchTheme(next, { x: r.left + r.width / 2, y: r.top + r.height / 2 });
      }}
    >
      {/* Both icons are drawn; CSS shows the right one from html[data-theme], so there's no flash before hydration. */}
      <svg className={s.iconSun} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
        <circle cx="12" cy="12" r="4.2" />
        <path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6" />
      </svg>
      <svg className={s.iconMoon} width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
      </svg>
    </button>
  );
}

/** MO-12: everything that moves on its own can be paused; the choice is remembered. Hidden with reduced motion. */
export function MotionToggle({ className }: { className?: string }) {
  const paused = usePaused();
  return (
    <button type="button" className={`motion-toggle btn btn-quiet ${s.motionBtn} ${className ?? ''}`} aria-pressed={paused} onClick={() => setMotionPaused(!paused)}>
      <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
        {paused ? <path d="M7 4.5v15l12.5-7.5z" /> : <path d="M6.5 4.5h4v15h-4zM13.5 4.5h4v15h-4z" />}
      </svg>
      {paused ? 'Play motion' : 'Pause motion'}
    </button>
  );
}

export function ConnectButton() {
  const { address, isConnected } = useConnection();
  const { connect, connectors, isPending } = useConnect();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (mounted && isConnected && address) {
    return (
      <a className={s.connect} href={APP_HREF} aria-label={`Wallet ${address} connected. Open the app`}>
        <span className="live-dot" aria-hidden="true" />
        <span className="tnum">
          {address.slice(0, 6)}…{address.slice(-4)}
        </span>
      </a>
    );
  }
  return (
    <button
      type="button"
      className={s.connect}
      disabled={isPending}
      onClick={() => {
        // No browser wallet: the app page explains how to get one.
        if (mounted && 'ethereum' in window && connectors[0]) connect({ connector: connectors[0], chainId: CHAIN_ID });
        else window.location.href = APP_HREF;
      }}
    >
      {isPending ? 'Connecting…' : 'Connect wallet'}
    </button>
  );
}

const LINKS = [
  { hash: '#how', label: 'How it works' },
  { hash: '#live', label: 'Live score' },
  { hash: '#why', label: 'Why it matters' },
];
const DOCS = 'https://github.com/Paulo-byt/earnmark#readme';

/** base: '' on the landing page (in-page anchors), '/' elsewhere. */
export function Nav({ base = '' }: { base?: '' | '/' }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const btnRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    panelRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        btnRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (!panelRef.current?.contains(e.target as Node) && !btnRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('click', onClick);
    };
  }, [open]);

  const links = (
    <>
      {LINKS.map((l) => (
        <a key={l.hash} className={s.navLink} href={`${base}${l.hash}`} onClick={() => setOpen(false)}>
          {l.label}
        </a>
      ))}
      <a className={s.navLink} href={DOCS} onClick={() => setOpen(false)}>
        Docs
      </a>
    </>
  );

  return (
    <header className={s.nav}>
      <div className={s.navInner}>
        <a className={s.brand} href={base === '' ? '#main' : '/'} aria-label="Earnmark home">
          <BrandMark className={s.brandMark} />
          <span>Earnmark</span>
        </a>
        <nav className={s.navLinks} aria-label="Main">
          {links}
        </nav>
        <div className={s.navActions}>
          <ThemeToggle />
          <ConnectButton />
          <button
            ref={btnRef}
            type="button"
            className={`${s.iconBtn} ${s.menuBtn}`}
            aria-expanded={open}
            aria-controls={menuId}
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>
      <div id={menuId} ref={panelRef} className={s.menuPanel} data-open={open || undefined} hidden={!open}>
        <nav aria-label="Main (menu)">{links}</nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className={s.footer}>
      <div className="page">
        <p className={s.footerLine}>
          <BrandMark className={s.brandMark} size={22} /> Earnmark · testnet demo for the BNB Privacy Hackathon
        </p>
        <p className={s.footerLine2}>Prior work: MARC, Receipt8004 · Built with Zama FHEVM on BNB Chain</p>
      </div>
    </footer>
  );
}
