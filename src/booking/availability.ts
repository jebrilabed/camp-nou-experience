import type { Match } from '../data/matches';
import { getTier, sectionPrice } from '../layout/helpers';
import type { SectionDef, SectionId, StadiumLayout } from '../layout/types';

/**
 * MOCK AVAILABILITY
 * Seats are "reserved" using a deterministic hash, so the same match always shows the same
 * reserved seats (no randomness between page loads). Replace with an API call for real data.
 */

/** Small, fast string hash → number in [0, 1). */
export function hash01(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i);
    x = Math.imul(x, 16777619);
  }
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return (((x ^ (x >>> 16)) >>> 0) % 1000) / 1000;
}

export function isSeatTaken(layout: StadiumLayout, match: Match, section: SectionDef, row: number, seat: number): boolean {
  const tier = getTier(layout, section);
  const soldOutSection = hash01(match.id + section.id) < match.demand * 0.12;
  return soldOutSection || hash01(`${match.id}${section.id}-${row}-${seat}`) < match.demand * tier.occupancyFactor;
}

export type SectionStatus = 'ok' | 'low' | 'sold';

export interface SectionStats {
  free: number;
  total: number;
  price: number;
  status: SectionStatus;
}

export const LOW_AVAILABILITY_THRESHOLD = 40;

export function computeSectionStats(layout: StadiumLayout, match: Match): Record<SectionId, SectionStats> {
  const out: Record<SectionId, SectionStats> = {};
  for (const section of layout.sections) {
    let free = 0;
    for (let r = 0; r < section.rows; r++)
      for (let s = 0; s < section.seatsPerRow; s++) if (!isSeatTaken(layout, match, section, r, s)) free++;
    out[section.id] = {
      free,
      total: section.rows * section.seatsPerRow,
      price: sectionPrice(layout, section, match),
      status: free === 0 ? 'sold' : free < LOW_AVAILABILITY_THRESHOLD ? 'low' : 'ok',
    };
  }
  return out;
}

