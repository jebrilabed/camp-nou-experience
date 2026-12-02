import { memo, useMemo, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import type { SectionStats } from '../booking/availability';
import type { SectionDef, SectionId, StadiumLayout } from '../layout/types';
import { BOWL_TIERS, FLOODLIGHT_ANGLES, PITCH_LENGTH, PITCH_WIDTH, bowlPoint, buildGrid, sectionGeometry } from './bowlGeometry';
import { CameraRig, type RigApi } from './CameraRig';
import { INITIAL_CAMERA, ORBIT_FOV, type ViewRequest } from './cameraViews';
import { SectionPicker } from './SectionPicker';
import { sectionColors } from './sectionStyle';
import { TestBridge } from './TestBridge';
import { createPitchTexture, createSeatTexture } from './textures';

export interface StadiumSceneProps {
  layout: StadiumLayout;
  stats: Record<SectionId, SectionStats>;
  selectedSectionId: SectionId | null;
  roofVisible: boolean;
  /** Positions of the seats the visitor picked (shown as red dots). */
  markers: THREE.Vector3[];
  viewRequest: ViewRequest | null;
  onHover: (id: SectionId | null, clientX: number, clientY: number) => void;
  onPick: (id: SectionId) => void;
}

const TWO_PI = Math.PI * 2;

/* ---------- one clickable section ---------- */
const SectionMesh = memo(function SectionMesh(props: {
  section: SectionDef;
  texture: THREE.Texture;
  color: number;
  emissive: number;
}) {
  const { section, texture, color, emissive } = props;
  const p = section.placement;
  const geometry = useMemo(() => {
    switch (p.kind) {
      case 'procedural-bowl':
        return sectionGeometry(p.tierIndex, p.sectorIndex, section.rows, section.seatsPerRow);
    }
  }, [p, section.rows, section.seatsPerRow]);
  return (
    <mesh geometry={geometry} name={`section-${section.id}`} userData={{ sectionId: section.id }}>
      <meshLambertMaterial color={color} emissive={emissive} map={texture} side={THREE.DoubleSide} />
    </mesh>
  );
});

/* ---------- static (non-clickable) bowl structure: walls, roof, masts ---------- */
function Ring({ d, y0, y1, color, basic = false }: { d: number; y0: number; y1: number; color: number; basic?: boolean }) {
  const geometry = useMemo(() => buildGrid((u, v) => bowlPoint(u * TWO_PI, d, y0 + (y1 - y0) * v), 96, 1), [d, y0, y1]);
  return (
    <mesh geometry={geometry}>
      {basic ? <meshBasicMaterial color={color} side={THREE.DoubleSide} /> : <meshLambertMaterial color={color} side={THREE.DoubleSide} />}
    </mesh>
  );
}

function BowlStructure({ roofVisible }: { roofVisible: boolean }) {
  const roofGeometry = useMemo(() => buildGrid((u, v) => bowlPoint(u * TWO_PI, 84 - v * 48, 70 + v * 10), 96, 1), []);
  return (
    <>
      {BOWL_TIERS.map((T, i) => (
        <group key={i}>
          <Ring d={T.d0} y0={0} y1={T.y0} color={0x161d2e} />
          <Ring d={T.d1} y0={0} y1={T.y1 + 0.5} color={0x161d2e} />
        </group>
      ))}
      <Ring d={80.5} y0={0} y1={67} color={0x25304a} />
      <Ring d={80.8} y0={58} y1={60.5} color={0x2a7de1} basic />
      <mesh geometry={roofGeometry} name="roof" visible={roofVisible}>
        <meshLambertMaterial color={0xaab8d8} transparent opacity={0.26} side={THREE.DoubleSide} depthWrite={false} />
      </mesh>
    </>
  );
}

function Floodlights() {
  return (
    <>
      {FLOODLIGHT_ANGLES.map((a) => {
        const b = bowlPoint(a, 94, 0);
        return (
          <group key={a}>
            <mesh position={[b.x, 46, b.z]}>
              <cylinderGeometry args={[0.8, 1.2, 92, 8]} />
              <meshLambertMaterial color={0x39425a} />
            </mesh>
            <mesh position={[b.x, 93, b.z]} ref={(m) => m?.lookAt(0, 60, 0)}>
              <boxGeometry args={[9, 4, 2]} />
              <meshBasicMaterial color={0xfff6d8} />
            </mesh>
          </group>
        );
      })}
    </>
  );
}

function PitchAndGround() {
  const pitchTexture = useMemo(createPitchTexture, []);
  const goalEdges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(2, 2.44, 7.32)), []);
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, 0]}>
        <circleGeometry args={[420, 64]} />
        <meshLambertMaterial color={0x0b1020} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} name="pitch">
        <planeGeometry args={[PITCH_LENGTH, PITCH_WIDTH]} />
        <meshLambertMaterial map={pitchTexture} />
      </mesh>
      {[-1, 1].map((side) => (
        <lineSegments key={side} geometry={goalEdges} position={[side * 53.5, 1.22, 0]}>
          <lineBasicMaterial color={0xffffff} />
        </lineSegments>
      ))}
    </>
  );
}

