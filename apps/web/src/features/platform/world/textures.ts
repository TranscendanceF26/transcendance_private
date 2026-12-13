// Owned by platform. Texture helpers for the world lab: loaders for the art pack (public/world-lab) with pixel-art
// sampling, and the few things still generated in code (the athlete's contact shadow).
import * as THREE from 'three';

/** Small deterministic random, so the scene is the same on every load. */
export function rng(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function canvas(w: number, h: number) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; }
function pixelTex(c: HTMLCanvasElement, repeat = false) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; }
  return t;
}







/** Soft round shadow under the athlete's feet. */
export function shadowTexture() {
  const [c, g] = canvas(16, 8);
  g.fillStyle = 'rgba(15,12,25,.55)'; g.fillRect(3, 2, 10, 4); g.fillRect(5, 1, 6, 6); g.fillRect(2, 3, 12, 2);
  return pixelTex(c);
}

/** Loads a tiling weather band (the starter pack): wrap X, clamp Y, nearest. */
export function bandTexture(url: string, onLoad: () => void) {
  const t = new THREE.TextureLoader().load(url, onLoad);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


/** Loads an art-pack image as a pixel texture (nearest, no mipmaps). */
export function pixelImage(url: string, onLoad: () => void, repeat: 'none' | 'x' | 'xy' = 'none') {
  const t = new THREE.TextureLoader().load(url, onLoad);
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  if (repeat !== 'none') t.wrapS = THREE.RepeatWrapping;
  if (repeat === 'xy') t.wrapT = THREE.RepeatWrapping;
  return t;
}
