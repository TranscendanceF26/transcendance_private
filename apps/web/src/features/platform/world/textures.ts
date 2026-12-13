// Owned by platform. CANDIDATE art for the world lab: every texture here is generated in code from the approved Pre-prep
// poster's palette, so the depth proof does not wait for separated production art. None of this is approved art; each
// one is meant to be replaced by a registered layer from the art pack (see WORLD-LAB.md, "Art requests").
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
const pick = <T,>(r: () => number, xs: T[]) => xs[Math.floor(r() * xs.length)]!;

/** Stone blocks with dark joints, a few mossy pixels. Tiles. */
export function stoneTexture(seed = 7) {
  const [c, g] = canvas(32, 32), r = rng(seed);
  const shades = ['#6b6a72', '#77767d', '#62616a', '#7f7d82', '#5a5963'];
  g.fillStyle = '#3d3c47'; g.fillRect(0, 0, 32, 32);
  for (let row = 0; row < 4; row++) {
    const off = row % 2 ? 4 : 0;
    for (let col = -1; col < 4; col++) {
      const x = col * 8 + off, y = row * 8;
      g.fillStyle = pick(r, shades); g.fillRect(x + 1, y + 1, 7, 7);
      g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(x + 1, y + 1, 7, 1);
      g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x + 1, y + 7, 7, 1);
      if (r() < 0.35) { g.fillStyle = pick(r, ['#4f6a3c', '#5d7a43', '#3f5933']); g.fillRect(x + 1 + Math.floor(r() * 5), y + 1 + Math.floor(r() * 5), 2, 1); }
      if (r() < 0.3) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 2 + Math.floor(r() * 4), y + 2 + Math.floor(r() * 4), 1, 2); }
    }
  }
  return pixelTex(c, true);
}

/** Speckle that multiplies the terrain's vertex colours: gives the ground a pixel grain. Tiles. */
export function groundTexture(seed = 11) {
  const [c, g] = canvas(64, 64), r = rng(seed);
  g.fillStyle = '#cfcfcf'; g.fillRect(0, 0, 64, 64);
  for (let i = 0; i < 900; i++) { const v = 150 + Math.floor(r() * 105); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(Math.floor(r() * 64), Math.floor(r() * 64), r() < 0.2 ? 2 : 1, 1); }
  return pixelTex(c, true);
}

/** A ridge silhouette (transparent above). `snow` adds lit caps, `castle` a keep with towers and an aqueduct. */
export function ridgeTexture(seed: number, o: { base: string; shade: string; snow?: string; castle?: boolean; peak?: number; rough?: number }) {
  const W = 512, H = 128, [c, g] = canvas(W, H), r = rng(seed);
  const peak = o.peak ?? 0.75, rough = o.rough ?? 1;
  const k = Array.from({ length: 7 }, () => [0.5 + r() * 1.5, r() * 6.28, 0.3 + r() * 0.7] as const);
  const height = (x: number) => {
    let v = 0, a = 1, n = 0;
    k.forEach(([f, ph, w], i) => { const freq = (i + 1) * f * 2 * Math.PI / W; v += Math.abs(Math.sin(x * Math.round(freq * W / (2 * Math.PI)) * 2 * Math.PI / W + ph)) * w * a; n += w * a; a *= 0.62 * rough; });
    return (v / n) * H * peak + H * 0.12;
  };
  for (let x = 0; x < W; x++) {
    const h = Math.round(height(x)), top = H - h, slope = height(x + 2) - height(x - 2);
    g.fillStyle = slope > 0 ? o.base : o.shade; g.fillRect(x, top, 1, h);
    if (o.snow && h > H * 0.5) { g.fillStyle = slope > 0 ? o.snow : 'rgba(190,200,225,.85)'; g.fillRect(x, top, 1, Math.max(1, Math.round((h - H * 0.5) * 0.55 + (x % 3)))); }
  }
  if (o.castle) {
    const bx = 300, by = H - Math.round(height(bx)) - 2;
    g.fillStyle = o.shade;
    g.fillRect(bx - 16, by - 10, 34, 14); g.fillRect(bx - 4, by - 26, 7, 18); g.fillRect(bx - 14, by - 18, 5, 10); g.fillRect(bx + 9, by - 20, 5, 12); g.fillRect(bx - 5, by - 29, 9, 2);
    for (let i = 0; i < 9; i++) { g.fillRect(bx + 22 + i * 9, by - 6, 2, 30); g.fillRect(bx + 22 + i * 9, by - 7, 9, 2); }
    g.fillStyle = '#ffd9a0'; [[-2, -20], [-12, -13], [11, -14], [-8, -5], [4, -6]].forEach(([dx, dy]) => g.fillRect(bx + dx!, by + dy!, 1, 2));
  }
  const t = pixelTex(c); t.wrapS = THREE.RepeatWrapping; return t;
}

