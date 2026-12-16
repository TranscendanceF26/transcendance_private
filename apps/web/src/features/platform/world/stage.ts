// Owned by platform. The world stage: a real scene (Three.js), not effects on a picture. Terrain you can walk on, ruins as
// geometry in the depth buffer, weather on separate depth planes, one scene clock and one wind, an athlete placed at
// world-space foot coordinates, and a camera that follows the athlete (never the reverse). RENDER only: it reads no plan
// data and writes nothing. It is drawn small and scaled up with nearest sampling, which is what keeps the 16-bit look.
// Everything world-specific comes from a WorldConfig (config.ts): Pre-prep and The Grind are two configs of this file.
import * as THREE from 'three';
import type { WorldConfig } from './config';
import { bandTexture, glitterTexture, gradientTexture, pendingImages, pixelImage, rng, shadowTexture, blockTexture, castleTexture, sandTexture, sunTexture, waterTexture } from './textures';

export type StageMode = 'full' | 'lite';
export interface StageStats { frameMsP95: number; drawCalls: number; triangles: number; internal: string; s: number; length: number; grounded: boolean; anchor: string; running: boolean }
export interface Stage {
  /** Where the athlete should walk to, 0 → 1 along the route. The athlete gets there at its own pace. */
  setTarget(p: number): void;
  setPaused(on: boolean): void;
  setMode(m: StageMode): void;
  setDebug(on: boolean): void;
  layers(): { name: string; visible: boolean }[];
  setLayerVisible(name: string, on: boolean): void;
  /** Persisted state, 0 → 1: how bright the cairn's lantern burns (e.g. the share of today's quests that are done). */
  setLit(level: number): void;
  /** The one-off reaction to a real completion: the athlete cheers, the lantern flares, the wind gusts. */
  celebrate(): void;
  stats(): StageStats;
  /** Every image the scene asked for has arrived (or failed): the scene looks like itself, not half-drawn. */
  loaded(): boolean;
  resize(): void;
  destroy(): void;
}

