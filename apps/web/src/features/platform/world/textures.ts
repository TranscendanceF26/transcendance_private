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

/** A banded vertical gradient (a generated sky for worlds without a sky plate). Stops are [0 → 1 from the top, colour]. */
export function gradientTexture(stops: [number, string][]) {
  const c = document.createElement('canvas'); c.width = 8; c.height = 128;
  const g = c.getContext('2d')!, grad = g.createLinearGradient(0, 0, 0, 128); stops.forEach(([p, col]) => grad.addColorStop(p, col));
  g.fillStyle = grad; g.fillRect(0, 0, 8, 128);
  const img = g.getImageData(0, 0, 8, 128), d = img.data; // quantise into 4 px bands: the 16-bit look
  for (let y = 0; y < 128; y++) { const sy = Math.floor(y / 4) * 4; for (let x = 0; x < 8; x++) { const i = (y * 8 + x) * 4, j = (sy * 8 + x) * 4; d[i] = d[j]!; d[i + 1] = d[j + 1]!; d[i + 2] = d[j + 2]!; } }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Still water: a base colour with short lighter dashes, as 16-bit water is drawn. Tiles. */
export function waterTexture(colors: [string, string, string], seed = 23) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!, r = rng(seed);
  g.fillStyle = colors[0]; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 44; i++) { g.fillStyle = r() < 0.82 ? colors[1] : colors[2]; const w = 3 + Math.floor(r() * 8); g.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), w, 1); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; return t;
}

/** The sun's glitter on water: bright dashes on transparent, denser along the middle. Tiles in Y. */
export function glitterTexture(seed = 29) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 64; const g = c.getContext('2d')!, r = rng(seed);
  for (let i = 0; i < 170; i++) { const x = 16 + (r() + r() + r() - 1.5) * 13, w = 2 + Math.floor(r() * 6); g.fillStyle = `rgba(255,255,255,${(0.35 + r() * 0.65).toFixed(2)})`; g.fillRect(Math.round(x - w / 2), Math.floor(r() * 64), w, 1); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapT = THREE.RepeatWrapping; return t;
}
