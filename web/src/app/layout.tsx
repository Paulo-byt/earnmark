import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'Verified-Spend Agent Reviews (testnet)',
  description: 'Spend-weighted, encrypted reviews for ERC-8004 agents on BNB Smart Chain testnet.',
};

// Phase 2: functional screens only, browser default styles. Design comes in Phase 3.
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
