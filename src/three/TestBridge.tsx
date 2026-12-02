import { useEffect, type RefObject } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import type { RigApi } from './CameraRig';

/**
 * Developer-only hook used by the automated browser tests (e2e/). It exposes a few
 * read-only helpers on `window.__campNou`. It is NOT included in production builds.
 */
export function TestBridge({ sectionsRef, rigRef }: { sectionsRef: RefObject<THREE.Group | null>; rigRef: RefObject<RigApi | null> }) {
  const { camera, gl, scene } = useThree();
  useEffect(() => {
    const bridge = {
      sectionMeshCount: () => sectionsRef.current?.children.length ?? 0,
      sectionIds: () => (sectionsRef.current?.children ?? []).map((m) => m.userData.sectionId as string),
      meshByName: (name: string) => {
        const o = scene.getObjectByName(name);
        return o ? { visible: o.visible } : null;
      },
      countByName: (name: string) => {
        let n = 0;
        scene.traverse((o) => {
          if (o.name === name) n++;
        });
        return n;
      },
      /** A client (x, y) pixel where a click would really hit the requested section (and is not covered by the UI). */
      pointForSection: (id: string) => {
        const group = sectionsRef.current;
        if (!group) return null;
        const rect = gl.domElement.getBoundingClientRect();
        const rc = new THREE.Raycaster();
        // Scan the screen and return the first free pixel whose ray hits the section first.
        for (let y = 0.12; y < 0.95; y += 0.02)
          for (let x = 0.03; x < 0.97; x += 0.02) {
            const cx = rect.left + x * rect.width;
            const cy = rect.top + y * rect.height;
            if (document.elementFromPoint(cx, cy) !== gl.domElement) continue; // covered by a panel/button
            rc.setFromCamera(new THREE.Vector2(x * 2 - 1, -(y * 2 - 1)), camera);
            const first = rc.intersectObjects(group.children, false)[0];
            if (first?.object.userData.sectionId === id) return { x: cx, y: cy };
          }
        return null;
      },
      rig: () => rigRef.current,
    };
    (window as unknown as { __campNou?: typeof bridge }).__campNou = bridge;
    return () => {
      delete (window as unknown as { __campNou?: typeof bridge }).__campNou;
    };
  }, [camera, gl, scene, sectionsRef, rigRef]);
  return null;
}
