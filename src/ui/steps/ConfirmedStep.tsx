import { hash01 } from '../../booking/availability';
import type { BookingState } from '../../booking/state';
import type { SectionId } from '../../layout/types';
import { Button } from '../Button';

interface Props {
  state: BookingState;
  labelOf: (id: SectionId) => string;
  onStartOver: () => void;
}

/** A decorative, QR-like pattern (NOT a real scannable code). */
function FakeQr({ seed }: { seed: string }) {
  return (
    <div className="grid grid-cols-7 gap-px h-16 w-16 shrink-0 bg-white p-1 rounded" aria-hidden>
      {Array.from({ length: 49 }).map((_, i) => (
        <i key={i} className={hash01(seed + i) > 0.5 ? 'bg-black' : 'bg-white'} />
      ))}
    </div>
  );
}

export function ConfirmedStep({ state, labelOf, onStartOver }: Props) {
  const { match, seats, form, confirmationCode } = state;
  return (
    <div className="space-y-3">
      <h2 className="h text-2xl font-bold text-[#edbb00]">Booking confirmed</h2>
      <div className="text-sm text-(--mut)">
        Reference <b className="text-white">{confirmationCode}</b> · confirmation would be sent to {form.email}
      </div>
      {seats.map((s) => (
        <div key={s.key} className="flex gap-3 rounded-xl bg-linear-to-r from-[#004d98]/60 to-[#a50044]/60 p-3">
          <FakeQr seed={confirmationCode + s.key} />
          <div className="text-sm">
            <div className="h text-lg font-bold">FC Barcelona vs {match.away}</div>
            <div>{labelOf(s.sectionId)}</div>
            <div className="text-xs text-white/70">Row {s.row + 1} · Seat {s.seat + 1} · {match.date}</div>
          </div>
        </div>
      ))}
      <Button onClick={onStartOver}>Book another match</Button>
    </div>
  );
}
