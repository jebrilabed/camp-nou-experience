/**
 * THE SEATING-LAYOUT CONTRACT
 * ---------------------------
 * The booking logic (availability, pricing, seat selection, checkout) only ever talks to a
 * `StadiumLayout`. It never knows how sections are drawn in 3D.
 *
 * To switch from the illustrative placeholder to the OFFICIAL Camp Nou seating plan later:
 *   1. write a new file in src/layout/ that exports another `StadiumLayout`
 *      (real section names, row counts, seats per row, price bands),
 *   2. give each section a `placement` that tells the 3D scene where it is,
 *   3. change one line in src/layout/index.ts.
 * No booking code has to change.
 */

export type SectionId = string;

/** A ring/level of the stadium (e.g. "Lower ring"). */
export interface TierDef {
  id: string;
  name: string;
  /** Base ticket price in € before zone/match multipliers (MOCK). */
  basePrice: number;
  /** Mock-data knob: how quickly this tier fills up compared with demand. */
  occupancyFactor: number;
}

/**
 * Where a section lives in the 3D scene. A union type, so new kinds can be added
 * (for example a mesh inside a real GLB model) without touching existing ones.
 */
export type SectionPlacement =
  | { kind: 'procedural-bowl'; tierIndex: number; sectorIndex: number } // illustrative placeholder bowl
  ;
// Future example: | { kind: 'model-mesh'; meshName: string; seatGrid: {...} }

export interface SectionDef {
  id: SectionId;
  /** Human readable name shown in the UI. */
  label: string;
  zone: string;
  tierId: string;
  rows: number;
  seatsPerRow: number;
  /** Price multipliers (MOCK): premium stands, central sectors... */
  zoneFactor: number;
  centralFactor: number;
  placement: SectionPlacement;
}

export interface StadiumLayout {
  id: string;
  name: string;
  /** `false` = illustrative data. The UI shows a disclaimer whenever this is false. */
  official: boolean;
  disclaimer: string;
  tiers: readonly TierDef[];
  sections: readonly SectionDef[];
}
