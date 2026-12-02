import * as THREE from 'three';

/** Mown-stripe pitch drawn on a 2D canvas (1 px = 10 cm). Same drawing as prototype v1.1. */
export function createPitchTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 1050;
  cv.height = 680;
  const g = cv.getContext('2d')!;
  for (let i = 0; i < 14; i++) {
    g.fillStyle = i % 2 ? '#2c8236' : '#359a40';
    g.fillRect(i * 75, 0, 75, 680);
  }
  g.strokeStyle = '#fff';
  g.lineWidth = 3;
  g.strokeRect(10, 10, 1030, 660);
  g.beginPath();
  g.moveTo(525, 10);
  g.lineTo(525, 670);
  g.stroke();
  g.beginPath();
  g.arc(525, 340, 91, 0, 7);
  g.stroke();
  g.strokeRect(10, 138, 165, 404);
  g.strokeRect(10, 238, 55, 204);
  g.strokeRect(875, 138, 165, 404);
  g.strokeRect(985, 238, 55, 204);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A tiny "seat" picture that repeats once per seat across a section. */
export function createSeatTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 32;
  const g = cv.getContext('2d')!;
  g.fillStyle = '#7d869b';
  g.fillRect(0, 0, 32, 32);
  g.fillStyle = '#fff';
  g.fillRect(6, 5, 20, 17);
  g.fillRect(6, 24, 20, 5);
  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
