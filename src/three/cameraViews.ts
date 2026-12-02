import * as THREE from 'three';
import type { SectionId, StadiumLayout } from '../layout/types';
import { seatPosition } from './seatPositions';

/** A camera position + what it looks at. `firstPerson` = "sitting in a seat" mode. */
export interface CameraView {
  position: THREE.Vector3;
  target: THREE.Vector3;
  firstPerson: boolean;
  autoRotate: boolean;
}

/** A request to fly the camera somewhere. A new `id` = a new request. */
export interface ViewRequest {
  id: number;
  view: CameraView;
  durationMs: number;
}

export const INITIAL_CAMERA = { position: new THREE.Vector3(0, 300, 380), target: new THREE.Vector3(0, 8, 0) };
export const ORBIT_FOV = 50;
export const SEAT_FOV = 62;

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

export const fromSeat = (layout: StadiumLayout, sectionId: SectionId, row: number, seat: number): CameraView => ({
  position: seatPosition(layout, sectionId, row, seat).add(V(0, 1.2, 0)),
  target: V(0, 2, 0),
  firstPerson: true,
  autoRotate: false,
});

/** Orbit view that looks at a section from the pitch side (used when you click a section). */
export function focusOnSection(layout: StadiumLayout, sectionId: SectionId): CameraView {
  const c = seatPosition(layout, sectionId, 6, 8);
  const dir = V(-c.x, 0, -c.z).normalize();
  const p = c.clone().addScaledVector(dir, 45);
  p.y = c.y + 30;
  return { position: p, target: c, firstPerson: false, autoRotate: false };
}

export interface NamedView {
  name: string;
  build: (layout: StadiumLayout) => CameraView;
}

/** The quick-view buttons. Seat-based views refer to section ids of the *illustrative* layout. */
export const NAMED_VIEWS: readonly NamedView[] = [
  { name: 'Overview', build: () => ({ position: V(0, 135, 190), target: V(0, 8, 0), firstPerson: false, autoRotate: true }) },
  { name: 'Pitchside', build: () => ({ position: V(-14, 1.8, 38), target: V(30, 2, -6), firstPerson: true, autoRotate: false }) },
  { name: 'Behind goal', build: () => ({ position: V(-61, 4, 2), target: V(20, 3, 0), firstPerson: true, autoRotate: false }) },
  { name: 'Tribuna', build: (l) => fromSeat(l, '203', 5, 8) },
  { name: 'Gol Sud', build: (l) => fromSeat(l, '106', 6, 8) },
  { name: 'Upper tier', build: (l) => fromSeat(l, '303', 6, 8) },
];
