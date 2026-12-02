import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { INITIAL_CAMERA, ORBIT_FOV, SEAT_FOV, type ViewRequest } from './cameraViews';
import { autoRotate, dragLook, dragOrbit, easeInOutCubic, zoomFov, zoomOrbit } from './cameraMath';

interface Tween {
  t0: number;
  duration: number;
  fromPos: THREE.Vector3;
  toPos: THREE.Vector3;
  fromTgt: THREE.Vector3;
  toTgt: THREE.Vector3;
  fromFov: number;
  toFov: number;
  autoAfter: boolean;
}

/** Read-only peek used by the automated tests. */
export interface RigApi {
  position: () => number[];
  target: () => number[];
  fov: () => number;
  firstPerson: () => boolean;
  isTweening: () => boolean;
  isAutoRotating: () => boolean;
  setAutoRotate: (on: boolean) => void;
}

/**
 * The camera controller. It owns two points — where the camera IS (`pos`) and what it
 * LOOKS AT (`tgt`) — and moves them with smooth "fly-to" animations or mouse input.
 * (We wrote our own instead of using a ready-made one so behaviour matches prototype v1.1.)
 */
export function CameraRig({ request, apiRef }: { request: ViewRequest | null; apiRef?: RefObject<RigApi | null> }) {
  const { camera, gl } = useThree();
  const cam = camera as THREE.PerspectiveCamera;
  const s = useRef({
    pos: INITIAL_CAMERA.position.clone(),
    tgt: INITIAL_CAMERA.target.clone(),
    firstPerson: false,
    auto: false,
    tween: null as Tween | null,
  });

  // Start a fly-to whenever a new request arrives.
  useEffect(() => {
    if (!request) return;
    const st = s.current;
    st.tween = {
      t0: performance.now(),
      duration: request.durationMs,
      fromPos: st.pos.clone(),
      toPos: request.view.position.clone(),
      fromTgt: st.tgt.clone(),
      toTgt: request.view.target.clone(),
      fromFov: cam.fov,
      toFov: request.view.firstPerson ? SEAT_FOV : ORBIT_FOV,
      autoAfter: request.view.autoRotate,
    };
    st.firstPerson = request.view.firstPerson;
    st.auto = false;
  }, [request, cam]);

  // Mouse / touch input.
  useEffect(() => {
    const dom = gl.domElement;
    const st = s.current;
    let dragging = false;
    let lx = 0;
    let ly = 0;
    const down = (e: PointerEvent) => {
      dragging = true;
      lx = e.clientX;
      ly = e.clientY;
      st.auto = false;
      st.tween = null; // grabbing the scene cancels an animation
      dom.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lx;
      const dy = e.clientY - ly;
      lx = e.clientX;
      ly = e.clientY;
      if (st.firstPerson) dragLook(st.pos, st.tgt, dx, dy);
      else dragOrbit(st.pos, st.tgt, dx, dy);
    };
    const up = () => {
      dragging = false;
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      st.auto = false;
      if (st.firstPerson) {
        cam.fov = zoomFov(cam.fov, e.deltaY);
        cam.updateProjectionMatrix();
      } else zoomOrbit(st.pos, st.tgt, e.deltaY);
    };
    dom.addEventListener('pointerdown', down);
    dom.addEventListener('pointermove', move);
    dom.addEventListener('pointerup', up);
    dom.addEventListener('wheel', wheel, { passive: false });
    return () => {
      dom.removeEventListener('pointerdown', down);
      dom.removeEventListener('pointermove', move);
      dom.removeEventListener('pointerup', up);
      dom.removeEventListener('wheel', wheel);
    };
  }, [gl, cam]);

  // Test peek.
  useEffect(() => {
    if (!apiRef) return;
    const st = s.current;
    apiRef.current = {
      position: () => st.pos.toArray(),
      target: () => st.tgt.toArray(),
      fov: () => cam.fov,
      firstPerson: () => st.firstPerson,
      isTweening: () => st.tween !== null,
      isAutoRotating: () => st.auto,
      setAutoRotate: (on) => {
        st.auto = on;
      },
    };
  }, [apiRef, cam]);

  // Runs every frame (~60 times per second).
  useFrame(() => {
    const st = s.current;
    const tw = st.tween;
    if (tw) {
      const k = Math.min(1, (performance.now() - tw.t0) / tw.duration);
      const e = easeInOutCubic(k);
      st.pos.lerpVectors(tw.fromPos, tw.toPos, e);
      st.tgt.lerpVectors(tw.fromTgt, tw.toTgt, e);
      cam.fov = tw.fromFov + (tw.toFov - tw.fromFov) * e;
      cam.updateProjectionMatrix();
      if (k >= 1) {
        st.auto = tw.autoAfter;
        st.tween = null;
      }
    }
    if (st.auto) autoRotate(st.pos, st.tgt);
    cam.position.copy(st.pos);
    cam.lookAt(st.tgt);
  });

  return null;
}
