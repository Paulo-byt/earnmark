import { Inter, Inter_Tight } from 'next/font/google';

import { DirectionA } from './DirectionA';

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600'], variable: '--font-body', display: 'swap' });
const interTight = Inter_Tight({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-display', display: 'swap' });

export const metadata = { title: 'Direction A — Ledger (preview)' };

export default function Page() {
  return <DirectionA fontClass={`${inter.variable} ${interTight.variable}`} />;
}
