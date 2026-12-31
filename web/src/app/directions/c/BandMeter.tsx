'use client';
// Ten half-star cells. Cells below the published band's lower edge are filled; the band's own half-star
// (where the true average sits, privately) pulses. All derived from the live band read from the chain.
import { useLiveScore } from '../_shared/useLiveScore';

type S = Record<string, string>;

export function BandMeter({ s }: { s: S }) {
  const q = useLiveScore();
  const band = q.data?.band ?? 0;
  const filled = band >= 9 ? 10 : band > 0 ? band + 1 : 0;
  const current = band > 0 && band < 9 ? band + 2 : 0; // 1-based index of the pulsing cell
  const label = q.data?.bandText ? `Published band ${q.data.bandText} stars, out of 5` : 'No band published yet';
  return (
    <div className={s.meter} role="img" aria-label={label}>
      {Array.from({ length: 10 }, (_, i) => {
        const n = i + 1;
        const cls = n === current ? s.cellCurrent : n <= filled ? s.cellFilled : s.cell;
        return <span key={n} className={`${s.cellBase} ${cls}`} />;
      })}
    </div>
  );
}
