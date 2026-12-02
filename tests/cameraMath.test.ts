import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { autoRotate, clamp, dragLook, dragOrbit, easeInOutCubic, zoomFov, zoomOrbit } from '../src/three/cameraMath';

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Screen-right vector and forward vector of a camera at `pos` looking at `tgt`. */
function basis(pos: THREE.Vector3, tgt: THREE.Vector3) {
  const cam = new THREE.PerspectiveCamera();
  cam.position.copy(pos);
  cam.lookAt(tgt);
  cam.updateMatrixWorld();
  return { right: new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0), fwd: tgt.clone().sub(pos).normalize() };
}

describe('camera drag directions (verified numerically)', () => {
  const seats = [V(0, 20, 60), V(60, 20, 0), V(0, 20, -60), V(-60, 20, 0)];
  for (const pos of seats) {
    it(`seat view from ${pos.toArray()}: drag right turns the head LEFT, drag down looks UP`, () => {
      const tgt = V(0, 2, 0);
      const { right, fwd } = basis(pos, tgt);
      const t1 = tgt.clone();
      dragLook(pos, t1, 50, 0);
      expect(t1.clone().sub(pos).normalize().dot(right)).toBeLessThan(0);
      const t2 = tgt.clone();
      dragLook(pos, t2, 0, 50);
      expect(t2.clone().sub(pos).normalize().y).toBeGreaterThan(fwd.y);
    });
  }

  it('orbit: drag right moves the near side of the stadium right (like OrbitControls)', () => {
    const tgt = V(0, 8, 0);
    const near = V(0, 8, 30);
    const screenX = (p: THREE.Vector3) => {
      const c = new THREE.PerspectiveCamera(50, 1.5, 0.5, 1000);
      c.position.copy(p);
      c.lookAt(tgt);
      c.updateMatrixWorld();
      c.updateProjectionMatrix();
      return near.clone().project(c).x;
    };
    const pos = V(0, 80, 120);
    const moved = pos.clone();
    dragOrbit(moved, tgt, 50, 0);
    expect(screenX(moved)).toBeGreaterThan(screenX(pos));
  });

  it('orbit: drag down moves the scene down', () => {
    const tgt = V(0, 8, 0);
    const p = V(0, 8, 30);
    const screenY = (c0: THREE.Vector3) => {
      const c = new THREE.PerspectiveCamera(50, 1.5, 0.5, 1000);
      c.position.copy(c0);
      c.lookAt(tgt);
      c.updateMatrixWorld();
      c.updateProjectionMatrix();
      return p.clone().project(c).y;
    };
    const pos = V(0, 80, 120);
    const moved = pos.clone();
    dragOrbit(moved, tgt, 0, 50);
    expect(screenY(moved)).toBeLessThan(screenY(pos));
  });
});

describe('camera limits', () => {
  it('orbit never goes below the horizon or flips over the top', () => {
    const tgt = V(0, 8, 0);
    const pos = V(0, 80, 120);
    dragOrbit(pos, tgt, 0, 100000);
    expect(pos.y).toBeGreaterThan(tgt.y);
    dragOrbit(pos, tgt, 0, -100000);
    expect(pos.clone().sub(tgt).angleTo(V(0, 1, 0))).toBeGreaterThan(0.1);
  });
  it('orbit zoom stays between 20 and 360 units', () => {
    const tgt = V(0, 0, 0);
    const pos = V(0, 0, 100);
    for (let i = 0; i < 200; i++) zoomOrbit(pos, tgt, 500);
    expect(pos.length()).toBeCloseTo(360, 3);
    for (let i = 0; i < 200; i++) zoomOrbit(pos, tgt, -500);
    expect(pos.length()).toBeCloseTo(20, 3);
  });
  it('seat-view zoom (field of view) stays between 25° and 80°', () => {
    expect(zoomFov(62, 100000)).toBe(80);
    expect(zoomFov(62, -100000)).toBe(25);
  });
  it('helpers', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(1)).toBe(1);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    const p = V(10, 5, 0);
    autoRotate(p, V(0, 5, 0));
    expect(p.y).toBe(5);
    expect(Math.hypot(p.x, p.z)).toBeCloseTo(10, 6); // same distance from the target, just rotated
    expect(p.x).toBeLessThan(10);
  });
});
