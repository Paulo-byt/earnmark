import type { Metadata, Viewport } from 'next';
import { Fraunces, Manrope } from 'next/font/google';
import type { ReactNode } from 'react';

import './globals.css';
import { Providers } from './providers';

// Two typefaces (VF-4): Fraunces for display, Manrope for text and data (tabular figures).
const fraunces = Fraunces({ subsets: ['latin'], variable: '--font-fraunces', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope', display: 'swap' });

const description =
  'Earnmark lets only paying customers review an AI agent. Each review is weighted by what they spent, sealed with Zama FHE, and only a fair star band is published to ERC-8004. BNB Smart Chain testnet demo.';

// Vercel sets VERCEL_PROJECT_PRODUCTION_URL at build time; the fallback is the current live address.
const site = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : 'https://verified-spend-reviews.vercel.app';

export const metadata: Metadata = {
  metadataBase: new URL(site),
  title: { default: 'Earnmark — only paying customers leave a mark', template: '%s · Earnmark' },
  description,
  applicationName: 'Earnmark',
  openGraph: {
    title: 'Earnmark — only paying customers leave a mark',
    description,
    siteName: 'Earnmark',
    type: 'website',
  },
  twitter: { card: 'summary_large_image', title: 'Earnmark — only paying customers leave a mark', description },
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

const LIGHT_CHROME = '#f6f2ea';
const DARK_CHROME = '#0c0b09';
// Theme before first paint: the visitor's saved choice, else the system setting. Also sets the browser chrome
// colour (TH-6). No flash of the wrong theme.
const THEME_SCRIPT = `(function(){var r=document.documentElement,t='light';try{if(window.matchMedia('(prefers-color-scheme: dark)').matches)t='dark';var s=localStorage.getItem('earnmark-theme');if(s==='light'||s==='dark')t=s;if(localStorage.getItem('earnmark-motion')==='paused')r.dataset.motion='paused';}catch(e){}r.dataset.theme=t;r.style.colorScheme=t;var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=t==='dark'?'${DARK_CHROME}':'${LIGHT_CHROME}';})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the script below sets data-theme on <html> before React hydrates.
    <html lang="en" className={`${fraunces.variable} ${manrope.variable}`} suppressHydrationWarning>
      <head>
        <meta name="theme-color" content={LIGHT_CHROME} />
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
