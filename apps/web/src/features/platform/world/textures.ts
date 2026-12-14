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

/** A carved athlete flexing (front double biceps), as a pixel relief in warm stone, on transparent. Generated art, 64 × 76. */
export function statueTexture() {
  const W = 64, H = 76, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const OUT = '#3a2616', DARK = '#8a5f34', MID = '#c08a4a', LIGHT = '#eab86c', HI = '#ffe2a0';
  const ell = (cx: number, cy: number, rx: number, ry: number, col: string) => { g.fillStyle = col; for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry; if (dx * dx + dy * dy <= 1) g.fillRect(x, y, 1, 1); } };
  const quad = (pts: [number, number][], col: string) => { g.fillStyle = col; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  // the body, as [cx, cy, rx, ry] masses (mirrored left / right)
  const half: [number, number, number, number][] = [
    [26, 62, 6, 11], [25, 73, 4.5, 3], // thigh, calf top
    [22, 27, 5.5, 5.5], // deltoid
    [15, 23, 6.5, 4.6], // upper arm, out and slightly up
    [9, 14, 4, 7.5], [9.5, 5.5, 3.6, 3.6], // forearm up, fist
    [27, 31, 6.5, 5], // pec
  ];
  const mirror = (m: [number, number, number, number][]) => [...m, ...m.map(([x, y, a, b]) => [W - x, y, a, b] as [number, number, number, number])];
  const torso: [number, number][] = [[18, 26], [46, 26], [40, 46], [38, 52], [26, 52], [24, 46]];
  const draw = (grow: number, col: string) => {
    quad(torso.map(([x, y]) => [x + Math.sign(x - 32) * grow, y + (y < 30 ? -grow : grow)] as [number, number]), col);
    for (const [x, y, a, b] of mirror(half)) ell(x, y, a + grow, b + grow, col);
    ell(32, 53, 9 + grow, 5 + grow, col); ell(32, 21, 3 + grow, 3.5 + grow, col); ell(32, 13.5, 5 + grow, 6 + grow, col); // hips, neck, head
  };
  draw(1.2, OUT); draw(0, MID);
  // shadow side (right and under), then the lit side (up and left: the braziers)
  for (const [x, y, a, b] of mirror(half)) ell(x + 1.2, y + 1.4, a - 1.2, b - 1.2, DARK);
  quad([[33, 34], [44, 30], [39, 46], [37, 52], [33, 52]], DARK); ell(33.5, 15, 3.6, 4.6, DARK);
  for (const [x, y, a, b] of mirror(half)) ell(x - 0.6, y - 0.8, a - 1.6, b - 1.8, MID);
  for (const [x, y, a, b] of mirror([[26, 60, 4, 8], [22, 26, 3.6, 3.4], [15, 21.6, 5, 2.6], [27, 30, 5, 3.4], [9, 12, 2.4, 5]])) ell(x - 0.8, y - 0.8, a, b, LIGHT);
  for (const [x, y, a, b] of mirror([[14, 20.4, 3, 1.3], [26.5, 28.6, 3, 1.4], [21, 24.4, 2, 1.5], [25, 56, 2, 4]])) ell(x, y, a, b, HI); // biceps peak, pec, delt, quad
  ell(31, 12, 3.6, 4.4, LIGHT); ell(30, 10.5, 1.8, 2, HI); g.fillStyle = OUT; g.fillRect(27, 7, 10, 2); // face, brow / headband
  // abs: a carved grid, and the line between the pecs
  g.fillStyle = OUT; g.fillRect(32, 27, 1, 23);
  for (const y of [37, 41, 45]) { g.fillStyle = DARK; g.fillRect(27, y, 10, 1); g.fillStyle = LIGHT; g.fillRect(28, y + 1, 3, 1); g.fillRect(33, y + 1, 3, 1); }
  g.fillStyle = OUT; g.fillRect(31, 54, 2, 12); // between the legs
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** The athlete tucked into a ball, for forward rolls: one 32 × 48 cel in the athlete's own colours, the ball centred 10 px above the foot line. Generated. */
export function tuckTexture() {
  const c = document.createElement('canvas'); c.width = 32; c.height = 48; const g = c.getContext('2d')!;
  const cx = 16, cy = 34, R = 9.5;
  const OUT = '#1c1216', SKIN = '#e8b98a', SKIN2 = '#c98f62', TOP = '#f2ead8', SHORTS = '#2a2a3c', HAIR = '#6a3a22', BAND = '#d23a2a', SHOE = '#3a62c8';
  for (let y = 0; y < 48; y++) for (let x = 0; x < 32; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.hypot(dx, dy); if (d > R + 1) continue;
    let col = OUT;
    if (d <= R) {
      const a = Math.atan2(dy, dx); // the ball, by angle: head, back, seat, legs and shoes wrapped round
      if (d < 3.2) col = SKIN2; // arms hugging the knees, at the middle
      else if (a > -2.9 && a < -1.9) col = d > 6.5 ? HAIR : dy < -4 && d > 5 ? BAND : SKIN; // head, tucked in
      else if (a >= -1.9 && a < -0.2) col = TOP; // the back, in the tank top
      else if (a >= -0.2 && a < 0.9) col = SHORTS; // seat
      else if (a >= 0.9 && a < 2.3) col = d > 6.8 ? SKIN2 : SKIN; // thighs and shins
      else col = d > 5.5 ? SHOE : SKIN; // feet, by the head
    }
    g.fillStyle = col; g.fillRect(x, y, 1, 1);
  }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** A low sun: three banded discs, the 16-bit way. On transparent. */
export function sunTexture(colors: [string, string, string]) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d')!;
  [[31, colors[2]], [27, colors[1]], [22, colors[0]]].forEach(([r, col]) => { g.fillStyle = col as string; for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) if (Math.hypot(x + 0.5 - 32, y + 0.5 - 32) <= (r as number)) g.fillRect(x, y, 1, 1); });
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** A pharaoh's head in sandstone, as a pixel relief on transparent: the striped nemes headdress with its two lappets, the cobra on the brow, almond eyes lined with kohl, the false beard. Lit from the upper left. Generated art, 72 × 84, drawn upright (the stage topples and buries it). */
export function colossusTexture() {
  const W = 72, H = 84, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d')!;
  const OUT = '#3a2a22', DEEP = '#6e4c36', DARK = '#946a48', MID = '#bd8e60', LIGHT = '#dfb27a', HI = '#f8d8a0';
  const px = (x: number, y: number, w: number, h: number, col: string) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  const inEll = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
  // the silhouette: the nemes (a domed crown that flares to the shoulders), the face, the lappets, the neck and the beard
  const half = (y: number) => (y < 24 ? 0 : 20 + (y - 24) * 0.27); // the nemes' half width under the crown
  const nemes = (x: number, y: number) => inEll(x, y, 36, 24, 20, 18) || (y >= 24 && y < 66 && Math.abs(x + 0.5 - 36) <= half(y));
  const lappet = (x: number, y: number) => y >= 52 && y < 82 && ((x >= 15 && x < 25) || (x >= 47 && x < 57));
  const face = (x: number, y: number) => inEll(x, y, 36, 42, 13.5, 17.5);
  const neck = (x: number, y: number) => y >= 56 && y < 72 && x >= 29 && x < 43;
  const beard = (x: number, y: number) => y >= 58 && y < 80 && Math.abs(x + 0.5 - 36) <= 3.5 - (y - 58) * 0.06;
  const solid = (x: number, y: number) => nemes(x, y) || lappet(x, y) || face(x, y) || neck(x, y) || beard(x, y);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!solid(x, y)) { if (solid(x - 1, y) || solid(x + 1, y) || solid(x, y - 1) || solid(x, y + 1)) px(x, y, 1, 1, OUT); continue; }
    let col: string;
    if (face(x, y)) { // the face: a lit left cheek, a shaded right one
      const dx = (x + 0.5 - 36) / 13.5, dy = (y + 0.5 - 42) / 17.5, lit = -dx * 0.75 - dy * 0.45;
      col = lit > 0.55 ? HI : lit > 0.12 ? LIGHT : lit > -0.35 ? MID : DARK;
    } else if (beard(x, y)) col = (y - 58) % 4 < 2 ? MID : DARK; // the plaited false beard
    else if (neck(x, y)) col = x < 34 ? DARK : DEEP;
    else if (lappet(x, y)) col = (y % 4 < 2 ? LIGHT : DARK); // lappets: level stripes
    else { // the nemes: stripes that fan out from the brow
      const a = Math.atan2(y + 0.5 - 26, x + 0.5 - 36), band = Math.floor((a + Math.PI) / (Math.PI / 15));
      const shade = x > 40 ? 1 : 0; col = band % 2 ? (shade ? DARK : LIGHT) : shade ? DEEP : MID;
    }
    px(x, y, 1, 1, col);
  }
  // the headband and the cobra (uraeus) on the brow
  px(23, 25, 26, 2, HI); px(23, 27, 26, 1, OUT); px(34, 17, 4, 8, HI); px(33, 15, 6, 3, LIGHT); px(35, 13, 2, 2, HI); px(34, 20, 1, 5, DARK); px(38, 17, 1, 8, OUT);
  // brows, almond eyes with their kohl lines
  px(25, 34, 9, 1, DEEP); px(38, 34, 9, 1, DEEP);
  px(26, 37, 7, 2, OUT); px(27, 37, 4, 1, HI); px(29, 37, 2, 2, DEEP); px(22, 38, 4, 1, OUT);
  px(39, 37, 7, 2, OUT); px(40, 37, 4, 1, LIGHT); px(42, 37, 2, 2, DEEP); px(46, 38, 4, 1, OUT);
  // nose, lips, chin
  px(35, 36, 2, 10, HI); px(37, 37, 1, 9, DARK); px(33, 46, 6, 1, OUT); px(34, 45, 1, 1, DARK); px(38, 45, 1, 1, DEEP);
  px(31, 50, 10, 1, OUT); px(32, 49, 8, 1, LIGHT); px(32, 51, 8, 1, DARK); px(30, 50, 1, 1, DEEP); px(41, 50, 1, 1, DEEP);
  px(33, 55, 6, 1, DARK);
  // ears, half under the headdress, and a few cracks: it is old
  px(22, 38, 2, 7, MID); px(22, 38, 1, 7, OUT); px(48, 38, 2, 7, DARK); px(49, 38, 1, 7, OUT);
  px(12, 44, 1, 9, DEEP); px(13, 52, 3, 1, DEEP); px(55, 30, 1, 7, OUT); px(56, 36, 3, 1, OUT); px(44, 44, 1, 5, DEEP); px(45, 48, 2, 1, DEEP);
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
