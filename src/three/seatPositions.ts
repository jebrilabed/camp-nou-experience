import type * as THREE from 'three';
import type { SectionId, StadiumLayout } from '../layout/types';
import { getSection } from '../layout/helpers';
import { seatWorldPosition } from './bowlGeometry';

/**
 * "Where is this seat in 3D?" — the single place that answers it.
 * It looks at the section's `placement` kind, so supporting a real model later means
 * adding one more `case` here and nothing else in the app changes.
 */
export function seatPosition(layout: StadiumLayout, sectionId: SectionId, row: number, seat: number): THREE.Vector3 {
  const section = getSection(layout, sectionId);
  const p = section.placement;
  switch (p.kind) {
    case 'procedural-bowl':
      return seatWorldPosition(p.tierIndex, p.sectorIndex, section.rows, section.seatsPerRow, row, seat);
  }
}
