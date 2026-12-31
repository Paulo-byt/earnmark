'use client';
// The landing page's Connect button. It looks and behaves like the app page's, but wagmi is only downloaded when
// someone clicks it, or (in idle time) when a wallet was connected here before, so the landing stays light on phones.
import { useEffect, useRef, useState } from 'react';

import s from './site.module.css';
import { APP_HREF } from './Site';

type Address = `0x${string}`;

export function ConnectedLink({ address }: { address: Address }) {
  return (
    <a className={s.connect} href={APP_HREF} aria-label={`Wallet ${address} connected. Open the app`}>
      <span className="live-dot" aria-hidden="true" />
      <span className="tnum">
        {address.slice(0, 6)}…{address.slice(-4)}
      </span>
    </a>
  );
}

export function ConnectView({ pending, onClick }: { pending: boolean; onClick: () => void }) {
  return (
    <button type="button" className={s.connect} disabled={pending} onClick={onClick}>
      {pending ? 'Connecting…' : 'Connect wallet'}
    </button>
  );
}

// wagmi's own storage key (createStorage: prefix "wagmi" + "." + "recentConnectorId").
const RECENT_KEY = 'wagmi.recentConnectorId';

export function LazyConnect() {
  const [address, setAddress] = useState<Address>();
  const [pending, setPending] = useState(false);
  const stop = useRef<(() => void) | undefined>(undefined);

  useEffect(() => {
    let dead = false;
    let recent: string | null = null;
    try {
      recent = localStorage.getItem(RECENT_KEY);
    } catch {}
    if (!recent) return;
    // A wallet was connected before: restore it when the browser is idle, as the app page does on load.
    const run = () =>
      import('@/lib/walletLite')
        .then((w) => w.restore(setAddress))
        .then((unwatch) => {
          if (dead) unwatch();
          else stop.current = unwatch;
        })
        .catch(() => {});
    const idle = typeof window.requestIdleCallback === 'function'; // not in older Safari
    const id = idle ? window.requestIdleCallback(run, { timeout: 4000 }) : window.setTimeout(run, 1500);
    return () => {
      dead = true;
      if (idle) window.cancelIdleCallback(id);
      else window.clearTimeout(id);
      stop.current?.();
    };
  }, []);

  if (address) return <ConnectedLink address={address} />;
  return (
    <ConnectView
      pending={pending}
      onClick={async () => {
        // No browser wallet: the app page explains how to get one.
        if (!('ethereum' in window)) {
          window.location.href = APP_HREF;
          return;
        }
        setPending(true);
        try {
          const w = await import('@/lib/walletLite');
          stop.current?.();
          stop.current = await w.connectInjected(setAddress);
        } catch {
          // Rejected in the wallet, or no account: stay on "Connect wallet", as the app page's button does.
        } finally {
          setPending(false);
        }
      }}
    />
  );
}
