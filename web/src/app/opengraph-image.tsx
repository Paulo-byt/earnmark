import { ImageResponse } from 'next/og';

// Social preview card. Text only: no live numbers here, so nothing on it can go stale or look real when it isn't.
export const alt = 'Earnmark — only paying customers leave a mark';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '72px 80px',
          background: '#0C0B09',
          color: '#F4EFE6',
          fontFamily: 'serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 34, letterSpacing: 2 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              border: '3px solid #D9B26A',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#D9B26A',
              fontSize: 30,
            }}
          >
            E
          </div>
          EARNMARK
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div style={{ fontSize: 84, lineHeight: 1.05 }}>Only paying customers leave a mark.</div>
          <div style={{ fontSize: 30, color: '#B3AA9A', fontFamily: 'sans-serif', lineHeight: 1.4 }}>
            Spend-weighted agent reviews, sealed with Zama FHE, published as a fair star band to ERC-8004.
          </div>
        </div>
        <div style={{ display: 'flex', fontSize: 24, color: '#D9B26A', fontFamily: 'sans-serif' }}>
          BNB Chain · Zama FHE · ERC-8004 · testnet demo
        </div>
      </div>
    ),
    size,
  );
}