const ATH = '/world-lab/athlete/', PACK = '/world-lab/worlds/';
const SPRITE = { src: '/quest/athlete/athlete-sheet.png', frames: 36, fw: 32, fh: 48, walk: [0, 1, 2, 3, 4, 5, 6, 7], idle: [8, 9, 10, 11, 12, 13, 14, 15], cheer: [16, 17] };
const STRONG = { walk: [18, 19, 20, 21, 22, 23, 24, 25], cheer: [26, 27] }; // the sheet's muscular athlete
// per-cel durations of the training clips (public/world-lab/athlete/athlete-training-pivots.json), in ms
const BURPEE_MS = [110, 105, 100, 95, 140, 90, 105, 115, 130, 130], CURL_MS = [130, 85, 78, 120, 135, 145, 160, 180];
// per-cel durations of the later worlds' clips (public/world-lab/worlds/registration.json), in ms
const DIVE_MS = [107, 85, 95, 90, 80, 65], FLEX_MS = [120, 95, 95, 165, 115, 120, 115, 125], FLAME_MS = [79, 93, 72, 85, 81, 76];
// the swimmer looks around slowly: [cel, seconds]. Cels: 0 right, 1 towards the shore, 2 left, 3 out over the lake
const SWIM: [number, number][] = [[3, 3.6], [0, 1.2], [1, 2.2], [2, 1.2]];
/** The cel a timed loop shows at time t (s). */
function frameAt(ms: number[], t: number) { let e = (t * 1000) % ms.reduce((a, b) => a + b, 0); for (let i = 0; i < ms.length; i++) { if (e < ms[i]!) return i; e -= ms[i]!; } return 0; }
/** The cel a clip that plays once shows at time t (s): it holds its last cel. */
function frameOnce(ms: number[], t: number) { let e = t * 1000; for (let i = 0; i < ms.length; i++) { if (e < ms[i]!) return i; e -= ms[i]!; } return ms.length - 1; }
const PX_PER_M = 24; // the athlete's pixel scale: 48 px frame = 2 m
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function createStage(canvas: HTMLCanvasElement, cfg: WorldConfig, opts: { mode: StageMode; onContextLost: () => void }): Stage {
  const WALK = cfg.strong ? STRONG.walk : SPRITE.walk, CHEER = cfg.strong ? STRONG.cheer : SPRITE.cheer;
  let mode = opts.mode, paused = false, debug = false, alive = true, raf = 0, running = false;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
  renderer.setPixelRatio(1); renderer.setClearColor(cfg.fog.color);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(cfg.fog.color, cfg.fog.near, cfg.fog.far);
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.3, 420);
  const drawables = new Map<string, THREE.Object3D>();
  const add = (name: string, o: THREE.Object3D) => { o.name = name; drawables.set(name, o); scene.add(o); return o; };
  const disposables: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(x: T) => { disposables.push(x); return x; };
  const url = (f: string) => (f.startsWith('/') ? f : cfg.art + f);
  const art = (f: string, repeat: 'none' | 'x' | 'xy' = 'none') => keep(pixelImage(url(f), kick, repeat));

  // ---------- route: centreline, arc length, ground ----------
  const curve = new THREE.CatmullRomCurve3(cfg.route.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const N = 240, pts = curve.getSpacedPoints(N), LEN = curve.getLength();
  const distToRoute = (x: number, z: number) => {
    if (z > 30 || z < -26 || Math.abs(x) > 18) return 99;
    let m = 1e9;
    for (let i = 0; i <= N; i += 2) { const p = pts[i]!, dx = p.x - x, dz = p.z - z, d = dx * dx + dz * dz; if (d < m) m = d; }
    return Math.sqrt(m);
  };
  const ground = (x: number, z: number) => cfg.height(x, z, distToRoute(x, z));
  /** The height of the platform under this point of the route, if any (the jump starts `lead` before its front face). */
  const onPlatform = (x: number, z: number) => { for (const p of cfg.platforms ?? []) if (Math.abs(x - p.x) < p.w / 2 && z < p.z + p.d / 2 + p.lead && z > p.z - p.d / 2) return p.h; return 0; };
  /** Position on the centreline at distance s, clamped to the authored length: never extrapolated, never looped. */
  const at = (s: number, out: THREE.Vector3, tangent?: THREE.Vector3) => {
    const u = clamp(s / LEN, 0, 1); curve.getPointAt(u, out); out.y = ground(out.x, out.z) + onPlatform(out.x, out.z);
    if (tangent) { curve.getTangentAt(u, tangent); tangent.y = 0; tangent.normalize(); }
    return out;
  };

  // ---------- light ----------
  const L = cfg.light;
  const hemi = new THREE.HemisphereLight(L.sky, L.ground, L.hemi); scene.add(hemi);
  const fill = new THREE.DirectionalLight(L.fill, L.fillPower); fill.position.set(14, 22, 40); scene.add(fill); // soft bounce on the faces we look at
  const sun = new THREE.DirectionalLight(L.sun, L.sunPower); sun.position.set(...L.sunFrom); scene.add(sun);
  const lamp = new THREE.PointLight('#ffb060', 0, 11, 1.6); scene.add(lamp);

  // ---------- far: sky, ridges, weather bands (each on its own depth) ----------
  const basic = (map: THREE.Texture, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => keep(new THREE.MeshBasicMaterial({ map, fog: false, ...o }));
  const plane = (w: number, h: number) => keep(new THREE.PlaneGeometry(w, h));
  const skyAt = 'file' in cfg.sky ? { w: cfg.sky.w, h: cfg.sky.h, x: cfg.sky.x, y: cfg.sky.y } : { w: 900, h: 300, x: 0, y: 40 };
  // The sky plate is mirrored once to the left, so the view never runs past its edge (its sun stays where the config puts it).
  const skyTex = 'file' in cfg.sky ? art(cfg.sky.file) : keep(gradientTexture(cfg.sky.gradient));
  // A square night backdrop (`show`) is framed on its lower part and mirrored on both sides; the wide day plate is mirrored once, to the left.
  const mirrored = 'file' in cfg.sky, square = 'file' in cfg.sky && !!cfg.sky.show;
  if (mirrored) { skyTex.wrapS = THREE.MirroredRepeatWrapping; skyTex.repeat.x = square ? 3 : 2; skyTex.offset.x = 1; }
  if ('file' in cfg.sky && cfg.sky.show) skyTex.repeat.y = cfg.sky.show;
  const skyWide = square ? 3 : mirrored ? 2 : 1, skyShift = mirrored && !square ? -skyAt.w / 2 : 0;
  const sky = new THREE.Mesh(plane(skyAt.w * skyWide, skyAt.h), basic(skyTex, { depthWrite: false }));
  sky.position.set(skyAt.x + skyShift, skyAt.y, -300); sky.renderOrder = -20; add('sky', sky);
  const sunDisc = cfg.sunDisc ? new THREE.Mesh(plane(cfg.sunDisc.size, cfg.sunDisc.size), basic(keep(sunTexture(cfg.sunDisc.colors)), { transparent: true, depthWrite: false })) : null;
  if (sunDisc) { sunDisc.renderOrder = -19; add('sun', sunDisc); } // behind every ridge and cloud band, in front of the sky
  for (const r of cfg.ridges) { // a strip that tiles in X; `show` keeps only its top part
    const t = art(r.file, 'x'); t.repeat.set(r.tiles, r.show); t.offset.y = 1 - r.show;
    const h = r.tileW / 4 * r.show, m = new THREE.Mesh(plane(r.tileW * r.tiles, h), basic(t, { transparent: true, alphaTest: 0.5, color: r.color ?? '#ffffff' })); m.position.set(0, r.top - h / 2, r.z); m.renderOrder = r.order; add(r.name, m);
  }
  const bands: { mesh: THREE.Mesh; tex: THREE.Texture; speed: number; base: number; z: number; y: number; near?: boolean; fall: number }[] = [];
  for (const b of cfg.bands) {
    const tex = keep(bandTexture(url(b.file), kick)); tex.repeat.x = b.rep;
    if (b.fall) { tex.wrapT = THREE.RepeatWrapping; tex.repeat.y = b.repY ?? 1; }
    const mat = keep(new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: b.opacity, depthWrite: false, fog: false, color: b.color ?? '#ffffff', blending: b.additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
    const mesh = new THREE.Mesh(plane(b.w, b.h), mat); mesh.position.set(0, b.y, b.z); mesh.renderOrder = b.order;
    if (b.lite) mesh.userData.liteOff = true;
    bands.push({ mesh, tex, speed: b.speed, base: b.opacity, z: b.z, y: b.y, near: b.near, fall: b.fall ?? 0 }); add(b.name, mesh);
  }

  /** True under a flight of steps: there the terrain sinks, and the step blocks are the surface the feet stand on. */
  const underSteps = (z: number, d: number) => !!cfg.flights && d < cfg.flights.width / 2 + 0.6 && cfg.flights.list.some((fl) => z <= fl.z0 + 0.5 && z >= fl.z0 - fl.n * cfg.flights!.run - 0.5);
  // ---------- terrain: one mesh, built from the same height function the feet use ----------
  {
    const X0 = -44, X1 = 44, Z0 = 28, Z1 = -76, nx = 88, nz = 104, pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [], r = rng(5), T = cfg.terrain;
    const pathA = new THREE.Color(T.path[0]), pathB = new THREE.Color(T.path[1]), landA = new THREE.Color(T.land[0]), landB = new THREE.Color(T.land[1]), farC = new THREE.Color(T.far), c = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = X0 + (X1 - X0) * i / nx, z = Z0 + (Z1 - Z0) * j / nz, d = distToRoute(x, z);
      pos.push(x, cfg.height(x, z, d) - (underSteps(z, d) ? 0.7 : 0), z); uv.push(x / ((T.tilePx ?? 64) / PX_PER_M), z / ((T.tilePx ?? 64) / PX_PER_M)); // the ground tile at the athlete's pixel scale
      const k = r();
      if (d < cfg.halfWidth * 0.8) c.copy(k < 0.5 ? pathA : pathB); else if (d < cfg.halfWidth * 1.5) c.copy(k < 0.5 ? pathB : landB); else c.copy(k < 0.55 ? landA : landB);
      if (z < T.farFrom) c.lerp(farC, clamp((T.farFrom - z) / 8, 0, 1));
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, e = a + nx + 1, f = e + 1; idx.push(a, b, e, b, f, e); }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const map = T.map === 'gen:sand' ? keep(sandTexture()) : T.map === 'gen:blocks' ? keep(blockTexture()) : art(T.map, 'xy');
    add('terrain', new THREE.Mesh(g, keep(new THREE.MeshLambertMaterial({ vertexColors: true, map, flatShading: true, ...(T.glow ? { emissive: '#ffffff', emissiveMap: map, emissiveIntensity: T.glow } : {}) }))));
  }

  if (cfg.floor) { const m = new THREE.Mesh(plane(900, 900), keep(new THREE.MeshBasicMaterial({ color: cfg.floor.color, fog: true }))); m.rotation.x = -Math.PI / 2; m.position.set(0, cfg.floor.y, -200); add('floor', m); }
  // ---------- lava: a flat glowing surface under the rock, its texture scrolling ----------
  // ---------- water: a flat, slowly drifting surface, and the low sun's glitter trail on it ----------
  const waterTex = cfg.water ? (cfg.water.map ? art(cfg.water.map, 'xy') : keep(waterTexture(cfg.water.colors))) : null, glitterTex = cfg.water?.glitter ? keep(glitterTexture()) : null;
  if (cfg.water && waterTex) {
    { const k = cfg.water.map ? 2 : 3; waterTex.repeat.set(360 / (64 / PX_PER_M) / k, 360 / (64 / PX_PER_M) / k); } // 2 to 3× the athlete's pixel scale: wide, calm ripples
    const m = new THREE.Mesh(plane(360, 360), keep(new THREE.MeshBasicMaterial({ map: waterTex, fog: true }))); m.rotation.x = -Math.PI / 2; m.position.set(0, cfg.water.y, -150); add('water', m);
    if (cfg.water.glitter && glitterTex) {
      const G = cfg.water.glitter; glitterTex.repeat.set(1, 14);
      const g = new THREE.Mesh(plane(G.width, 300), keep(new THREE.MeshBasicMaterial({ map: glitterTex, color: G.color, transparent: true, opacity: 0.85, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })));
      g.rotation.x = -Math.PI / 2; g.position.set(G.x, cfg.water.y + 0.03, -160); g.renderOrder = 2; add('sun-glitter', g);
    }
  }
  const lavaTex = cfg.lava ? art(cfg.lava.map, 'xy') : null;
  if (cfg.lava && lavaTex) {
    lavaTex.repeat.set(88 / (64 / PX_PER_M) / 2.5, 104 / (64 / PX_PER_M) / 2.5); // 2.5× the athlete's pixel scale: a wide, slow flow
    const m = new THREE.Mesh(plane(88, 104), keep(new THREE.MeshBasicMaterial({ map: lavaTex, fog: true }))); m.rotation.x = -Math.PI / 2; m.position.set(0, cfg.lava.y, -24); add('lava', m);
  }

  // ---------- stone: pillars as geometry, so they occlude and are occluded for real ----------
  const stone = keep(new THREE.MeshLambertMaterial({ map: cfg.stone.map === 'gen:blocks' ? keep(blockTexture()) : art(cfg.stone.map, 'xy'), flatShading: true, color: cfg.stone.tint ?? '#ffffff' }));
  const capMat = keep(new THREE.MeshLambertMaterial({ color: cfg.stone.cap, flatShading: true }));
  const box = (w: number, h: number, d: number, mat: THREE.Material) => {
    const g = keep(new THREE.BoxGeometry(w, h, d)), a = g.getAttribute('uv') as THREE.BufferAttribute;
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // the 32 px stone tile at the athlete's pixel scale, whatever the block's size
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; a.setXY(i, a.getX(i) * dims[f]![0]! / (32 / PX_PER_M), a.getY(i) * dims[f]![1]! / (32 / PX_PER_M)); }
    return new THREE.Mesh(g, mat);
  };
  const woodMat = keep(new THREE.MeshLambertMaterial({ color: cfg.wood ?? '#7a5236', flatShading: true }));
  const paleMat = keep(new THREE.MeshLambertMaterial({ color: '#cdb596', flatShading: true, emissive: '#5a3a1e', emissiveIntensity: 0.12 }));
  const ironMat = keep(new THREE.MeshLambertMaterial({ color: '#2a2630', flatShading: true }));
  const ruins = new THREE.Group(), R = rng(9);
  for (const q of cfg.pillars) {
    const g = new THREE.Group(); g.position.set(q.x, ground(q.x, q.z) - 0.3, q.z); g.rotation.y = q.rot ?? 0;
    let y = 0; const courses = Math.max(1, Math.round(q.h / 0.9));
    for (let i = 0; i < courses; i++) { // stacked, slightly shifted blocks: a ruined silhouette, not a clean box
      const ch = (q.h + 0.3) / courses, s = 1 - i * 0.02, b = box(q.w * s + (R() - 0.5) * 0.12, ch, q.d * s + (R() - 0.5) * 0.12, q.wood ? woodMat : stone);
      b.position.set((R() - 0.5) * 0.1, y + ch / 2, (R() - 0.5) * 0.1); b.rotation.y = (R() - 0.5) * 0.08; g.add(b); y += ch;
    }
    if (q.cap) { const m = new THREE.Mesh(keep(new THREE.BoxGeometry(q.w * 0.9, 0.22, q.d * 0.9)), capMat); m.position.y = y + 0.08; g.add(m); const m2 = new THREE.Mesh(keep(new THREE.BoxGeometry(q.w * 0.45, 0.3, q.d * 0.5)), capMat); m2.position.set(q.w * 0.2, y + 0.2, -q.d * 0.1); g.add(m2); }
    ruins.add(g);
  }
  if (cfg.flights) { // real steps on the route: one block per step, its top exactly where height() puts the feet
    const F = cfg.flights;
    for (const fl of F.list) for (let i = 0; i < fl.n; i++) {
      const zc = fl.z0 - (i + 0.5) * F.run; let best = pts[0]!; for (const q of pts) if (Math.abs(q.z - zc) < Math.abs(best.z - zc)) best = q; // the route's x at this step
      const top = cfg.height(best.x, zc, 0), h = F.rise + 1.6, b = box(F.width, h, F.run, stone); b.position.set(best.x, top - h / 2, zc); ruins.add(b);
    }
  }
  const flatMats = new Map<string, THREE.Material>();
  const flat = (color: string, glow?: boolean) => { const key = color + (glow ? '*' : ''); let m = flatMats.get(key); if (!m) { m = keep(glow ? new THREE.MeshBasicMaterial({ color, fog: false }) : new THREE.MeshLambertMaterial({ color, flatShading: true })); flatMats.set(key, m); } return m; };
  for (const k of cfg.blocks ?? []) { const b = k.color ? new THREE.Mesh(keep(new THREE.BoxGeometry(k.w, k.h, k.d)), flat(k.color, k.glow)) : k.iron || k.pale ? new THREE.Mesh(keep(new THREE.BoxGeometry(k.w, k.h, k.d)), k.pale ? paleMat : ironMat) : box(k.w, k.h, k.d, k.wood ? woodMat : stone); b.position.set(k.x, ground(k.x, k.z) + k.y + k.h / 2, k.z); b.rotation.y = k.rot ?? 0; ruins.add(b); }
  for (const T of cfg.spires ?? []) { // a castle tower: a golden shaft from far below, a blue spire, a flag
    const shaft = box(T.w, T.top + 18, T.w, stone); shaft.position.set(T.x, (T.top - 18) / 2, T.z); ruins.add(shaft);
    const rim = new THREE.Mesh(keep(new THREE.BoxGeometry(T.w + 0.7, 0.5, T.w + 0.7)), flat('#ffe08a')); rim.position.set(T.x, T.top + 0.25, T.z); ruins.add(rim);
    const cone = new THREE.Mesh(keep(new THREE.ConeGeometry(T.w * 0.78, T.cone, 6)), flat('#3a62c8')); cone.position.set(T.x, T.top + 0.5 + T.cone / 2, T.z); ruins.add(cone);
    const mast = new THREE.Mesh(keep(new THREE.BoxGeometry(0.1, 1.6, 0.1)), flat('#4a3010')); mast.position.set(T.x, T.top + 0.5 + T.cone + 0.8, T.z); ruins.add(mast);
    const flag = new THREE.Mesh(keep(new THREE.BoxGeometry(1.1, 0.55, 0.06)), flat('#fff6cc', true)); flag.position.set(T.x + 0.6, T.top + 0.5 + T.cone + 1.3, T.z); ruins.add(flag);
    for (let y = 1.5; y < T.top - 0.8; y += 2.6) { const w = new THREE.Mesh(keep(new THREE.BoxGeometry(0.5, 0.9, 0.08)), flat('#fffbe0', true)); w.position.set(T.x, y, T.z + T.w / 2 + 0.03); ruins.add(w); } // lit windows
  }
  for (const p of cfg.platforms ?? []) { const b = box(p.w, p.h + 1, p.d, stone); b.position.set(p.x, ground(p.x, p.z) + (p.h - 1) / 2, p.z); ruins.add(b); }
  if (cfg.stairs) { // steps climbing away from the end of the route
    const st = cfg.stairs, e = new THREE.Vector3(), t = new THREE.Vector3(); at(LEN, e, t);
    for (let i = 0; i < st.count; i++) {
      const b = box(st.width, st.rise * (i + 1) + 0.6, st.run, stone), d = 1.2 + st.run * i;
      b.position.set(e.x + t.x * d, e.y - 0.6 + (st.rise * (i + 1) + 0.6) / 2, e.z + t.z * d); b.rotation.y = Math.atan2(t.x, t.z); ruins.add(b);
    }
  }
  if (cfg.pillars.length || cfg.stairs || cfg.flights || cfg.blocks || cfg.spires || cfg.platforms) add('stonework', ruins);

  // ---------- painted ruins: flat cut-outs standing in the world (they hide and are hidden like anything else) ----------
  let gate: { x: number; z: number } | null = null; const flatLights: THREE.MeshBasicMaterial[] = [];
  for (const f of cfg.flats) {
    const mPerPx = f.size / f.px[0], h = f.px[1] * mPerPx, g = keep(new THREE.PlaneGeometry(f.size, h)); g.translate(0, h / 2 - (f.base ?? 0) * mPerPx, 0);
    const m = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: art(f.file), alphaTest: 0.5, side: THREE.DoubleSide, color: f.glow ? '#ffffff' : L.athlete, fog: !f.glow })));
    m.position.set(f.x, ground(f.x, f.z) + (f.y ?? 0), f.z); m.rotation.y = f.rot ?? 0; add(f.name, m);
    if (f.light) { // light in its opening: the mask sits just behind the frame, on the same pivot
      const lm = keep(new THREE.MeshBasicMaterial({ map: art(f.light.file), color: f.light.color, transparent: true, opacity: 0.2, depthWrite: false, fog: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      const l = new THREE.Mesh(g, lm); l.position.copy(m.position); l.position.x -= Math.sin(m.rotation.y) * 0.06; l.position.z -= Math.cos(m.rotation.y) * 0.06; l.rotation.y = m.rotation.y; l.renderOrder = 1; add(`${f.name}-light`, l); flatLights.push(lm);
    }
    if (f.name === cfg.gate) gate = { x: f.x, z: f.z };
  }

  // ---------- columns: basalt prisms on every rock that stands above the lava (one instanced mesh) ----------
  if (cfg.columns) {
    const C = cfg.columns, r = rng(C.seed), geo = keep(new THREE.CylinderGeometry(0.5, 0.56, 1, 6, 1)); geo.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(geo, stone, C.count), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let n = 0;
    for (let tries = 0; n < C.count && tries < C.count * 40; tries++) {
      const x = (r() - 0.5) * 70, z = 18 - r() * 62, d = distToRoute(x, z), y = ground(x, z);
      if (d < C.clear || y < C.above) continue;
      const w = 0.7 + r() * 1.1, h = 0.7 + r() * C.tall + (z < -20 || Math.abs(x) > 14 ? r() * 5 : 0); // taller on the rim, to close the horizon
      p.set(x, y - 0.6, z); q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, r() * 1.05); s.set(w, h + 0.6, w); im.setMatrixAt(n++, m.compose(p, q, s));
    }
    im.count = n; add('columns', im);
  }

  // ---------- props: rocks, the cairn with its lantern ----------
  const props = new THREE.Group(), P = rng(17);
  const rockMat = keep(new THREE.MeshLambertMaterial({ color: cfg.rocks.color, flatShading: true })), rockGeo = keep(new THREE.IcosahedronGeometry(1, 0));
  for (let i = 0; i < cfg.rocks.count; i++) {
    const x = (P() - 0.5) * 36, z = 14 - P() * 32, d = distToRoute(x, z); if (d < Math.max(1.7, cfg.clear ?? 0) || (cfg.lava && ground(x, z) < cfg.lava.y + 0.2)) continue;
    const m = new THREE.Mesh(rockGeo, rockMat), s = 0.25 + P() * 0.6; m.scale.set(s * (0.8 + P() * 0.6), s * 0.7, s); m.position.set(x, ground(x, z) + s * 0.2, z); m.rotation.set(P() * 3, P() * 3, P() * 3); props.add(m);
  }
  add('rocks', props);
  const cairn = new THREE.Group(), cz = cfg.cairn, cy = ground(cz.x, cz.z);
  [[0.62, 0.42], [0.48, 0.36], [0.36, 0.3], [0.24, 0.24]].reduce((y, [rad, h]) => { const m = new THREE.Mesh(rockGeo, rockMat); m.scale.set(rad!, h! * 0.75, rad!); m.position.set(cz.x + (P() - 0.5) * 0.08, y + h! * 0.5, cz.z); m.rotation.y = P() * 3; cairn.add(m); return y + h! * 0.78; }, cy - 0.05);
  // the lantern: a lit / unlit pair on the same spot (cross-faded), and its halo
  const LAN = '/world-lab/preprep/', lanternPos = new THREE.Vector3(cz.x, cy + 1.34, cz.z), lanternGeo = plane(8 / PX_PER_M * 1.5, 12 / PX_PER_M * 1.5);
  const lanternOff = new THREE.Mesh(lanternGeo, keep(new THREE.MeshBasicMaterial({ map: art(`${LAN}lantern-unlit-8x12.png`), alphaTest: 0.5 })));
  const lanternLitMat = keep(new THREE.MeshBasicMaterial({ map: art(`${LAN}lantern-lit-8x12.png`), transparent: true, opacity: 0, fog: false }));
  const lanternLit = new THREE.Mesh(lanternGeo, lanternLitMat); lanternLit.renderOrder = 6;
  lanternOff.position.copy(lanternPos); lanternLit.position.copy(lanternPos); cairn.add(lanternOff, lanternLit);
  const glowMat = keep(new THREE.MeshBasicMaterial({ map: art(`${LAN}lantern-halo-32.png`), transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  const glow = new THREE.Mesh(plane(3, 3), glowMat); glow.position.copy(lanternPos); glow.renderOrder = 7; cairn.add(glow);
  lamp.position.set(cz.x - 0.2, cy + 1.5, cz.z + 0.5);
  add('cairn', cairn);

  // ---------- barbells: a bar, plates, and a rack of two uprights (dark iron) ----------
  if (cfg.barbells?.length) {
    const gym = new THREE.Group(), plateGeo = keep(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 8)); plateGeo.rotateZ(Math.PI / 2);
    for (const B of cfg.barbells) {
      const g = new THREE.Group(), y = B.rack ? 1.15 : 0.42; g.position.set(B.x, ground(B.x, B.z), B.z); g.rotation.y = B.rot ?? 0;
      const bar = new THREE.Mesh(keep(new THREE.BoxGeometry(B.len, 0.07, 0.07)), ironMat); bar.position.y = y; g.add(bar);
      for (const side of [-1, 1]) for (let i = 0; i < B.plates; i++) { const p = new THREE.Mesh(plateGeo, ironMat); p.position.set(side * (B.len / 2 - 0.12 - i * 0.14), y, 0); g.add(p); }
      if (B.rack) for (const side of [-1, 1]) { const u = new THREE.Mesh(keep(new THREE.BoxGeometry(0.14, 1.9, 0.14)), ironMat); u.position.set(side * B.len * 0.24, 0.95, 0.16); g.add(u); const f = new THREE.Mesh(keep(new THREE.BoxGeometry(0.14, 0.1, 1.1)), ironMat); f.position.set(side * B.len * 0.24, 0.05, 0.1); g.add(f); }
      gym.add(g);
    }
    add('barbells', gym);
  }
  // ---------- the statue: a carved relief, lit warm by the fires ----------
  const statueMat = cfg.statue ? keep(new THREE.MeshBasicMaterial({ map: art(cfg.statue.file), alphaTest: 0.5, fog: false })) : null;
  // ---------- the castle: a glowing relief, with a wide halo behind it ----------
  const castleHalo = cfg.castle ? keep(new THREE.MeshBasicMaterial({ map: art('/world-lab/preprep/lantern-halo-32.png'), color: '#ffc860', transparent: true, opacity: 0.55, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })) : null;
  if (cfg.castle && castleHalo) {
    const C = cfg.castle, w = C.h * 112 / 96, y0 = ground(C.x, C.z), g = keep(new THREE.PlaneGeometry(w, C.h)); g.translate(0, C.h / 2, 0);
    const halo = new THREE.Mesh(plane(w * 2.1, C.h * 2.1), castleHalo); halo.position.set(C.x, y0 + C.h * 0.55, C.z - 0.6); halo.renderOrder = -1; add('castle-glow', halo);
    const m = new THREE.Mesh(g, keep(new THREE.MeshBasicMaterial({ map: keep(castleTexture()), alphaTest: 0.5, fog: false }))); m.position.set(C.x, y0 - 0.1, C.z); add('castle', m);
  }
  if (cfg.statue && statueMat) {
    const T = cfg.statue, w = T.h * T.px[0] / T.px[1], g = keep(new THREE.PlaneGeometry(w, T.h)); g.translate(0, T.h / 2, 0); // a plaque set in the wall
    const m = new THREE.Mesh(g, statueMat); m.position.set(T.x, ground(T.x, T.z) + (T.y ?? 0), T.z); add('statue', m);
  }
  // ---------- braziers: a stone post, a bowl, a flame that flickers and the light it throws ----------
  const flames: { flame: THREE.Mesh; halo: THREE.Mesh; light: THREE.PointLight | null; ph: number }[] = [], flameTex: THREE.Texture[] = [];
  if (cfg.braziers?.length) {
    const fires = new THREE.Group(), haloTex = art(`${LAN}lantern-halo-32.png`);
    // the flame is a painted loop of 6 cels (16 × 24 px, pivot (8, 23) on the bowl); three copies, so the fires do not burn in step
    for (let j = 0; j < 3; j++) { const t = art(`${PACK}fx/brazier-flame.png`); t.repeat.x = 1 / 6; flameTex.push(t); }
    const flameMats = flameTex.map((map) => keep(new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, fog: false }))), FW_ = 16 / PX_PER_M * 1.5, FH_ = 24 / PX_PER_M * 1.5;
    const flameGeo = keep(new THREE.PlaneGeometry(FW_, FH_)); flameGeo.translate(0, FH_ / 2 - FH_ / 24, 0);
    cfg.braziers.forEach((B, i) => {
      const y0 = ground(B.x, B.z), post = box(0.55, B.h + 0.4, 0.55, stone); post.position.set(B.x, y0 - 0.4 + (B.h + 0.4) / 2, B.z); fires.add(post);
      const bowl = new THREE.Mesh(keep(new THREE.BoxGeometry(0.8, 0.18, 0.8)), ironMat); bowl.position.set(B.x, y0 + B.h + 0.09, B.z); fires.add(bowl);
      const flame = new THREE.Mesh(flameGeo, flameMats[i % 3]!); flame.position.set(B.x, y0 + B.h + 0.18, B.z); fires.add(flame);
      const halo = new THREE.Mesh(plane(2.6, 2.6), keep(new THREE.MeshBasicMaterial({ map: haloTex, color: '#ff9a3a', transparent: true, opacity: 0.8, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }))); halo.position.set(B.x, y0 + B.h + 0.6, B.z); halo.renderOrder = 7; fires.add(halo);
      let light: THREE.PointLight | null = null;
      if (i < 3) { light = new THREE.PointLight('#ff9440', 0, 12, 1.5); light.position.set(B.x, y0 + B.h + 0.9, B.z + 0.4); scene.add(light); }
      flames.push({ flame, halo, light, ph: i * 1.7 });
    });
    add('braziers', fires);
  }

  // ---------- grass and reeds: instanced, bent by the same wind ----------
  const uniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
  const tufts = (name: string, tex: THREE.Texture, count: number, size: number, seed: number, nearRoute: boolean) => {
    const mat = keep(new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, side: THREE.DoubleSide }));
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime; sh.uniforms.uWind = uniforms.uWind;
      sh.vertexShader = `uniform float uTime;\nuniform float uWind;\n${sh.vertexShader}`.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n float szPh = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.9;\n transformed.x += (sin(uTime * 1.7 + szPh) * 0.6 + sin(uTime * 0.6 + szPh * 0.3) * 0.4) * uWind * uv.y * 0.22;`);
    };
    const g = keep(new THREE.PlaneGeometry(size, size)); g.translate(0, size / 2 - size * 2 / 16, 0); // the tufts stand on row 14 of 16
    const im = new THREE.InstancedMesh(g, mat, count), r = rng(seed), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let n = 0;
    for (let tries = 0; n < count && tries < count * 20; tries++) {
      const x = (r() - 0.5) * 30, z = 16 - r() * 35, d = distToRoute(x, z);
      const clear = Math.max(cfg.halfWidth + (nearRoute ? 0.7 : 0.2), cfg.clear ?? 0);
      if (d < clear || (nearRoute && d > clear + 2.9)) continue;
      const k = 0.7 + r() * 0.7; p.set(x, ground(x, z) - 0.03, z); q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, (r() - 0.5) * 0.6); s.set(k, k, k);
      im.setMatrixAt(n++, m.compose(p, q, s));
    }
    im.count = n; im.userData.full = n; return add(name, im) as THREE.InstancedMesh;
  };
  const tuftSets = [
    ...cfg.tufts.grass.map((f, i) => tufts(`grass-${i + 1}`, art(f), cfg.tufts.grassEach, 0.66, 31 + i, false)),
    ...cfg.tufts.reeds.map((f, i) => tufts(`reeds-${i + 1}`, art(f), cfg.tufts.reedEach, 0.8, 47 + i, true)),
  ];

  // ---------- the banner: cloth pinned at the top, moved by the scene wind ----------
  const bannerGeo = keep(new THREE.PlaneGeometry(0.95, 2.0, 4, 8)), bannerRest = (bannerGeo.getAttribute('position') as THREE.BufferAttribute).array.slice();
  if (cfg.banner) {
    const b = cfg.banner, banner = new THREE.Group(); banner.position.set(b.x, ground(b.x, b.z) + b.y, b.z);
    const cloth = new THREE.Mesh(bannerGeo, keep(new THREE.MeshLambertMaterial({ map: art(b.file), alphaTest: 0.5, side: THREE.DoubleSide }))); cloth.position.y = -1.0; banner.add(cloth);
    const pole = new THREE.Mesh(keep(new THREE.BoxGeometry(1.5, 0.08, 0.08)), keep(new THREE.MeshLambertMaterial({ color: '#4a3a2c' }))); pole.position.x = -0.2; banner.add(pole);
    add('banner', banner);
  }

  // ---------- the athlete: pixel billboards standing on the ground, with a contact shadow ----------
  // Clips: [frames, pivot x, pivot y]. The rear sheet (the repo's) has its feet on the frame's last row (y = 48); the new views use y = 44.
  const clip = (file: string, frames: number, px = 16, py = 44) => { const tex = keep(pixelImage(file, kick)); tex.repeat.x = 1 / frames; return { tex, frames, dx: (16 - px) / PX_PER_M, lift: (py - 44) / PX_PER_M }; };
  const CLIPS = { rear: clip(SPRITE.src, SPRITE.frames, 16, 48), front: clip(`${ATH}athlete-walk-front.png`, 8), profile: clip(`${ATH}athlete-walk-profile-right.png`, 8),
    burpee: clip(`${ATH}athlete-burpee-profile-right.png`, 10), curl: clip(`${ATH}athlete-curl-front.png`, 8),
    lookUp: clip(`${ATH}athlete-idle-look-up.png`, 1), planted: clip(`${ATH}athlete-settle-planted.png`, 1), pushup: clip(`${ATH}athlete-pushup-profile-right.png`, 8, 23) };
  const hop = { ready: false, on: false, t: 0, from: 0, y: 0 };
  const SPR = `${PACK}sprites/`;
  const run = cfg.run ? clip(`${SPR}run-rear.png`, 8) : null, roll = cfg.travel === 'roll' ? clip(`${SPR}roll-profile-right.png`, 8) : null, staff = cfg.staffs ? clip(`${SPR}walk-staffs-rear.png`, 8) : null, flex = cfg.flex ? clip(`${SPR}muscular-celebrate-front.png`, 8) : null;
  const diveClip = cfg.travel === 'dive' ? clip(`${SPR}jump-dive-profile-right.png`, 6) : null, swim = cfg.travel === 'dive' ? clip(`${SPR}swim-head.png`, 4, 16, 42) : null; // the swimmer's pivot is on the waterline
  const actorMat = keep(new THREE.MeshBasicMaterial({ map: CLIPS.rear.tex, alphaTest: 0.5, fog: true }));
  const actorGeo = keep(new THREE.PlaneGeometry(SPRITE.fw / PX_PER_M, SPRITE.fh / PX_PER_M)); actorGeo.translate(0, SPRITE.fh / PX_PER_M / 2 - 4 / PX_PER_M, 0); // pivot (16, 44) sits on the origin
  const actor = new THREE.Mesh(actorGeo, actorMat);
  /** Shows one frame of a clip; `flip` mirrors it around its pivot (the profiles face right). */
  const show = (c: { tex: THREE.Texture; frames: number; dx: number; lift: number }, f: number, flip = false) => {
    if (actorMat.map !== c.tex) actorMat.map = c.tex;
    c.tex.repeat.x = (flip ? -1 : 1) / c.frames; c.tex.offset.x = (flip ? f + 1 : f) / c.frames; actor.position.set(flip ? -c.dx : c.dx, c.lift, 0);
  };
  const shadow = new THREE.Mesh(plane(0.95, 0.42), keep(new THREE.MeshBasicMaterial({ map: keep(shadowTexture()), transparent: true, depthWrite: false, opacity: 0.8 }))); shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 1;
  const spin = new THREE.Group(); spin.add(actor); // a roll turns the athlete around its middle
  const billboard = new THREE.Group(); billboard.add(spin); billboard.scale.setScalar(cfg.athleteScale ?? 1);
  const actorGroup = new THREE.Group(); actorGroup.add(billboard, shadow); add('athlete', actorGroup);
  // the guests: painted loops of 4 cels, each on its own clock
  const guests = (cfg.guests ?? []).map((G, i) => {
    const tex = art(G.file); tex.repeat.x = 1 / G.ms.length;
    const m = new THREE.Mesh(actorGeo, keep(new THREE.MeshBasicMaterial({ map: tex, alphaTest: 0.5, color: L.athlete }))), y = ground(G.x, G.z); m.position.set(G.x, y, G.z); add(`guest-${i + 1}`, m);
    const sh = new THREE.Mesh(shadow.geometry, shadow.material); sh.rotation.x = -Math.PI / 2; sh.position.set(G.x, y + 0.06, G.z); sh.renderOrder = 1; scene.add(sh);
    return { m, tex, ms: G.ms, delay: G.delay };
  });

  // ---------- debug view: route, walkable ribbon, anchors, foot contact, camera vectors ----------
  const dbg = new THREE.Group(); dbg.visible = false; scene.add(dbg);
  const lineMat = (c: string) => keep(new THREE.LineBasicMaterial({ color: c, fog: false, depthTest: false }));
  const lineOf = (v: THREE.Vector3[], c: string) => { const l = new THREE.Line(keep(new THREE.BufferGeometry().setFromPoints(v)), lineMat(c)); l.renderOrder = 50; dbg.add(l); return l; };
  {
    const mid: THREE.Vector3[] = [], left: THREE.Vector3[] = [], right: THREE.Vector3[] = [], p = new THREE.Vector3(), t = new THREE.Vector3();
    for (let i = 0; i <= 80; i++) { at(LEN * i / 80, p, t); const nx = -t.z, nz = t.x, w = cfg.halfWidth; mid.push(p.clone().setY(p.y + 0.06));
      left.push(new THREE.Vector3(p.x + nx * w, ground(p.x + nx * w, p.z + nz * w) + 0.06, p.z + nz * w)); right.push(new THREE.Vector3(p.x - nx * w, ground(p.x - nx * w, p.z - nz * w) + 0.06, p.z - nz * w)); }
    lineOf(mid, '#ffe14a'); lineOf(left, '#39d9ff'); lineOf(right, '#39d9ff');
    cfg.anchors.forEach((a) => { const m = new THREE.Mesh(keep(new THREE.SphereGeometry(0.14, 6, 4)), keep(new THREE.MeshBasicMaterial({ color: '#ff5ad1', fog: false, depthTest: false }))); at(LEN * a.at, m.position); m.position.y += 0.15; m.renderOrder = 51; dbg.add(m); });
  }
  const contactRay = lineOf([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)], '#ff3b3b'), camVec = lineOf([new THREE.Vector3(), new THREE.Vector3(0, 1, 0)], '#ff8a2a');
  const contactRing = new THREE.Mesh(keep(new THREE.RingGeometry(0.22, 0.3, 10)), keep(new THREE.MeshBasicMaterial({ color: '#ff3b3b', fog: false, depthTest: false, side: THREE.DoubleSide }))); contactRing.rotation.x = -Math.PI / 2; contactRing.renderOrder = 52; dbg.add(contactRing);
  const wireMat = keep(new THREE.MeshBasicMaterial({ color: '#39d9ff', wireframe: true, fog: false, transparent: true, opacity: 0.22 }));

  // ---------- stars, and fireworks bursting ahead ----------
  const starField = new THREE.Group();
  if (cfg.stars) {
    const r = rng(61), a = new Float32Array(cfg.stars * 3); for (let i = 0; i < cfg.stars; i++) a.set([(r() - 0.5) * 620, 4 + r() * 150, -286], i * 3);
    const g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const pts = new THREE.Points(g, keep(new THREE.PointsMaterial({ color: '#fff6dc', size: 1, sizeAttenuation: false, fog: false, depthWrite: false }))); pts.frustumCulled = false; pts.renderOrder = -19; starField.add(pts); add('stars', starField);
  }
  const FW = 44, fwRnd = rng(123);
  const fireworks = (cfg.fireworks ?? []).map((color, i) => {
    const pos = new Float32Array(FW * 3), vel = new Float32Array(FW * 3), g = keep(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = keep(new THREE.PointsMaterial({ color, size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false, blending: THREE.AdditiveBlending }));
    const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.renderOrder = -9; scene.add(pts);
    return { pos, vel, g, mat, t: 9 - i * 0.8, life: 2.4 };
  });

  // ---------- state ----------
  const S = { t: 0, s: 0, sT: 0, v: 0, dist: 0, idle: 0, lit: 0, litLevel: 0, flare: 0, cheerUntil: 0, wind: 1, last: 0, frameMs: [] as number[], w: 0, h: 0, portrait: false, grounded: true, settled: false };
  const P0 = new THREE.Vector3(), T0 = new THREE.Vector3(0, 0, -1), heading = new THREE.Vector3(0, 0, -1), camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3(), tmp = new THREE.Vector3();
  const warm = new THREE.Color('#ffd6a0'), base = new THREE.Color(L.athlete), moveDir = new THREE.Vector3(0, 0, -1), groundGlow = new THREE.Color(L.ground);
  let facing: 'rear' | 'front' | 'profile' = 'rear', flip = false, camReady = false, skyY0 = 0;
  // the dive (travel 'dive'): on land, then in the air off the end of the route, then in the water for good
  const dives = cfg.travel === 'dive' && !!cfg.water && !!cfg.dive, D = { phase: 'land' as 'land' | 'air' | 'water', t: 0, splash: -1 }, off = new THREE.Vector3(), endDir = new THREE.Vector3();
  let lens = 0, lensWant = 0, lensSet = 0;
  const spot = cfg.travel === 'spot'; if (spot) { S.s = S.sT = LEN * (cfg.spot ?? 1); } // works on the spot: the scroll moves the camera only
  let pRaw = 0; // where the page's scroll is, even when the athlete no longer follows it // how far below the surface the feet hang: only the head stays out
  // the splash: drops thrown up from the water, and rings that spread on it
  const DROPS = 26, dropGeo = keep(new THREE.BufferGeometry()), dropPos = new Float32Array(DROPS * 3), dropVel = new Float32Array(DROPS * 3);
  dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3));
  const drops = new THREE.Points(dropGeo, keep(new THREE.PointsMaterial({ color: '#eaf6ff', size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false }))); drops.frustumCulled = false; drops.renderOrder = 8;
  const ringMat = [0, 1].map(() => keep(new THREE.MeshBasicMaterial({ color: '#dcecff', transparent: true, opacity: 0, depthWrite: false, fog: false })));
  const rings = ringMat.map((m) => { const r = new THREE.Mesh(keep(new THREE.RingGeometry(0.42, 0.5, 14)), m); r.rotation.x = -Math.PI / 2; r.renderOrder = 3; return r; });
  if (dives) { scene.add(drops, ...rings); }
  const dropRnd = rng(99);

  const camRail = new THREE.Vector3(), camTan = new THREE.Vector3(), start = new THREE.Vector3(), startTan = new THREE.Vector3();
  at(0, start, startTan);
  // where the gate sits on the route, so the camera can duck and look through it
  let gateS = -99; if (gate) { let m = 1e9; for (let i = 0; i <= N; i++) { const q = pts[i]!, d = (q.x - gate.x) ** 2 + (q.z - gate.z) ** 2; if (d < m) { m = d; gateS = LEN * i / N; } } }
  /** The camera rides the trail behind the athlete (so it goes through the gate too and never ends up inside a ruin). */
  function desiredCamera(idleAmt: number) {
    const arrive = sstep(0.86, 1, S.s / LEN);
    const swim = dives && D.phase !== 'land' ? 1 : 0; // in the water: the camera comes forward over the deck and rises, so the deck does not hide the swimmer
    const top = cfg.camera?.summit, rise = top ? sstep(0, 1, spot ? pRaw : S.s / LEN) : 0; // a summit shot: the further the athlete goes, the closer the camera comes, until it is over its head at the end
    const far0 = cfg.camera?.arriveBack, back0 = far0 !== undefined ? (S.portrait ? 11.5 : 9.6) + arrive * (far0 - (S.portrait ? 11.5 : 9.6)) : (1 - swim * 0.52) * (spot && cfg.camera?.far ? cfg.camera.far.back * (S.portrait ? 1.2 : 1) : S.portrait ? 11.5 - arrive * 3 : 9.6), up0 = spot && cfg.camera?.far ? cfg.camera.far.up : swim * 1.3 + (S.portrait ? 4.6 : 3.7) * (cfg.camera ? cfg.camera.up / 3.7 : 1);
    const back = top ? back0 + (top.back * (S.portrait ? 1.25 : 1) - back0) * rise : back0, up = top ? up0 + (top.up - up0) * rise : up0, side = (S.portrait ? 0.25 : 0.55) * (1 - rise);
    const sc = S.s - back;
    if (spot) { camRail.copy(P0).addScaledVector(T0, -back); camTan.copy(T0); } // straight behind the athlete, wherever the trail went
    else if (sc >= 0) at(sc, camRail, camTan); else { camRail.copy(start).addScaledVector(startTan, sc); camTan.copy(startTan); } // before the trailhead: straight back
    const rx = -camTan.z, rz = camTan.x; // right of the trail
    const drift = Math.sin(S.t * 0.16) * 0.45 * idleAmt, lift = Math.sin(S.t * 0.11 + 1) * 0.16 * idleAmt;
    wantPos.set(camRail.x + rx * (side + drift), 0, camRail.z + rz * (side + drift));
    const duck = spot ? 0 : 1 - sstep(2.5, 6.5, Math.abs(sc - gateS));
    wantPos.y = Math.max(P0.y + up + lift - duck * (up - 1.9), ground(wantPos.x, wantPos.z) + 1.5);
    // on arrival the quest board covers the lower screen: aim lower, so the athlete and the cairn sit above it
    const aim = cfg.camera?.aim ?? 1.5;
    const low = cfg.camera?.low ?? (cfg.rest === 'pushups' ? 1.5 : 0); // push-ups are low: aim lower still, so they stay above the quest board
    const drop = cfg.camera?.lift !== undefined ? 0 : arrive * (aim + low + (S.portrait ? 2.3 : 0.9)); // with a lift the camera stays level
    wantLook.set(P0.x + heading.x * 5, P0.y + aim - drop, P0.z + heading.z * 5);
    if (top) { const far = 5 + 40 * rise; wantLook.set(P0.x + heading.x * far, P0.y + aim + (top.aim - aim) * rise, P0.z + heading.z * far); } // level, far out: the whole view
    lensWant = top ? top.lift * rise : (cfg.camera?.lift ?? 0) * arrive;
    if (dives && D.phase !== 'land') { const board = sstep(0.35, 0.9, pRaw); wantLook.set(P0.x + off.x, P0.y + off.y + 0.9 - board * (S.portrait ? 3.8 : 2.8), P0.z + off.z); } // with the page scrolled back up there is no board to clear: look out over the lake // follow the jump, then keep the swimmer's head above the quest board
    if (S.portrait) wantLook.x += (cfg.cairn.x - P0.x) * 0.45 * arrive; // the narrow frame turns a little towards the cairn
  }

  function update(dt: number) {
    const amb = paused ? 0 : dt; // pause freezes the world's own motion; the athlete still answers the user
    S.t += amb;
    // --- athlete: walks to the target at its own speed (never bound to scroll pixels), settles on the route
    const rolls = cfg.travel === 'roll', gap = S.sT - S.s, far = Math.abs(gap) > 7, vmax = rolls ? 8.5 : dives ? 9 : far ? 8.5 : cfg.speed ?? 3.3;
    const want = Math.abs(gap) < 0.015 ? 0 : Math.sign(gap) * Math.min(vmax, Math.abs(gap) * 2.4 + 0.5);
    S.v += clamp(want - S.v, -14 * dt, 14 * dt);
    let step = S.v * dt; if (Math.abs(step) > Math.abs(gap)) { step = gap; S.v = 0; }
    const next = clamp(S.s + step, 0, LEN); // no valid next point past either end: hold the last valid one
    const moved = next - S.s; S.s = next; S.dist += moved;
    const moving = Math.abs(moved) > 1e-4;
    S.idle = moving ? 0 : S.idle + dt;
    at(S.s, P0, T0);
    heading.lerp(T0, 1 - Math.exp(-dt * 3)).normalize();
    S.grounded = Math.abs(P0.y - ground(P0.x, P0.z) - onPlatform(P0.x, P0.z)) < 1e-6 && distToRoute(P0.x, P0.z) <= cfg.halfWidth;
    const now = performance.now();
    // which side of the athlete the camera sees: walking away = back, towards us = front, across = profile
    if (moving) {
      moveDir.copy(T0).multiplyScalar(Math.sign(moved));
      const vx = P0.x - camPos.x, vz = P0.z - camPos.z, vl = Math.hypot(vx, vz) || 1, along = (moveDir.x * vx + moveDir.z * vz) / vl, across = (moveDir.x * -vz + moveDir.z * vx) / vl;
      const side = along > 0.55 ? 'rear' : along < -0.55 ? 'front' : 'profile';
      if (side !== 'profile' || Math.abs(along) < 0.4) facing = side; // a little hysteresis, so it does not flicker on a bend
      if (facing === 'profile') flip = across < 0;
    }
    const pushWait = rolls ? 0.15 : 1.2; // out of a roll, straight into the push-ups
    const stride = ((Math.floor(S.dist / 0.36) % 8) + 8) % 8; // a frame per 36 cm: feet step, they don't slide
    spin.position.y = 0; spin.rotation.z = 0; off.set(0, 0, 0);
    // a sudden change of level (a platform's edge) is a jump, not a teleport: the feet take an arc from the old height to the new one
    if (!hop.ready) { hop.ready = true; hop.y = P0.y; }
    if (!hop.on && Math.abs(P0.y - hop.y) > 0.5) { hop.on = true; hop.t = 0; hop.from = hop.y; }
    if (hop.on) { hop.t += dt; const k = Math.min(1, hop.t / 0.28); hop.y = hop.from + (P0.y - hop.from) * k + 4 * 0.5 * k * (1 - k); if (k >= 1) { hop.on = false; hop.y = P0.y; } } else hop.y = P0.y;
    const hopOff = hop.y - P0.y;
    let diveDone = false;
    if (dives) {
      const W = cfg.water!, J = cfg.dive!;
      if (D.phase === 'land' && S.sT >= LEN - 0.01 && S.s >= LEN - 0.01) { D.phase = 'air'; D.t = 0; endDir.set(T0.x - T0.z * 0.6, 0, T0.z + T0.x * 0.6).normalize(); } // the end of the deck: jump, forward and to the right (the clip is a right profile)
      if (D.phase === 'air') {
        // the clip plays once: two cels of take-off on the edge, then four in the air. Its rise and its nose-down are painted in the cels:
        // the only height added here is the real drop from the deck to the water (the last cel's impact point, 2 px above its pivot, ends on the surface)
        const prep = (DIVE_MS[0]! + DIVE_MS[1]!) / 1000, air = (DIVE_MS[2]! + DIVE_MS[3]! + DIVE_MS[4]! + DIVE_MS[5]!) / 1000;
        D.t += dt; const k = clamp((D.t - prep) / air, 0, 1), drop = W.y - 2 / PX_PER_M - P0.y;
        off.set(endDir.x * J.distance * k, drop * k * k, endDir.z * J.distance * k);
        show(diveClip!, frameOnce(DIVE_MS, D.t)); diveDone = true;
        if (k >= 1) { // the splash
          D.phase = 'water'; D.t = 0; D.splash = S.t;
          for (let i = 0; i < DROPS; i++) { const a = dropRnd() * 6.28, sp = 0.6 + dropRnd() * 2.2; dropPos.set([P0.x + off.x, W.y + 0.05, P0.z + off.z], i * 3); dropVel.set([Math.cos(a) * sp, 2.6 + dropRnd() * 3.4, Math.sin(a) * sp], i * 3); }
        }
      } else if (D.phase === 'water') {
        D.t += dt; const bob = paused ? 0 : Math.sin(S.t * 1.7) * 0.05 + Math.sin(S.t * 0.6) * 0.03, dunk = Math.max(0, 1 - D.t / 0.9); // goes under on impact, comes back up
        off.set(endDir.x * J.distance, W.y - P0.y + bob - dunk * dunk * 0.7, endDir.z * J.distance);
        // chill: only the head above the water, looking out over the lake, then slowly around
        let e = D.t % SWIM.reduce((a, [, d]) => a + d, 0), cel = 3; for (const [c, d] of SWIM) { if (e < d) { cel = c; break; } e -= d; }
        show(swim!, paused ? 3 : cel);
        diveDone = true;
      } else if (!moving && now >= S.cheerUntil) { // on land and not running: happy, hopping with both arms up
        const hop = paused ? 0 : Math.abs(Math.sin(S.t * 5.2)); show(CLIPS.rear, CHEER[hop > 0.35 ? 1 : 0]!); off.y = hop * 0.22; diveDone = true;
      }
      // drops fall back, rings spread and fade
      const age = D.splash < 0 ? 9 : S.t - D.splash, dm = drops.material as THREE.PointsMaterial;
      if (age < 1.3) { for (let i = 0; i < DROPS; i++) { dropVel[i * 3 + 1]! -= 9.8 * amb; dropPos[i * 3] = dropPos[i * 3]! + dropVel[i * 3]! * amb; dropPos[i * 3 + 1] = Math.max(W.y, dropPos[i * 3 + 1]! + dropVel[i * 3 + 1]! * amb); dropPos[i * 3 + 2] = dropPos[i * 3 + 2]! + dropVel[i * 3 + 2]! * amb; } dropGeo.attributes.position!.needsUpdate = true; dm.opacity = Math.min(1, (1.3 - age) * 2); } else dm.opacity = 0;
      rings.forEach((r, i) => { // two big rings at the splash, then a slow ripple round the swimmer
        const a = D.phase !== 'water' ? -1 : age < 2.2 ? age - i * 0.35 : ((S.t * 0.4 + i * 0.5) % 1) * 2.2, big = age < 2.2;
        if (a < 0) { ringMat[i]!.opacity = 0; return; }
        r.position.set(P0.x + endDir.x * J.distance, W.y + 0.04, P0.z + endDir.z * J.distance); r.scale.setScalar(1 + a * (big ? 3.2 : 1.1)); ringMat[i]!.opacity = Math.max(0, (big ? 0.9 : 0.45) * (1 - a / 2.2));
      });
    }
    if (diveDone) { /* the dive chose the frame */ } else
    if (moving && rolls) { // one painted roll: he gathers at the start, tumbles all the way (the four turning cels, a turn every 2.6 m), and comes up at the end
      const left = LEN - S.s; show(roll!, S.s < 0.5 ? 0 : S.s < 1.1 ? 1 : left < 0.45 ? 7 : left < 1.2 ? 6 : 2 + Math.floor(S.dist / 0.65) % 4);
    } else if (moving) { if (facing === 'rear') { if (staff) show(staff, stride); else if (run && !cfg.strong) show(run, ((Math.floor(S.dist / 0.42) % 8) + 8) % 8); else show(CLIPS.rear, WALK[stride]!); } else if (facing === 'front') show(CLIPS.front, stride); else show(CLIPS.profile, stride, flip); }
    else if (flex) { facing = 'front'; show(flex, paused ? 0 : frameAt(FLEX_MS, S.t)); } // the party: he turns to us and flexes
    else if (staff) { facing = 'rear'; show(staff, 2); if (now < S.cheerUntil && !paused) off.y = Math.abs(Math.sin(S.t * 7)) * 0.2; } // stands on both staffs (they are painted in his hands); a cheer is a hop
    else if (now < S.cheerUntil) show(CLIPS.rear, CHEER[Math.floor(now / 300) % 2]!);
    else if (cfg.rest === 'burpees') { show(CLIPS.burpee, paused ? 0 : frameAt(BURPEE_MS, S.t)); facing = 'rear'; } // the whole rep is one painted loop, the jump included: no offset is added
    else if (cfg.rest === 'curls') { show(CLIPS.curl, paused ? 0 : frameAt(CURL_MS, S.t)); facing = 'front'; } // the bar, the plates and the arms are painted in the cels
    else if (facing === 'front' && S.idle < 2.5) show(CLIPS.planted, 0); // just walked back towards us: stands planted, facing us
    else if (cfg.rest === 'pushups' && S.idle > pushWait && (S.idle - pushWait) % 11 < 9.4 && !paused) show(CLIPS.pushup, Math.floor((S.idle - pushWait) / 0.1125) % 8); // sets of 8 push-ups on the spot, then a breather
    else if (cfg.rest === 'stand' && cfg.glance !== false && S.idle > 5 && (S.idle - 5) % 10 < 2.8 && S.s < LEN - 0.5) show(CLIPS.lookUp, 0); // every so often, looks up the trail
    else if ((cfg.triumph && S.s >= LEN - 0.3) || cfg.party) { const hop = paused ? 0 : Math.abs(Math.sin(S.t * 5.2)); facing = 'rear'; show(CLIPS.rear, CHEER[hop > 0.35 ? 1 : 0]!); off.y = hop * 0.22; } // made it: hops with both arms up
    else { facing = 'rear'; show(CLIPS.rear, SPRITE.idle[Math.floor(S.t / 0.17) % 8]!); }
    for (const g of guests) { g.tex.offset.x = frameAt(g.ms, S.t + g.delay) / g.ms.length; g.m.rotation.y = Math.atan2(camera.position.x - g.m.position.x, camera.position.z - g.m.position.z); }
    off.y += hopOff; actorGroup.position.copy(P0).add(off);
    shadow.position.y = 0.03 - off.y; shadow.visible = !dives || D.phase === 'land'; // the shadow stays on the ground under a hop

    // --- camera: eased towards a pose derived from the athlete's world position
    const idleAmt = clamp((S.idle - 3) / 3, 0, 1);
    desiredCamera(idleAmt);
    if (!camReady) { camPos.copy(wantPos); camLook.copy(wantLook); camReady = true; skyY0 = wantPos.y; } // the sky's height is authored for the opening shot
    const k = 1 - Math.exp(-dt * 2.4); camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
    camPos.y = Math.max(camPos.y, ground(camPos.x, camPos.z) + 1.1);
    camera.position.copy(camPos); camera.lookAt(camLook);
    // lens shift: slides the picture up without tilting the camera, so a level view of the horizon can sit above the quest board
    lens += (lensWant - lens) * k;
    if (Math.abs(lens - lensSet) > 0.002 || (lensSet !== 0 && lensWant === 0 && Math.abs(lens) < 0.002)) { lensSet = Math.abs(lens) < 0.002 ? 0 : lens; camera.updateProjectionMatrix(); camera.projectionMatrix.elements[9] = -lensSet; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
    billboard.rotation.y = Math.atan2(camera.position.x - P0.x, camera.position.z - P0.z); // yaw-only billboard
    S.settled = !moving && camPos.distanceToSquared(wantPos) < 1e-4 && (!dives || (D.phase === 'water' && D.t > 3));

    // --- weather: one clock, one wind, each band at its own speed
    S.wind = cfg.wind * (0.75 + 0.35 * Math.sin(S.t * 0.21) + 0.2 * Math.sin(S.t * 0.53 + 1.7)) + S.flare * 0.8;
    uniforms.uTime.value = S.t; uniforms.uWind.value = S.wind;
    for (const b of bands) {
      b.tex.offset.x -= b.speed * S.wind * amb; // moves towards +X, like the grass leans
      if (b.fall) b.tex.offset.y += b.fall * amb; // petals come down
      if (b.near) { // depth policy: a near bank fades as the camera gets to it, so it never pops through the lens
        const d = Math.abs(camera.position.z - b.z); (b.mesh.material as THREE.MeshBasicMaterial).opacity = b.base * clamp((d - 1.5) / 4, 0, 1); b.mesh.position.x = camera.position.x * 0.6;
        b.mesh.position.y = b.y + Math.sin(S.t * 0.25) * 0.15;
      }
    }
    if (waterTex) { waterTex.offset.x += 0.006 * amb; waterTex.offset.y += 0.002 * amb; if (glitterTex) glitterTex.offset.y = Math.floor(S.t * 3) * 0.031; } // the glitter steps, it does not slide
    if (cfg.lava && lavaTex) { lavaTex.offset.x += cfg.lava.speed[0] * amb; lavaTex.offset.y += cfg.lava.speed[1] * amb; hemi.groundColor.copy(groundGlow).multiplyScalar(0.88 + 0.12 * Math.sin(S.t * 1.7) * Math.sin(S.t * 0.9)); } // the lava breathes
    if (sunDisc && cfg.sunDisc) sunDisc.position.set(camera.position.x + cfg.sunDisc.x, cfg.sunDisc.y + camera.position.y - skyY0, -290);
    sky.position.set(camera.position.x + skyAt.x + skyShift, skyAt.y + camera.position.y - skyY0, -300); // the sky is infinitely far: it follows the camera, the ridges do not
    if (cfg.banner) {
      const a = bannerGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) { const x = bannerRest[i * 3]!, y = bannerRest[i * 3 + 1]!, hang = (1 - y) / 2; a.setXYZ(i, x + Math.sin(S.t * 1.3 + y * 2) * 0.05 * hang * S.wind, y, Math.sin(S.t * 2.3 + y * 3.1 + x * 2) * 0.2 * hang * S.wind + hang * hang * 0.25 * S.wind); }
      a.needsUpdate = true;
    }

    // --- the lantern: lit only from persisted state; warms the cairn, the ground and the athlete near it
    S.litLevel += (S.lit - S.litLevel) * (1 - Math.exp(-dt * 2.5)); S.flare = Math.max(0, S.flare - dt * 0.7);
    const flicker = paused ? 1 : 0.9 + 0.1 * Math.sin(S.t * 9) * Math.sin(S.t * 5.3);
    const power = S.litLevel * flicker + S.flare * 0.8;
    lamp.intensity = mode === 'full' ? power * 16 : 0;
    starField.position.set(camera.position.x, camera.position.y - skyY0, 0);
    for (const f of fireworks) { // a rocket bursts, its sparks spread, slow and fall, then the next one
      f.t += amb;
      if (f.t > f.life + 0.4) {
        f.t = 0; const cx = P0.x + (fwRnd() - 0.5) * 60, cy = P0.y + 14 + fwRnd() * 14, cz = P0.z - 50 - fwRnd() * 20;
        for (let i = 0; i < FW; i++) { const a = fwRnd() * 6.28, b = Math.acos(2 * fwRnd() - 1), sp = 7 + fwRnd() * 4; f.pos.set([cx, cy, cz], i * 3); f.vel.set([Math.sin(b) * Math.cos(a) * sp, Math.cos(b) * sp, Math.sin(b) * Math.sin(a) * sp * 0.3], i * 3); }
      }
      const drag = Math.max(0, 1 - 1.3 * amb);
      for (let i = 0; i < FW * 3; i += 3) { f.vel[i] = f.vel[i]! * drag; f.vel[i + 1] = f.vel[i + 1]! * drag - 2.2 * amb; f.vel[i + 2] = f.vel[i + 2]! * drag; f.pos[i] = f.pos[i]! + f.vel[i]! * amb; f.pos[i + 1] = f.pos[i + 1]! + f.vel[i + 1]! * amb; f.pos[i + 2] = f.pos[i + 2]! + f.vel[i + 2]! * amb; }
      f.g.attributes.position!.needsUpdate = true; f.mat.opacity = Math.max(0, 1 - f.t / f.life);
    }
    if (castleHalo) castleHalo.opacity = paused ? 0.55 : 0.5 + 0.1 * Math.sin(S.t * 1.3); // the castle's glow breathes
    for (const m of flatLights) m.opacity = paused ? 0.2 : 0.18 + 0.06 * Math.sin(S.t * 1.1); // the light in the gate breathes
    if (statueMat) statueMat.color.setScalar(paused ? 1 : 0.9 + 0.1 * Math.sin(S.t * 7.1) * Math.sin(S.t * 4.3)); // the firelight plays on the stone
    flameTex.forEach((t, j) => { t.offset.x = frameAt(FLAME_MS, S.t + j * 0.17) / 6; });
    for (const f of flames) { // each fire flickers on its own
      const k = paused ? 1 : 0.86 + 0.14 * Math.sin(S.t * 9.3 + f.ph) * Math.sin(S.t * 5.7 + f.ph * 2) + 0.06 * Math.sin(S.t * 21 + f.ph);
      f.flame.rotation.y = Math.atan2(camera.position.x - f.flame.position.x, camera.position.z - f.flame.position.z);
      f.halo.quaternion.copy(camera.quaternion); f.halo.scale.setScalar(0.8 + 0.35 * k); (f.halo.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.3 * k;
      if (f.light) f.light.intensity = mode === 'full' ? 9 * k : 0;
    }
    lanternLitMat.opacity = clamp(power * 1.6, 0, 1); lanternOff.quaternion.copy(camera.quaternion); lanternLit.quaternion.copy(camera.quaternion);
    glowMat.opacity = clamp(power * 0.55, 0, 0.9); glow.quaternion.copy(camera.quaternion); glow.scale.setScalar(1 + S.flare * 1.6);
    const near = clamp(1 - actorGroup.position.distanceTo(lanternPos) / 7, 0, 1);
    actorMat.color.copy(base).lerp(warm, near * clamp(power, 0, 1));

    if (debug) {
      (contactRay.geometry as THREE.BufferGeometry).setFromPoints([tmp.copy(P0).setY(P0.y + 2.6).clone(), P0.clone()]);
      (camVec.geometry as THREE.BufferGeometry).setFromPoints([P0.clone().setY(P0.y + 1.2), camLook.clone()]);
      contactRing.position.copy(P0).setY(P0.y + 0.05);
    }
  }

  function frame(now: number) {
    raf = 0; if (!alive) return;
    const dtRaw = S.last ? (now - S.last) / 1000 : 0.016;
    if (mode === 'lite' && S.last && dtRaw < 1 / 31) { schedule(); return; } // Lite: 30 fps (never skips the first frame)
    S.last = now;
    const t0 = performance.now();
    update(Math.min(0.05, dtRaw));
    renderer.render(scene, camera);
    S.frameMs.push(performance.now() - t0); if (S.frameMs.length > 180) S.frameMs.shift();
    if (paused && S.settled && Math.abs(S.litLevel - S.lit) < 0.01 && S.flare === 0) { running = false; return; } // paused and at rest: stop drawing
    schedule();
  }
  function schedule() { if (!raf && alive && running) raf = requestAnimationFrame(frame); }
  function kick() { if (!alive || !visible || !onScreen) return; if (!running) { running = true; S.last = 0; } schedule(); }

  // ---------- lifecycle: stop off screen and in a hidden tab; hand over to the still on context loss ----------
  let visible = !document.hidden, onScreen = true;
  const onVis = () => { visible = !document.hidden; if (visible) kick(); else running = false; };
  document.addEventListener('visibilitychange', onVis);
  const io = new IntersectionObserver((e) => { onScreen = e[0]!.isIntersecting; if (onScreen) kick(); else running = false; }); io.observe(canvas);
  const onLost = (e: Event) => { e.preventDefault(); running = false; opts.onContextLost(); };
  canvas.addEventListener('webglcontextlost', onLost);

  function resize() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    const target = mode === 'full' ? 300 : 216, scale = Math.max(1, Math.round(r.height / target));
    S.w = Math.max(64, Math.round(r.width / scale)); S.h = Math.max(64, Math.round(r.height / scale)); S.portrait = r.height > r.width * 1.1;
    renderer.setSize(S.w, S.h, false);
    camera.aspect = r.width / r.height; camera.fov = S.portrait ? 54 : 42; camera.updateProjectionMatrix(); lensSet = 0; // the lens shift is re-applied on the next frame
    kick();
  }
  function applyMode() {
    tuftSets.forEach((t) => { t.count = mode === 'full' ? (t.userData.full as number) : Math.round((t.userData.full as number) * 0.4); });
    drawables.forEach((o) => { if (o.userData.liteOff) o.visible = mode === 'full' && o.userData.hidden !== true; });
    resize();
  }
  applyMode();

  return {
    setTarget(p) {
      pRaw = clamp(p, 0, 1);
      // a rolling world is one move: the first scroll sends the athlete all the way, in one roll, and it stays there
      if (spot) { kick(); return; }
      if (cfg.travel === 'roll') { if (p > 0.03) S.sT = LEN; }
      else if (dives && D.phase !== 'land') S.sT = LEN; // in the water for good: scrolling back does not bring it out
      else S.sT = clamp(cfg.camera?.summit ? p / 0.8 : p, 0, 1) * LEN; // a summit world: he is at the very top a little before the quest board is fully up
      kick();
    },
    setPaused(on) { paused = on; kick(); },
    setMode(m) { mode = m; applyMode(); },
    setDebug(on) {
      debug = on; dbg.visible = on;
      const terrain = drawables.get('terrain') as THREE.Mesh;
      if (on && !terrain.userData.wire) { const w = new THREE.Mesh(terrain.geometry, wireMat); w.renderOrder = 40; terrain.userData.wire = w; terrain.add(w); }
      if (terrain.userData.wire) (terrain.userData.wire as THREE.Mesh).visible = on;
      kick();
    },
    layers: () => [...drawables.entries()].map(([name, o]) => ({ name, visible: o.userData.hidden !== true })),
    setLayerVisible(name, on) { const o = drawables.get(name); if (!o) return; o.userData.hidden = !on; o.visible = on && !(o.userData.liteOff && mode === 'lite'); kick(); },
    setLit(level) { S.lit = clamp(level, 0, 1); kick(); },
    celebrate() { S.flare = 1; S.cheerUntil = performance.now() + 2200; S.idle = 0; kick(); },
    loaded() { return pendingImages() === 0; },
    stats() {
      const sorted = [...S.frameMs].sort((a, b) => a - b), p95 = sorted.length ? sorted[Math.floor(sorted.length * 0.95)]! : 0;
      const u = S.s / LEN, anchor = cfg.anchors.reduce((best, a) => (Math.abs(a.at - u) < Math.abs(best.at - u) ? a : best)).name;
      return { frameMsP95: Math.round(p95 * 10) / 10, drawCalls: renderer.info.render.calls, triangles: renderer.info.render.triangles, internal: `${S.w}×${S.h}`, s: Math.round(S.s * 100) / 100, length: Math.round(LEN * 100) / 100, grounded: S.grounded, anchor, running };
    },
    resize,
    destroy() {
      alive = false; running = false; cancelAnimationFrame(raf); io.disconnect();
      document.removeEventListener('visibilitychange', onVis); canvas.removeEventListener('webglcontextlost', onLost);
      disposables.forEach((d) => d.dispose()); renderer.dispose();
    },
  };
}
