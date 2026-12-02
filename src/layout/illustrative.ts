import type { SectionDef, StadiumLayout, TierDef } from './types';

/**
 * ILLUSTRATIVE layout — NOT the official Spotify Camp Nou seating plan.
 * 3 rings x 12 sectors = 36 sections, with made-up numbering, prices and capacity.
 * It exists so the booking flow and 3D navigation can be built and tested.
 */
const TIERS: readonly TierDef[] = [
  { id: 'lower', name: 'Lower ring', basePrice: 185, occupancyFactor: 1 },
  { id: 'middle', name: 'Middle ring', basePrice: 120, occupancyFactor: 0.88 },
  { id: 'upper', name: 'Upper ring', basePrice: 70, occupancyFactor: 0.72 },
];

/** Zone name of each of the 12 sectors around the bowl (stand names are approximate). */
const ZONE_BY_SECTOR = [
  'Gol Nord', 'Tribuna', 'Tribuna', 'Tribuna', 'Tribuna', 'Gol Sud',
  'Gol Sud', 'Lateral', 'Lateral', 'Lateral', 'Lateral', 'Gol Nord',
] as const;

const ZONE_FACTOR: Record<string, number> = { Tribuna: 1.3, Lateral: 1, 'Gol Nord': 0.8, 'Gol Sud': 0.8 };
const CENTRAL_SECTORS = [2, 3, 8, 9];
const ROWS = 12;
const SEATS_PER_ROW = 16;

const sections: SectionDef[] = [];
TIERS.forEach((tier, tierIndex) => {
  for (let sectorIndex = 0; sectorIndex < 12; sectorIndex++) {
    const id = String((tierIndex + 1) * 100 + sectorIndex + 1); // 101..112, 201..212, 301..312
    const zone = ZONE_BY_SECTOR[sectorIndex];
    sections.push({
      id,
      label: `${zone} · ${tier.name} · ${id}`,
      zone,
      tierId: tier.id,
      rows: ROWS,
      seatsPerRow: SEATS_PER_ROW,
      zoneFactor: ZONE_FACTOR[zone],
      centralFactor: CENTRAL_SECTORS.includes(sectorIndex) ? 1.12 : 1,
      placement: { kind: 'procedural-bowl', tierIndex, sectorIndex },
    });
  }
});

export const illustrativeLayout: StadiumLayout = {
  id: 'illustrative-36',
  name: 'Illustrative 36-section layout',
  official: false,
  disclaimer: 'Illustrative section layout — not the official Spotify Camp Nou seating plan.',
  tiers: TIERS,
  sections,
};
