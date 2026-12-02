import { useEffect, useRef, type RefObject } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { SectionId } from '../layout/types';

interface Props {
  sectionsRef: RefObject<THREE.Group | null>;
  onHover: (id: SectionId | null, clientX: number, clientY: number) => void;
  onPick: (id: SectionId) => void;
}

/**
 * Hover + click on sections. A click only counts if the pointer barely moved
 * (so dragging the camera never selects a section by accident).
 */
export function SectionPicker({ sectionsRef, onHover, onPick }: Props) {
  const { gl, camera } = useThree();
  const latest = useRef({ onHover, onPick });
  latest.current = { onHover, onPick };

  useEffect(() => {
    const dom = gl.domElement;
    const raycaster = new THREE.Raycaster();
    let down = false;
    let moved = 0;
    let lx = 0;
    let ly = 0;
    let hovered: SectionId | null = null;

    const hit = (e: PointerEvent): SectionId | null => {
      const group = sectionsRef.current;
      if (!group) return null;
      const b = dom.getBoundingClientRect();
      raycaster.setFromCamera(new THREE.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), camera);
      const first = raycaster.intersectObjects(group.children, false)[0];
      return (first?.object.userData.sectionId as SectionId | undefined) ?? null;
    };

    const onDown = (e: PointerEvent) => {
      down = true;
      moved = 0;
      lx = e.clientX;
      ly = e.clientY;
    };
    const onMove = (e: PointerEvent) => {
      if (down) {
        moved += Math.abs(e.clientX - lx) + Math.abs(e.clientY - ly);
        lx = e.clientX;
        ly = e.clientY;
        return;
      }
      const id = hit(e);
      hovered = id;
      dom.style.cursor = id ? 'pointer' : 'grab';
      latest.current.onHover(id, e.clientX, e.clientY);
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      down = false;
      if (moved < 5) {
        const id = hit(e);
        if (id) latest.current.onPick(id);
      }
    };
    const onLeave = () => {
      if (hovered) {
        hovered = null;
        latest.current.onHover(null, 0, 0);
      }
    };
    dom.addEventListener('pointerdown', onDown);
    dom.addEventListener('pointermove', onMove);
    dom.addEventListener('pointerup', onUp);
    dom.addEventListener('pointerleave', onLeave);
    return () => {
      dom.removeEventListener('pointerdown', onDown);
      dom.removeEventListener('pointermove', onMove);
      dom.removeEventListener('pointerup', onUp);
      dom.removeEventListener('pointerleave', onLeave);
    };
  }, [gl, camera, sectionsRef]);

  return null;
}
