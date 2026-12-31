import { Fraunces, Geist_Mono, Manrope } from 'next/font/google';

import { DirectionD } from './DirectionD';

const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body', display: 'swap' });
const mono = Geist_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-mono', display: 'swap' });

export const metadata = { title: 'Direction D — Hallmark + Signal (preview)' };

export default function Page() {
  return <DirectionD fontClass={`${fraunces.variable} ${manrope.variable} ${mono.variable}`} />;
}
