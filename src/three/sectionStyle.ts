import type { SectionStatus } from '../booking/availability';

/** Colours (hex, sRGB) used to paint a section. Same palette as prototype v1.1. */
const SELECTED = 0xedbb00;
const SOLD = 0x353b4a;
const HOVER_GLOW = 0x2a5aa8;
const LOW_GLOW = 0x2a1600;

export function sectionColors(opts: { tierColor: number; status: SectionStatus; selected: boolean; hovered: boolean }) {
  const { tierColor, status, selected, hovered } = opts;
  return {
    color: selected ? SELECTED : status === 'sold' ? SOLD : tierColor,
    emissive: hovered ? HOVER_GLOW : status === 'low' && !selected ? LOW_GLOW : 0x000000,
  };
}
