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

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
