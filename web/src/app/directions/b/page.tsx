import { Fraunces, Manrope } from 'next/font/google';

import { DirectionB } from './DirectionB';

const fraunces = Fraunces({ subsets: ['latin'], weight: ['500', '600'], variable: '--font-display', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body', display: 'swap' });

export const metadata = { title: 'Direction B — Hallmark (preview)' };

export default function Page() {
  return <DirectionB fontClass={`${fraunces.variable} ${manrope.variable}`} />;
}