/* ---------- the whole 3D scene ---------- */
export function StadiumScene(props: StadiumSceneProps) {
  const { layout, stats, selectedSectionId, roofVisible, markers, viewRequest, onHover, onPick } = props;
  const sectionsRef = useRef<THREE.Group>(null);
  const rigRef = useRef<RigApi | null>(null);
  const seatTexture = useMemo(createSeatTexture, []);
  const [hovered, setHovered] = useState<SectionId | null>(null);

  const handleHover = (id: SectionId | null, x: number, y: number) => {
    setHovered(id);
    onHover(id, x, y);
  };

  return (
    <Canvas
      flat /* no cinematic tone-mapping: keeps the same colours as prototype v1.1 */
      dpr={[1, 2]}
      camera={{ fov: ORBIT_FOV, near: 0.5, far: 1200, position: INITIAL_CAMERA.position.toArray() }}
      gl={{ antialias: true }}
      className="absolute inset-0"
      data-testid="stadium-canvas"
    >
      <color attach="background" args={['#070b16']} />
      <fog attach="fog" args={['#070b16', 280, 560]} />
      {/* Light intensities are v1.1 values x PI: modern three.js uses physical units. */}
      <hemisphereLight args={['#bcd0ff', '#1a1020', 0.95 * Math.PI]} />
      <directionalLight position={[60, 160, 40]} intensity={0.75 * Math.PI} />

      <PitchAndGround />
      <BowlStructure roofVisible={roofVisible} />
      <Floodlights />

      <group ref={sectionsRef} name="sections">
        {layout.sections.map((section) => {
          const tierIndex = section.placement.tierIndex;
          const st = stats[section.id];
          const { color, emissive } = sectionColors({
            tierColor: BOWL_TIERS[tierIndex].color,
            status: st?.status ?? 'ok',
            selected: section.id === selectedSectionId,
            hovered: section.id === hovered,
          });
          return <SectionMesh key={section.id} section={section} texture={seatTexture} color={color} emissive={emissive} />;
        })}
      </group>

      {markers.map((p, i) => (
        <mesh key={i} name="seat-marker" position={[p.x, p.y + 0.8, p.z]}>
          <sphereGeometry args={[0.9, 12, 12]} />
          <meshBasicMaterial color={0xff2d55} />
        </mesh>
      ))}

      <CameraRig request={viewRequest} apiRef={import.meta.env.DEV ? rigRef : undefined} />
      <SectionPicker sectionsRef={sectionsRef} onHover={handleHover} onPick={onPick} />
      {import.meta.env.DEV && <TestBridge sectionsRef={sectionsRef} rigRef={rigRef} />}
    </Canvas>
  );
}
