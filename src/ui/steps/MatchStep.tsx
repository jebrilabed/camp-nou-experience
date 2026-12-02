import { motion } from 'framer-motion';
import { MATCHES, type Match } from '../../data/matches';
import type { StadiumLayout } from '../../layout/types';

export function MatchStep({ layout, onChoose }: { layout: StadiumLayout; onChoose: (m: Match) => void }) {
  return (
    <div className="space-y-3">
      <h2 className="h text-2xl font-bold">Choose a match</h2>
      {MATCHES.map((m) => (
        <motion.button
          key={m.id}
          whileHover={{ x: 4 }}
          onClick={() => onChoose(m)}
          className="w-full text-left rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 p-3"
        >
          <div className="text-[11px] text-[#edbb00]">{m.competition}</div>
          <div className="h text-xl font-bold">
            FC Barcelona <span className="text-(--mut)">vs</span> {m.away}
          </div>
          <div className="flex justify-between text-xs text-(--mut)">
            <span>{m.date}</span>
            <span>{Math.round((1 - m.demand) * 100)}% availability</span>
          </div>
        </motion.button>
      ))}
      <p className="text-[11px] text-(--mut) leading-relaxed">
        Fixtures, prices and seat availability are mock data. The 3D stadium is a procedural placeholder with an approximate
        three-ring bowl; it is not the official Spotify Camp Nou model.
        {!layout.official && ` ${layout.disclaimer}`}
      </p>
    </div>
  );
}
