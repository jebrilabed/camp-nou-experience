import { STEP_ORDER, type Step } from '../booking/state';

const LABELS = ['Match', 'Seats', 'Pay', 'Done'];

export function Header({ step }: { step: Step }) {
  const current = STEP_ORDER.indexOf(step);
  return (
    <header className="absolute top-0 inset-x-0 z-10 flex items-center justify-between gap-3 px-4 py-3 bg-linear-to-b from-black/80 to-transparent pointer-events-none">
      <div className="flex items-center gap-3">
        <div className="h-9 w-9 rounded-full bg-linear-to-br from-[#004d98] to-[#a50044] ring-2 ring-[#edbb00]" />
        <div>
          <div className="h text-xl font-bold leading-none">Spotify Camp Nou</div>
          <div className="text-[11px] text-(--mut)">FC Barcelona · Unofficial ticketing prototype · v1.1 port</div>
        </div>
      </div>
      <div className="hidden sm:flex gap-1 text-xs" aria-label="Booking progress">
        {LABELS.map((label, i) => (
          <span
            key={label}
            className={'rounded-full px-3 py-1 ' + (i === current ? 'bg-[#a50044]' : i < current ? 'bg-[#004d98]' : 'bg-white/10 text-(--mut)')}
          >
            {i + 1} · {label}
          </span>
        ))}
      </div>
    </header>
  );
}
