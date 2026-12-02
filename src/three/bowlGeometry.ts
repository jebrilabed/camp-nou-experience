import * as THREE from 'three';

/**
 * ILLUSTRATIVE BOWL GEOMETRY (placeholder — not the real Camp Nou architecture).
 * The bowl is a "super-ellipse" ring around a 105 x 68 m pitch. Each section is a sloped
 * strip of seating. All numbers are in metres.
 */
export const PITCH_LENGTH = 105;
export const PITCH_WIDTH = 68;
const A = PITCH_LENGTH / 2; // 52.5
const B = PITCH_WIDTH / 2; // 34
const SUPER_ELLIPSE_POWER = 4;

/** Visual shape + colour of each ring. `d0..d1` = distance from the pitch edge, `y0..y1` = height. */
export const BOWL_TIERS = [
  { d0: 8, d1: 30, y0: 2, y1: 16, color: 0x1a5fc4 },
  { d0: 34, d1: 54, y0: 22, y1: 38, color: 0xa51c4f },
  { d0: 58, d1: 80, y0: 44, y1: 66, color: 0x1b4a96 },
] as const;

const SECTOR_ANGLE = Math.PI / 6; // 30° per sector
const SECTOR_FILL = 0.9; // 10 % of each sector is an aisle gap

const signedPow = (c: number, e: number) => Math.sign(c) * Math.pow(Math.abs(c), e);

/** A point on the bowl at angle `th`, distance `d` from the pitch edge, height `y`. */
export function bowlPoint(th: number, d: number, y: number): THREE.Vector3 {
  const e = 2 / SUPER_ELLIPSE_POWER;
  return new THREE.Vector3((A + d) * signedPow(Math.cos(th), e), y, (B + d) * signedPow(Math.sin(th), e));
}

/** Builds a surface from a function f(u, v), u and v running 0 → 1. */
export function buildGrid(
  f: (u: number, v: number) => THREE.Vector3,
  nu: number,
  nv: number,
  repeatU = 1,
  repeatV = 1,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let j = 0; j <= nv; j++)
    for (let i = 0; i <= nu; i++) {
      const p = f(i / nu, j / nv);
      positions.push(p.x, p.y, p.z);
      uvs.push((i / nu) * repeatU, (j / nv) * repeatV);
    }
  for (let j = 0; j < nv; j++)
    for (let i = 0; i < nu; i++) {
      const a = j * (nu + 1) + i;
      const b = a + 1;
      const c = a + nu + 1;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

export function sectionGeometry(tierIndex: number, sectorIndex: number, rows: number, seatsPerRow: number) {
  const T = BOWL_TIERS[tierIndex];
  const a0 = sectorIndex * SECTOR_ANGLE;
  const a1 = a0 + SECTOR_ANGLE * SECTOR_FILL;
  return buildGrid(
    (u, v) => bowlPoint(a0 + (a1 - a0) * u, T.d0 + (T.d1 - T.d0) * v, T.y0 + (T.y1 - T.y0) * v),
    6,
    rows,
    seatsPerRow,
    rows,
  );
}

/** World position of one seat (a little above the seat surface). */
export function seatWorldPosition(
  tierIndex: number,
  sectorIndex: number,
  rows: number,
  seatsPerRow: number,
  row: number,
  seat: number,
): THREE.Vector3 {
  const T = BOWL_TIERS[tierIndex];
  const a0 = sectorIndex * SECTOR_ANGLE;
  const a1 = a0 + SECTOR_ANGLE * SECTOR_FILL;
  const v = (row + 0.5) / rows;
  return bowlPoint(a0 + (a1 - a0) * ((seat + 0.5) / seatsPerRow), T.d0 + (T.d1 - T.d0) * v, T.y0 + (T.y1 - T.y0) * v + 0.4);
}

/** Corner positions used for the floodlight masts. */
export const FLOODLIGHT_ANGLES = [0.785, 2.356, 3.927, 5.498] as const;
