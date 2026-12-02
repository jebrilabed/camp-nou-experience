import type { SectionStats } from '../../booking/availability';
import { isSeatTaken } from '../../booking/availability';
import { MAX_SEATS, type BookingState, type Totals } from '../../booking/state';
import { getSection } from '../../layout/helpers';
import type { SectionId, StadiumLayout } from '../../layout/types';
import { Button } from '../Button';
import { eur } from '../format';

interface Props {
  layout: StadiumLayout;
  state: BookingState;
  stats: Record<SectionId, SectionStats>;
  totals: Totals;
  labelOf: (id: SectionId) => string;
  onToggleSeat: (row: number, seat: number) => void;
  onViewFromSeat: () => void;
  onContinue: () => void;
  onChangeMatch: () => void;
}

export function SeatStep({ layout, state, stats, totals, labelOf, onToggleSeat, onViewFromSeat, onContinue, onChangeMatch }: Props) {
  const { match, selectedSectionId: sel, seats } = state;
  const allPrices = Object.values(stats).map((s) => s.price);
  const section = sel ? getSection(layout, sel) : null;
  const st = sel ? stats[sel] : null;

  return (
    <div className="space-y-3">
      <div>
        <div className="text-[11px] text-[#edbb00]">{match.competition} · {match.date}</div>
        <h2 className="h text-xl font-bold">FC Barcelona vs {match.away}</h2>
      </div>

      {!section || !st ? (
        <div className="rounded-xl bg-white/5 p-4 text-sm text-(--mut)">
          Click a section on the 3D stadium to see its price and free seats. Prices from {eur(Math.min(...allPrices))} to {eur(Math.max(...allPrices))}.
        </div>
      ) : (
        <>
          <div className="flex justify-between items-end">
            <div>
              <div className="h text-lg font-bold">{labelOf(section.id)}</div>
              <div className="text-xs text-(--mut)">{st.free === 0 ? 'Sold out' : `${st.free} of ${st.total} seats free`}</div>
            </div>
            <div className="h text-2xl font-bold text-[#edbb00]">{eur(st.price)}</div>
          </div>
          <div className="text-center text-[10px] tracking-widest text-(--mut)">▼ PITCH ▼</div>
          <div className="grid gap-[3px]" style={{ gridTemplateColumns: `repeat(${section.seatsPerRow}, 1fr)` }} data-testid="seat-grid">
            {Array.from({ length: section.rows * section.seatsPerRow }).map((_, n) => {
              const row = Math.floor(n / section.seatsPerRow);
              const seat = n % section.seatsPerRow;
              const taken = isSeatTaken(layout, match, section, row, seat);
              const picked = seats.some((x) => x.sectionId === section.id && x.row === row && x.seat === seat);
              return (
                <button
                  key={n}
                  disabled={taken}
                  onClick={() => onToggleSeat(row, seat)}
                  title={`Row ${row + 1} · Seat ${seat + 1}`}
                  className={'aspect-square rounded-[3px] ' + (taken ? 'bg-white/10 cursor-not-allowed' : picked ? 'bg-[#edbb00] scale-110' : 'bg-[#2a6fd6]/70 hover:bg-[#2a6fd6]')}
                />
              );
            })}
          </div>
          <div className="flex gap-3 text-[11px] text-(--mut)">
            <span><i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#2a6fd6] mr-1" />Free</span>
            <span><i className="inline-block h-2.5 w-2.5 rounded-sm bg-white/10 mr-1" />Reserved</span>
            <span><i className="inline-block h-2.5 w-2.5 rounded-sm bg-[#edbb00] mr-1" />Yours</span>
          </div>
        </>
      )}

      {seats.length > 0 && (
        <div className="rounded-xl bg-white/5 p-3 text-sm space-y-1">
          {seats.map((s) => (
            <div key={s.key} className="flex justify-between">
              <span>{labelOf(s.sectionId)} · R{s.row + 1} S{s.seat + 1}</span>
              <span>{eur(stats[s.sectionId].price)}</span>
            </div>
          ))}
          <div className="flex justify-between border-t border-white/10 pt-1 font-semibold">
            <span>{seats.length} seat{seats.length > 1 ? 's' : ''} (max {MAX_SEATS})</span>
            <span>{eur(totals.subtotal)}</span>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button alt onClick={onViewFromSeat} disabled={!sel && !seats.length}>View from seat</Button>
        <Button onClick={onContinue} disabled={!seats.length}>Continue</Button>
      </div>
      {!layout.official && <p className="text-[11px] text-(--mut) leading-relaxed">{layout.disclaimer}</p>}
      <button onClick={onChangeMatch} className="text-xs text-(--mut) underline">← Change match</button>
    </div>
  );
}