/** The dusk sky of the poster: cool blue down to a peach horizon, banded like 16-bit art, with the low sun. */
export function skyTexture() {
  const W = 256, H = 256, [c, g] = canvas(W, H);
  const stops: [number, string][] = [[0, '#2c3560'], [0.28, '#46548a'], [0.5, '#7d86b4'], [0.64, '#c9a9b0'], [0.72, '#f4c08e'], [0.78, '#f9d9a8'], [1, '#aab0cc']];
  const grad = g.createLinearGradient(0, 0, 0, H); stops.forEach(([p, col]) => grad.addColorStop(p, col));
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // quantise into bands (the 16-bit look), 4 px tall
  const img = g.getImageData(0, 0, W, H), d = img.data;
  for (let y = 0; y < H; y++) { const sy = Math.floor(y / 4) * 4; for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, j = (sy * W + x) * 4; d[i] = d[j]!; d[i + 1] = d[j + 1]!; d[i + 2] = d[j + 2]!; } }
  g.putImageData(img, 0, 0);
  const sx = 118, sy = Math.round(H * 0.735);
  g.fillStyle = 'rgba(255,236,190,.35)'; g.beginPath(); g.arc(sx, sy, 15, 0, 6.3); g.fill();
  g.fillStyle = '#fff2c9'; g.beginPath(); g.arc(sx, sy, 8, 0, 6.3); g.fill();
  return pixelTex(c);
}

/** The banner cloth of the tall ruin: deep blue, gold emblem and trim (as on the poster). */
export function bannerTexture() {
  const [c, g] = canvas(16, 32);
  g.fillStyle = '#2f3a78'; g.fillRect(0, 0, 16, 32);
  g.fillStyle = '#26306a'; g.fillRect(0, 0, 2, 32); g.fillRect(14, 0, 2, 32);
  g.fillStyle = '#c9a85a'; g.fillRect(0, 0, 16, 1); g.fillRect(7, 6, 2, 14); g.fillRect(3, 11, 10, 2); g.fillRect(5, 8, 6, 1); g.fillRect(5, 16, 6, 1);
  // the swallow-tail cut
  g.clearRect(6, 28, 4, 4); g.clearRect(7, 26, 2, 2);
  return pixelTex(c);
}

/** A grass / reed tuft on transparent, drawn bottom-up. */
export function tuftTexture(seed = 3, reed = false) {
  const [c, g] = canvas(16, 16), r = rng(seed);
  const greens = reed ? ['#8a8f5a', '#73794b', '#a3a36a'] : ['#4f7a3d', '#3f6632', '#6a9450', '#2f4f2a'];
  for (let i = 0; i < (reed ? 5 : 9); i++) {
    let x = 2 + Math.floor(r() * 12); const h = (reed ? 9 : 5) + Math.floor(r() * 6), lean = r() < 0.5 ? -1 : 1;
    g.fillStyle = pick(r, greens);
    for (let y = 0; y < h; y++) { if (y > h * 0.5 && r() < 0.4) x += lean; g.fillRect(x, 15 - y, 1, 1); }
    if (reed && r() < 0.7) { g.fillStyle = '#5b4632'; g.fillRect(x, 15 - h, 1, 3); }
  }
  return pixelTex(c);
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

/** The lantern's halo: stepped rings, so it stays pixel art when it is scaled up. */
export function glowTexture() {
  const [c, g] = canvas(32, 32);
  [[15, 0.1], [11, 0.2], [7, 0.4], [4, 0.75]].forEach(([r, a]) => { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(16, 16, r!, 0, 6.3); g.fill(); });
  return pixelTex(c);
}
