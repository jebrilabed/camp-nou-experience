import type { Match } from '../data/matches';
import type { SectionDef, SectionId, StadiumLayout, TierDef } from './types';

export function getSection(layout: StadiumLayout, id: SectionId): SectionDef {
  const s = layout.sections.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown section "${id}" in layout "${layout.id}"`);
  return s;
}

export function getTier(layout: StadiumLayout, section: SectionDef): TierDef {
  const t = layout.tiers.find((x) => x.id === section.tierId);
  if (!t) throw new Error(`Unknown tier "${section.tierId}"`);
  return t;
}

/** Mock price in € for one seat of a section at a given match (rounded to the nearest €5). */
export function sectionPrice(layout: StadiumLayout, section: SectionDef, match: Match): number {
  const tier = getTier(layout, section);
  return Math.round((tier.basePrice * section.zoneFactor * match.priceMultiplier * section.centralFactor) / 5) * 5;
}
