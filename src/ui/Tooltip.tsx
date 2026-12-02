import type { SectionStats } from '../booking/availability';
import { eur } from './format';

export function Tooltip({ x, y, label, stats }: { x: number; y: number; label: string; stats: SectionStats }) {
  return (
    <div className="fixed z-20 pointer-events-none glass rounded-lg px-3 py-2 text-xs" style={{ left: x + 14, top: y + 14 }} role="tooltip">
      <b>{label}</b>
      <br />
      {stats.free === 0 ? 'Sold out' : `${stats.free} seats left · from ${eur(stats.price)}`}
    </div>
  );
}
