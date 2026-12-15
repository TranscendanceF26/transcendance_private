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

let pending = 0;
/** Images still on their way (every art-pack load goes through here): the stage is shown once this is 0. */
export const pendingImages = () => pending;
function track(url: string, onLoad: () => void) {
  pending++;
  let done = false;
  const end = () => { if (!done) { done = true; pending--; } };
  return new THREE.TextureLoader().load(url, () => { end(); onLoad(); }, undefined, end);
}

/** Loads a tiling weather band (the starter pack): wrap X, clamp Y, nearest. */
export function bandTexture(url: string, onLoad: () => void) {
  const t = track(url, onLoad);
  t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace;
  return t;
}


/** Loads an art-pack image as a pixel texture (nearest, no mipmaps). */
export function pixelImage(url: string, onLoad: () => void, repeat: 'none' | 'x' | 'xy' = 'none') {
  const t = track(url, onLoad);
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



/** A low sun: three banded discs, the 16-bit way. On transparent. */
export function sunTexture(colors: [string, string, string]) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!;
  [[31, colors[2]], [27, colors[1]], [22, colors[0]]].forEach(([r, col]) => { g.fillStyle = col as string; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (Math.hypot(x + 0.5 - 32, y + 0.5 - 32) <= (r as number)) g.fillRect(x, y, 1, 1); });
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}


/** Sand: a pale grain with a few darker specks and wind ripples. Multiplies the terrain's vertex colours. Tiles. */
export function sandTexture(seed = 41) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!, r = rng(seed);
  g.fillStyle = '#f4f4f4'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 520; i++) { const v = 205 + Math.floor(r() * 50); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), 1, 1); }
  for (let y = 3; y < 64; y += 8) for (let x = 0; x < 64; x++) if (r() < 0.75) { g.fillStyle = 'rgb(206,206,206)'; g.fillRect(x, y + Math.round(Math.sin(x * 0.4 + y) * 1.2), 1, 1); } // ripples
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; return t;
}

/** Pale stone blocks with dark joints (sandstone when tinted). Tiles. */
export function blockTexture(seed = 43) {
  const c = document.createElement('canvas'); c.width = 32; c.height = 32; const g = c.getContext('2d')!, r = rng(seed);
  g.fillStyle = '#6a6a6a'; g.fillRect(0, 0, 32, 32);
  for (let row = 0; row < 4; row++) for (let col = -1; col < 4; col++) {
    const x = col * 8 + (row % 2 ? 4 : 0), y = row * 8, v = 200 + Math.floor(r() * 50);
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x + 1, y + 1, 7, 7);
    g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(x + 1, y + 1, 7, 1); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 1, y + 7, 7, 1);
    if (r() < 0.3) { g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(x + 2 + Math.floor(r() * 4), y + 2 + Math.floor(r() * 3), 1, 3); }
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping; return t;
}

/** A golden castle with blue spires, lit windows, banners and flags, as a pixel relief on transparent. Generated art, 112 × 96. */
export function castleTexture() {
  const W = 112, H = 96, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const OUT = '#4a3010', DEEP = '#a8741e', DARK = '#cf9a34', MID = '#f0c050', LIGHT = '#ffe08a', HI = '#fff6cc', BLUE = '#3a62c8', BLUE2 = '#243e8e', BLUE3 = '#7ea0f0', WIN = '#fffbe0';
  const px = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  /** A wall block: lit on the left, shaded on the right, an outline, crenellations on top. */
  const wall = (x: number, y: number, w: number, h: number, cren = true) => {
    px(x - 1, y - 1, w + 2, h + 1, OUT); px(x, y, w, h, MID); px(x, y, Math.max(1, w * 0.3), h, LIGHT); px(x + w * 0.72, y, w * 0.28, h, DARK); px(x, y, w, 1, HI);
    if (cren) for (let i = 0; i < w; i += 4) { px(x + i - 0.5, y - 3, 3, 3, OUT); px(x + i, y - 2, 2, 2, LIGHT); }
  };
  /** A round tower with a blue cone spire and a flag. */
  const tower = (cx: number, base: number, w: number, h: number, spire: number, flag = false) => {
    const x = cx - w / 2, y = base - h; wall(x, y, w, h, false);
    px(x - 2, y - 2, w + 4, 3, OUT); px(x - 1, y - 1, w + 2, 2, LIGHT); // the parapet
    for (let i = 0; i < spire; i++) { const k = 1 - i / spire, hw = (w / 2 + 1.5) * k; px(cx - hw - 1, y - 3 - i, hw * 2 + 2, 1, OUT); px(cx - hw, y - 3 - i, hw * 2, 1, BLUE); px(cx - hw, y - 3 - i, Math.max(1, hw * 0.6), 1, BLUE3); px(cx + hw * 0.35, y - 3 - i, hw * 0.65, 1, BLUE2); }
    px(cx - 0.5, y - 3 - spire - 4, 1, 5, OUT); if (flag) { px(cx + 0.5, y - 3 - spire - 4, 4, 2, HI); px(cx + 0.5, y - 3 - spire - 2, 3, 1, LIGHT); }
    for (let wy = y + 4; wy < base - 4; wy += 7) { px(cx - 1, wy, 2, 3, OUT); px(cx - 0.5, wy + 0.5, 1, 2, WIN); } // windows
  };
  const B = 94; // the ground line
  // back row: the great keep and its tall towers
  tower(56, B, 14, 62, 16, true); tower(40, B, 8, 50, 12); tower(72, B, 8, 50, 12); tower(30, B, 7, 38, 10, true); tower(82, B, 7, 38, 10, true);
  // the main hall, its banners and its gate
  wall(26, B - 30, 60, 30);
  for (const bx of [38, 56, 74]) { px(bx - 3, B - 27, 6, 15, BLUE2); px(bx - 2, B - 27, 4, 14, BLUE); px(bx - 1, B - 22, 2, 4, HI); px(bx - 3, B - 13, 2, 2, BLUE2); px(bx + 1, B - 13, 2, 2, BLUE2); }
  px(50, B - 12, 12, 12, OUT); px(51, B - 11, 10, 11, DEEP); px(52, B - 10, 8, 10, '#6a4410'); px(55, B - 13, 2, 2, OUT); // the gate
  for (const wx of [31, 45, 65, 79]) { px(wx - 1, B - 24, 3, 5, OUT); px(wx - 0.5, B - 23.5, 2, 4, WIN); }
  // front row: the outer towers and the low wall
  tower(16, B, 9, 30, 11, true); tower(96, B, 9, 30, 11, true); tower(24, B, 6, 20, 8); tower(88, B, 6, 20, 8);
  wall(8, B - 10, 96, 10); tower(8, B, 7, 18, 9); tower(104, B, 7, 18, 9);
  for (let x = 14; x < 100; x += 9) { if (x > 46 && x < 64) continue; px(x, B - 7, 2, 3, OUT); px(x + 0.5, B - 6.5, 1, 2, WIN); }
  px(0, B, W, 2, OUT);
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}
