import type { Metadata } from 'next';
import type { ReactNode } from 'react';

import './directions.css';

// Temporary design-direction previews for Phase 3, Step 2. Removed after the user picks a direction.
export const metadata: Metadata = {
  title: 'Design directions (preview)',
  robots: { index: false, follow: false },
};

export default function DirectionsLayout({ children }: { children: ReactNode }) {
  return children;
}
