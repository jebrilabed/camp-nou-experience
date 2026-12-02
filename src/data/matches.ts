/**
 * MOCK fixtures. In a real product these would come from the club's ticketing API.
 * `demand` (0–1) is how "full" the match is; `priceMultiplier` scales every ticket price.
 */
export interface Match {
  id: string;
  competition: string;
  away: string;
  date: string;
  priceMultiplier: number;
  demand: number;
}

export const MATCHES: readonly Match[] = [
  { id: 'm1', competition: 'La Liga', away: 'Real Madrid', date: 'Sat 20 Dec 2026 · 21:00', priceMultiplier: 1.9, demand: 0.93 },
  { id: 'm2', competition: 'UEFA Champions League', away: 'Bayern München', date: 'Wed 10 Feb 2027 · 21:00', priceMultiplier: 1.6, demand: 0.85 },
  { id: 'm3', competition: 'La Liga', away: 'Atlético de Madrid', date: 'Sun 21 Feb 2027 · 18:30', priceMultiplier: 1.25, demand: 0.7 },
  { id: 'm4', competition: 'Copa del Rey', away: 'Athletic Club', date: 'Thu 4 Mar 2027 · 21:30', priceMultiplier: 0.9, demand: 0.45 },
  { id: 'm5', competition: 'La Liga', away: 'Sevilla FC', date: 'Sat 20 Mar 2027 · 16:15', priceMultiplier: 0.85, demand: 0.38 },
];
