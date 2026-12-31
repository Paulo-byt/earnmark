import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Providers } from './providers';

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

const THEME_SCRIPT = `(function(){var r=document.documentElement,t='light';try{if(window.matchMedia('(prefers-color-scheme: dark)').matches)t='dark';var s=localStorage.getItem('earnmark-theme');if(s==='light'||s==='dark')t=s;}catch(e){}r.dataset.theme=t;r.style.colorScheme=t;})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the script below sets data-theme on <html> before React hydrates.
    <html lang="en" suppressHydrationWarning>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        {/* Theme before first paint: the visitor's saved choice, else the system setting. No flash of the wrong theme. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
