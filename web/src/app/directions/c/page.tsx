import { Geist, Geist_Mono } from 'next/font/google';

import { DirectionC } from './DirectionC';

const geist = Geist({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body', display: 'swap' });
const geistMono = Geist_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono', display: 'swap' });

export const metadata = { title: 'Direction C — Signal (preview)' };

export default function Page() {
  return <DirectionC fontClass={`${geist.variable} ${geistMono.variable}`} />;
}
