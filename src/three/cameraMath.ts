import * as THREE from 'three';

/**
 * Pure camera maths (no React, no WebGL), so it can be unit-tested.
 *
 * Two ways to use the mouse:
 *  - "orbit": the camera circles around a target (outside the stadium).
 *  - "look":  the camera stays at a seat and turns its head (view from seat).
 */
export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export const easeInOutCubic = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

const AUTO_ROTATE_SPEED = 0.0013;
const _up = new THREE.Vector3(0, 1, 0);

/** Drag to orbit: moves `pos` around `tgt`. Dragging right moves the scene right ("grab" feel). */
export function dragOrbit(pos: THREE.Vector3, tgt: THREE.Vector3, dx: number, dy: number): void {
  const sp = new THREE.Spherical().setFromVector3(pos.clone().sub(tgt));
  sp.theta -= dx * 0.006;
  sp.phi = clamp(sp.phi - dy * 0.006, 0.12, 1.45);
  pos.copy(tgt).add(new THREE.Vector3().setFromSpherical(sp));
}

/** Drag to look around from a seat: moves `tgt` around `pos`. */
export function dragLook(pos: THREE.Vector3, tgt: THREE.Vector3, dx: number, dy: number): void {
  const sp = new THREE.Spherical().setFromVector3(tgt.clone().sub(pos));
  sp.theta += dx * 0.004;
  sp.phi = clamp(sp.phi - dy * 0.004, 0.8, 2.4);
  tgt.copy(pos).add(new THREE.Vector3().setFromSpherical(sp));
}

/** Mouse wheel while orbiting: move closer / further (limited between 20 and 360 units). */
export function zoomOrbit(pos: THREE.Vector3, tgt: THREE.Vector3, deltaY: number): void {
  const o = pos.clone().sub(tgt);
  o.setLength(clamp(o.length() * (1 + deltaY * 0.001), 20, 360));
  pos.copy(tgt).add(o);
}

/** Mouse wheel while looking from a seat: zoom by changing the field of view (25°–80°). */
export function zoomFov(fov: number, deltaY: number): number {
  return clamp(fov + deltaY * 0.03, 25, 80);
}

/** Slow turntable rotation around the target, used on the overview. */
export function autoRotate(pos: THREE.Vector3, tgt: THREE.Vector3): void {
  const o = pos.clone().sub(tgt).applyAxisAngle(_up, AUTO_ROTATE_SPEED);
  pos.copy(tgt).add(o);
}
