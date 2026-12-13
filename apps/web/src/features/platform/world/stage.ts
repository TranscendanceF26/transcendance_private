// Owned by platform. The world stage: a real scene (Three.js), not effects on a picture. Terrain you can walk on, ruins as
// geometry in the depth buffer, weather on separate depth planes, one scene clock and one wind, an athlete placed at
// world-space foot coordinates, and a camera that follows the athlete (never the reverse). RENDER only: it reads no plan
// data and writes nothing. It is drawn small and scaled up with nearest sampling, which is what keeps the 16-bit look.
import * as THREE from 'three';
import { heightAt, type WorldConfig } from './preprep';
import { bandTexture, pixelImage, rng, shadowTexture } from './textures';

const ART = '/world-lab/preprep/', ATH = '/world-lab/athlete/';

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
  /** Persisted state: the cairn's lantern is lit. `celebrate` plays the one-off reaction (a real completion, not a reload). */
  setLit(on: boolean, celebrate?: boolean): void;
  stats(): StageStats;
  resize(): void;
  destroy(): void;
}

const SPRITE = { src: '/quest/athlete/athlete-sheet.png', frames: 36, fw: 32, fh: 48, foot: 44, walk: [0, 1, 2, 3, 4, 5, 6, 7], idle: [8, 9, 10, 11, 12, 13, 14, 15], cheer: [16, 17] };
const PX_PER_M = 24; // the athlete's pixel scale: 48 px frame = 2 m
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export function createStage(canvas: HTMLCanvasElement, cfg: WorldConfig, opts: { mode: StageMode; onContextLost: () => void }): Stage {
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

  // ---------- route: centreline, arc length, ground ----------
  const curve = new THREE.CatmullRomCurve3(cfg.route.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
  const N = 240, pts = curve.getSpacedPoints(N), LEN = curve.getLength();
  const distToRoute = (x: number, z: number) => {
    if (z > 30 || z < -24 || Math.abs(x) > 16) return 99;
    let m = 1e9;
    for (let i = 0; i <= N; i += 2) { const p = pts[i]!, dx = p.x - x, dz = p.z - z, d = dx * dx + dz * dz; if (d < m) m = d; }
    return Math.sqrt(m);
  };
  const ground = (x: number, z: number) => heightAt(x, z, distToRoute(x, z));
  /** Position on the centreline at distance s, clamped to the authored length: never extrapolated, never looped. */
  const at = (s: number, out: THREE.Vector3, tangent?: THREE.Vector3) => {
    const u = clamp(s / LEN, 0, 1); curve.getPointAt(u, out); out.y = ground(out.x, out.z);
    if (tangent) { curve.getTangentAt(u, tangent); tangent.y = 0; tangent.normalize(); }
    return out;
  };

  // ---------- light: one low warm sun behind the ridges, cool sky fill ----------
  scene.add(new THREE.HemisphereLight('#e6dcdc', '#6a6068', 2.3));
  const fill = new THREE.DirectionalLight('#b9c0e6', 0.9); fill.position.set(14, 22, 40); scene.add(fill); // soft sky bounce on the faces we look at
  const sun = new THREE.DirectionalLight('#ffbf78', 2.0); sun.position.set(-70, 16, -90); scene.add(sun);
  const lamp = new THREE.PointLight('#ffb060', 0, 11, 1.6); scene.add(lamp);

  // ---------- far: sky, ridges, clouds (each on its own depth) ----------
  const basic = (map: THREE.Texture, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => keep(new THREE.MeshBasicMaterial({ map: keep(map), fog: false, ...o }));
  const plane = (w: number, h: number) => keep(new THREE.PlaneGeometry(w, h));
  // The sky plate is stretched 3:1 as its registration asks (that is what makes the sun round), and shifted so the sun sits low on the left.
  const sky = new THREE.Mesh(plane(900, 300), basic(pixelImage(`${ART}sky-clean-256.png`, kick), { depthWrite: false })); sky.position.set(200, -3, -300); sky.renderOrder = -20; add('sky', sky);
  /** A ridge strip from the art pack (512×128, tiles in X). `show` keeps only the top of the strip: below the crest the far strips are a repaint. */
  const ridge = (name: string, file: string, z: number, top: number, tileW: number, tiles: number, show: number, order: number) => {
    const t = pixelImage(`${ART}${file}`, kick, 'x'); t.repeat.set(tiles, show); t.offset.y = 1 - show;
    const h = tileW / 4 * show, m = new THREE.Mesh(plane(tileW * tiles, h), basic(t, { transparent: true, alphaTest: 0.5 })); m.position.set(0, top - h / 2, z); m.renderOrder = order; return add(name, m);
  };
  ridge('ridge-snow', 'ridge-far-snow-512x128.png', -270, 66, 420, 2, 0.5, -18);
  ridge('ridge-mid', 'ridge-middle-pines-512x128.png', -205, 38, 330, 2, 0.6, -14);
  ridge('ridge-castle', 'ridge-near-castle-aqueduct-512x128.png', -150, 33, 250, 1, 1, -10);
  const bands: { mesh: THREE.Mesh; tex: THREE.Texture; speed: number; base: number; z: number; near?: boolean }[] = [];
  const band = (name: string, url: string, z: number, y: number, w: number, h: number, rep: number, opacity: number, speed: number, order: number, color = '#ffffff', near = false) => {
    const tex = bandTexture(url, kick); tex.repeat.x = rep;
    const mat = keep(new THREE.MeshBasicMaterial({ map: keep(tex), transparent: true, opacity, depthWrite: false, fog: false, color }));
    const mesh = new THREE.Mesh(plane(w, h), mat); mesh.position.set(0, y, z); mesh.renderOrder = order;
    bands.push({ mesh, tex, speed, base: opacity, z, near }); return add(name, mesh);
  };
  band('clouds-far', `${ART}cloud-band-512x112.png`, -240, 30, 700, 50, 2, 0.75, 0.004, -16, '#ffe2c4'); // behind the mid ridge, in front of the snow peaks
  band('clouds-mid', `${ART}cloud-band-512x112.png`, -178, 12, 520, 36, 2.5, 0.7, 0.008, -12, '#f3e6e0'); // behind the castle ridge, in front of the mid ridge
  band('valley-mist', `${ART}mist-band-512x112.png`, -46, -5.5, 260, 20, 3, 0.8, 0.016, -6, '#e6e9f7');
  band('valley-mist-2', `${ART}cloud-band-512x112.png`, -30, -7.2, 200, 12, 2.5, 0.65, 0.024, -5, '#d9deef');
  band('near-mist', `${ART}mist-band-512x112.png`, -4.6, 1.2, 46, 5.2, 1.6, 0.4, 0.05, 5, '#eef0fb', true); // crosses BETWEEN the mid pillar and the arch

  // ---------- terrain: one mesh, built from the same height function the feet use ----------
  {
    const X0 = -44, X1 = 44, Z0 = 28, Z1 = -76, nx = 88, nz = 104, pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = [], r = rng(5);
    const dirt = new THREE.Color('#ffffff'), dirt2 = new THREE.Color('#e6dccb'), grass = new THREE.Color('#b9d98a'), grass2 = new THREE.Color('#a3c476'), vale = new THREE.Color('#8fae9a'), c = new THREE.Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = X0 + (X1 - X0) * i / nx, z = Z0 + (Z1 - Z0) * j / nz, d = distToRoute(x, z);
      pos.push(x, heightAt(x, z, d), z); uv.push(x / (64 / PX_PER_M), z / (64 / PX_PER_M)); // the 64 px ground tile at the athlete's pixel scale
      const k = r();
      if (d < cfg.halfWidth * 0.8) c.copy(k < 0.5 ? dirt : dirt2); else if (d < cfg.halfWidth * 1.5) c.copy(k < 0.5 ? dirt2 : grass2); else c.copy(k < 0.55 ? grass : grass2);
      if (z < -22) c.lerp(vale, clamp((-22 - z) / 8, 0, 1));
      col.push(c.r, c.g, c.b);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, e = a + nx + 1, f = e + 1; idx.push(a, b, e, b, f, e); }
    const g = keep(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    add('terrain', new THREE.Mesh(g, keep(new THREE.MeshLambertMaterial({ vertexColors: true, map: keep(pixelImage(`${ART}ground-grain-64.png`, kick, 'xy')), flatShading: true }))));
  }

  // ---------- ruins: geometry, so they occlude and are occluded for real ----------
  const stone = keep(new THREE.MeshLambertMaterial({ map: keep(pixelImage(`${ART}stone-moss-32.png`, kick, 'xy')), flatShading: true }));
  const mossMat = keep(new THREE.MeshLambertMaterial({ color: '#4c6f3a', flatShading: true }));
  const box = (w: number, h: number, d: number, mat: THREE.Material, u = 1) => {
    const g = keep(new THREE.BoxGeometry(w, h, d)), a = g.getAttribute('uv') as THREE.BufferAttribute;
    // the 32 px stone tile at the athlete's pixel scale, whatever the block's size
    const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let v = 0; v < 4; v++) { const i = f * 4 + v; a.setXY(i, a.getX(i) * dims[f]![0]! / (32 / PX_PER_M * u), a.getY(i) * dims[f]![1]! / (32 / PX_PER_M * u)); }
    return new THREE.Mesh(g, mat);
  };
  const ruins = new THREE.Group(), R = rng(9);
  const pillar = (x: number, z: number, w: number, h: number, d: number, moss?: boolean, rot = 0) => {
    const g = new THREE.Group(); g.position.set(x, ground(x, z) - 0.3, z); g.rotation.y = rot;
    let y = 0; const courses = Math.max(1, Math.round(h / 0.9));
    for (let i = 0; i < courses; i++) { // stacked, slightly shifted blocks: a ruined silhouette, not a clean box
      const ch = (h + 0.3) / courses, s = 1 - i * 0.02, b = box(w * s + (R() - 0.5) * 0.12, ch, d * s + (R() - 0.5) * 0.12, stone);
      b.position.set((R() - 0.5) * 0.1, y + ch / 2, (R() - 0.5) * 0.1); b.rotation.y = (R() - 0.5) * 0.08; g.add(b); y += ch;
    }
    if (moss) { const m = new THREE.Mesh(keep(new THREE.BoxGeometry(w * 0.9, 0.22, d * 0.9)), mossMat); m.position.y = y + 0.08; g.add(m); const m2 = new THREE.Mesh(keep(new THREE.BoxGeometry(w * 0.45, 0.3, d * 0.5)), mossMat); m2.position.set(w * 0.2, y + 0.2, -d * 0.1); g.add(m2); }
    ruins.add(g); return g;
  };
  cfg.ruins.forEach((q) => pillar(q.x, q.z, q.w, q.h, q.d, q.moss, q.rot));
  { // the old arch the trail passes through: two legs and a lintel, with a back side the camera reveals
    const a = cfg.arch, g = new THREE.Group(); g.position.set(a.x, 0, a.z); g.rotation.y = a.rot;
    const leg = (sx: number) => { const p = pillar(0, 0, 0.9, a.h, 1.0, false); ruins.remove(p); p.position.set(sx * (a.gap / 2 + 0.45), ground(a.x + sx * (a.gap / 2 + 0.45), a.z) - 0.3, 0); g.add(p); };
    leg(-1); leg(1);
    const lintel = box(a.gap + 2.2, 0.75, 1.1, stone); lintel.position.set(0, ground(a.x, a.z) + a.h + 0.2, 0); lintel.rotation.z = 0.02; g.add(lintel);
    const cap = new THREE.Mesh(keep(new THREE.BoxGeometry(a.gap + 1.2, 0.2, 0.9)), mossMat); cap.position.set(-0.2, ground(a.x, a.z) + a.h + 0.66, 0); g.add(cap);
    ruins.add(g);
  }
  add('ruins', ruins);

  // ---------- props: rocks, valley trees, the cairn with its lantern ----------
  const props = new THREE.Group(), P = rng(17);
  const rockMat = keep(new THREE.MeshLambertMaterial({ color: '#6f6e78', flatShading: true })), rockGeo = keep(new THREE.IcosahedronGeometry(1, 0));
  for (let i = 0; i < 46; i++) {
    const x = (P() - 0.5) * 36, z = 14 - P() * 32, d = distToRoute(x, z); if (d < 1.7) continue;
    const m = new THREE.Mesh(rockGeo, rockMat), s = 0.25 + P() * 0.6; m.scale.set(s * (0.8 + P() * 0.6), s * 0.7, s); m.position.set(x, ground(x, z) + s * 0.2, z); m.rotation.set(P() * 3, P() * 3, P() * 3); props.add(m);
  }
  add('props', props);
  const cairn = new THREE.Group(), cz = cfg.cairn, cy = ground(cz.x, cz.z);
  [[0.62, 0.42], [0.48, 0.36], [0.36, 0.3], [0.24, 0.24]].reduce((y, [rad, h]) => { const m = new THREE.Mesh(rockGeo, rockMat); m.scale.set(rad!, h! * 0.75, rad!); m.position.set(cz.x + (P() - 0.5) * 0.08, y + h! * 0.5, cz.z); m.rotation.y = P() * 3; cairn.add(m); return y + h! * 0.78; }, cy - 0.05);
  // the lantern: the pack's lit / unlit pair on the same spot (cross-faded), and its halo
  const lanternPos = new THREE.Vector3(cz.x, cy + 1.34, cz.z), lanternGeo = plane(8 / PX_PER_M * 1.5, 12 / PX_PER_M * 1.5);
  const lanternOff = new THREE.Mesh(lanternGeo, keep(new THREE.MeshBasicMaterial({ map: keep(pixelImage(`${ART}lantern-unlit-8x12.png`, kick)), alphaTest: 0.5 })));
  const lanternLitMat = keep(new THREE.MeshBasicMaterial({ map: keep(pixelImage(`${ART}lantern-lit-8x12.png`, kick)), transparent: true, opacity: 0, fog: false }));
  const lanternLit = new THREE.Mesh(lanternGeo, lanternLitMat); lanternLit.renderOrder = 6;
  lanternOff.position.copy(lanternPos); lanternLit.position.copy(lanternPos); cairn.add(lanternOff, lanternLit);
  const glowMat = keep(new THREE.MeshBasicMaterial({ map: keep(pixelImage(`${ART}lantern-halo-32.png`, kick)), transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  const glow = new THREE.Mesh(plane(3, 3), glowMat); glow.position.copy(lanternPos); glow.renderOrder = 7; cairn.add(glow);
  lamp.position.set(cz.x - 0.2, cy + 1.5, cz.z + 0.5);
  add('cairn', cairn);

  // ---------- grass and reeds: instanced, bent by the same wind ----------
  const uniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
  const tufts = (name: string, tex: THREE.Texture, count: number, size: number, seed: number, nearRoute: boolean) => {
    const mat = keep(new THREE.MeshLambertMaterial({ map: keep(tex), alphaTest: 0.5, side: THREE.DoubleSide }));
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime; sh.uniforms.uWind = uniforms.uWind;
      sh.vertexShader = `uniform float uTime;\nuniform float uWind;\n${sh.vertexShader}`.replace('#include <begin_vertex>',
        `#include <begin_vertex>\n float szPh = instanceMatrix[3][0] * 0.7 + instanceMatrix[3][2] * 0.9;\n transformed.x += (sin(uTime * 1.7 + szPh) * 0.6 + sin(uTime * 0.6 + szPh * 0.3) * 0.4) * uWind * uv.y * 0.22;`);
    };
    const g = keep(new THREE.PlaneGeometry(size, size)); g.translate(0, size / 2 - size * 2 / 16, 0); // the pack's tufts stand on row 14 of 16
    const im = new THREE.InstancedMesh(g, mat, count), r = rng(seed), m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    let n = 0;
    for (let tries = 0; n < count && tries < count * 20; tries++) {
      const x = (r() - 0.5) * 30, z = 16 - r() * 35, d = distToRoute(x, z);
      if (d < cfg.halfWidth + (nearRoute ? 0.7 : 0.2) || (nearRoute && d > 3.6)) continue;
      const k = 0.7 + r() * 0.7; p.set(x, ground(x, z) - 0.03, z); q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, (r() - 0.5) * 0.6); s.set(k, k, k);
      im.setMatrixAt(n++, m.compose(p, q, s));
    }
    im.count = n; im.userData.full = n; return add(name, im) as THREE.InstancedMesh;
  };
  const tuftSets = [1, 2, 3, 4].flatMap((n) => [
    tufts(`grass-${n}`, pixelImage(`${ART}grass-0${n}-16.png`, kick), 230, 0.66, 30 + n, false),
    tufts(`reeds-${n}`, pixelImage(`${ART}reed-0${n}-16.png`, kick), 18, 0.8, 46 + n, true),
  ]);

  // ---------- the banner: cloth pinned at the top, moved by the scene wind ----------
  const bannerGeo = keep(new THREE.PlaneGeometry(0.95, 2.0, 4, 8)), bannerRest = (bannerGeo.getAttribute('position') as THREE.BufferAttribute).array.slice();
  const banner = new THREE.Group(); banner.position.set(cfg.banner.x, ground(cfg.banner.x, cfg.banner.z) + cfg.banner.y, cfg.banner.z);
  const cloth = new THREE.Mesh(bannerGeo, keep(new THREE.MeshLambertMaterial({ map: keep(pixelImage(`${ART}banner-blue-swallowtail-16x32.png`, kick)), alphaTest: 0.5, side: THREE.DoubleSide }))); cloth.position.y = -1.0; banner.add(cloth);
  const pole = new THREE.Mesh(keep(new THREE.BoxGeometry(1.5, 0.08, 0.08)), keep(new THREE.MeshLambertMaterial({ color: '#4a3a2c' }))); pole.position.x = -0.2; banner.add(pole);
  add('banner', banner);

  // ---------- the athlete: a pixel billboard standing on the ground, with a contact shadow ----------
  // Clips. The rear sheet (the repo's) has its feet on the frame's last row (pivot y = 48); the pack's new views use pivot y = 44.
  const clip = (url: string, frames: number, foot: number) => { const tex = keep(pixelImage(url, kick)); tex.repeat.x = 1 / frames; return { tex, frames, lift: (foot - 44) / PX_PER_M }; };
  const CLIPS = { rear: clip(SPRITE.src, SPRITE.frames, 48), front: clip(`${ATH}athlete-walk-front.png`, 8, 44), profile: clip(`${ATH}athlete-walk-profile-right.png`, 8, 44),
    lookUp: clip(`${ATH}athlete-idle-look-up.png`, 1, 44), planted: clip(`${ATH}athlete-settle-planted.png`, 1, 44) };
  const actorMat = keep(new THREE.MeshBasicMaterial({ map: CLIPS.rear.tex, alphaTest: 0.5, fog: true }));
  const actorGeo = keep(new THREE.PlaneGeometry(SPRITE.fw / PX_PER_M, SPRITE.fh / PX_PER_M)); actorGeo.translate(0, SPRITE.fh / PX_PER_M / 2 - 4 / PX_PER_M, 0); // pivot y = 44 sits on y = 0
  /** Shows one frame of a clip; `flip` mirrors it around the pivot (the profile faces right). */
  const show = (c: (typeof CLIPS)[keyof typeof CLIPS], f: number, flip = false) => {
    if (actorMat.map !== c.tex) actorMat.map = c.tex;
    c.tex.repeat.x = (flip ? -1 : 1) / c.frames; c.tex.offset.x = (flip ? f + 1 : f) / c.frames; actor.position.y = c.lift;
  };
  const actor = new THREE.Mesh(actorGeo, actorMat);
  const shadow = new THREE.Mesh(plane(0.95, 0.42), keep(new THREE.MeshBasicMaterial({ map: keep(shadowTexture()), transparent: true, depthWrite: false, opacity: 0.8 }))); shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 1;
  const actorGroup = new THREE.Group(); actorGroup.add(actor, shadow); add('athlete', actorGroup);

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

  // ---------- state ----------
  const S = { t: 0, s: 0, sT: 0, v: 0, dist: 0, idle: 0, lit: false, litLevel: 0, flare: 0, cheerUntil: 0, wind: 1, last: 0, frameMs: [] as number[], w: 0, h: 0, portrait: false, grounded: true, settled: false };
  const P0 = new THREE.Vector3(), T0 = new THREE.Vector3(0, 0, -1), heading = new THREE.Vector3(0, 0, -1), camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3(), tmp = new THREE.Vector3();
  const warm = new THREE.Color('#ffd6a0'), cool = new THREE.Color('#fff1e4'), moveDir = new THREE.Vector3(0, 0, -1);
  let facing: 'rear' | 'front' | 'profile' = 'rear', flip = false;
  let camReady = false;

  const camRail = new THREE.Vector3(), camTan = new THREE.Vector3(), start = new THREE.Vector3(), startTan = new THREE.Vector3();
  at(0, start, startTan);
  // where the arch sits on the route, so the camera can duck and look through it
  let archS = 0; { let m = 1e9; for (let i = 0; i <= N; i++) { const q = pts[i]!, d = (q.x - cfg.arch.x) ** 2 + (q.z - cfg.arch.z) ** 2; if (d < m) { m = d; archS = LEN * i / N; } } }
  const sstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  /** The camera rides the trail behind the athlete (so it goes through the arch too and never ends up inside a ruin). */
  function desiredCamera(idleAmt: number) {
    const arrive = sstep(0.86, 1, S.s / LEN);
    const back = S.portrait ? 11.5 - arrive * 3 : 9.6, up = S.portrait ? 4.6 : 3.7, side = S.portrait ? 0.25 : 0.55;
    const sc = S.s - back;
    if (sc >= 0) at(sc, camRail, camTan); else { camRail.copy(start).addScaledVector(startTan, sc); camTan.copy(startTan); } // before the trailhead: straight back
    const rx = -camTan.z, rz = camTan.x; // right of the trail
    const drift = Math.sin(S.t * 0.16) * 0.45 * idleAmt, lift = Math.sin(S.t * 0.11 + 1) * 0.16 * idleAmt;
    wantPos.set(camRail.x + rx * (side + drift), 0, camRail.z + rz * (side + drift));
    const duck = 1 - sstep(2.5, 6.5, Math.abs(sc - archS));
    wantPos.y = Math.max(P0.y + up + lift - duck * (up - 1.9), ground(wantPos.x, wantPos.z) + 1.5);
    // on arrival the quest board covers the lower screen: aim lower, so the athlete and the cairn sit above it
    wantLook.set(P0.x + heading.x * 5, P0.y + 1.5 - arrive * (S.portrait ? 3.8 : 2.4), P0.z + heading.z * 5);
    if (S.portrait) wantLook.x += (cfg.cairn.x - P0.x) * 0.45 * arrive; // the narrow frame turns a little towards the cairn
  }

  function update(dt: number) {
    const amb = paused ? 0 : dt; // pause freezes the world's own motion; the athlete still answers the user
    S.t += amb;
    // --- athlete: walks to the target at its own speed (never bound to scroll pixels), settles on the route
    const gap = S.sT - S.s, far = Math.abs(gap) > 7, vmax = far ? 8.5 : 3.3;
    const want = Math.abs(gap) < 0.015 ? 0 : Math.sign(gap) * Math.min(vmax, Math.abs(gap) * 2.4 + 0.5);
    S.v += clamp(want - S.v, -14 * dt, 14 * dt);
    let step = S.v * dt; if (Math.abs(step) > Math.abs(gap)) { step = gap; S.v = 0; }
    const next = clamp(S.s + step, 0, LEN); // no valid next point past either end: hold the last valid one
    const moved = next - S.s; S.s = next; S.dist += moved;
    const moving = Math.abs(moved) > 1e-4;
    S.idle = moving ? 0 : S.idle + dt;
    at(S.s, P0, T0);
    heading.lerp(T0, 1 - Math.exp(-dt * 3)).normalize();
    S.grounded = Math.abs(P0.y - ground(P0.x, P0.z)) < 1e-6 && distToRoute(P0.x, P0.z) <= cfg.halfWidth;
    const now = performance.now();
    // which side of the athlete the camera sees: walking away = back, towards us = front, across = profile
    if (moving) {
      moveDir.copy(T0).multiplyScalar(Math.sign(moved));
      const vx = P0.x - camPos.x, vz = P0.z - camPos.z, vl = Math.hypot(vx, vz) || 1, along = (moveDir.x * vx + moveDir.z * vz) / vl, across = (moveDir.x * -vz + moveDir.z * vx) / vl;
      const want = along > 0.55 ? 'rear' : along < -0.55 ? 'front' : 'profile';
      if (want !== 'profile' || Math.abs(along) < 0.4) facing = want; // a little hysteresis, so it does not flicker on a bend
      if (facing === 'profile') flip = across < 0;
    }
    const stride = ((Math.floor(S.dist / 0.36) % 8) + 8) % 8; // a frame per 36 cm: feet step, they don't slide
    if (moving) { if (facing === 'rear') show(CLIPS.rear, SPRITE.walk[stride]!); else if (facing === 'front') show(CLIPS.front, stride); else show(CLIPS.profile, stride, flip); }
    else if (now < S.cheerUntil) show(CLIPS.rear, SPRITE.cheer[Math.floor(now / 300) % 2]!);
    else if (facing === 'front' && S.idle < 6) show(CLIPS.planted, 0); // just walked back towards us: stands planted, facing us
    else if (S.idle > 5 && (S.idle - 5) % 10 < 2.8 && S.s < LEN - 0.5) show(CLIPS.lookUp, 0); // every so often, looks up the trail
    else { facing = 'rear'; show(CLIPS.rear, SPRITE.idle[Math.floor(S.t / 0.17) % 8]!); }
    actorGroup.position.copy(P0);
    shadow.position.y = 0.03;

    // --- camera: eased towards a pose derived from the athlete's world position
    const idleAmt = clamp((S.idle - 3) / 3, 0, 1);
    desiredCamera(idleAmt);
    if (!camReady) { camPos.copy(wantPos); camLook.copy(wantLook); camReady = true; }
    const k = 1 - Math.exp(-dt * 2.4); camPos.lerp(wantPos, k); camLook.lerp(wantLook, k);
    camPos.y = Math.max(camPos.y, ground(camPos.x, camPos.z) + 1.1);
    camera.position.copy(camPos); camera.lookAt(camLook);
    actor.rotation.y = Math.atan2(camera.position.x - P0.x, camera.position.z - P0.z); // yaw-only billboard
    S.settled = !moving && camPos.distanceToSquared(wantPos) < 1e-4;

    // --- weather: one clock, one wind, each band at its own speed
    S.wind = cfg.wind.base * (0.75 + 0.35 * Math.sin(S.t * 0.21) + 0.2 * Math.sin(S.t * 0.53 + 1.7)) + S.flare * 0.8;
    uniforms.uTime.value = S.t; uniforms.uWind.value = S.wind;
    for (const b of bands) {
      b.tex.offset.x -= b.speed * S.wind * amb; // moves towards +X, like the grass leans
      if (b.near) { // depth policy: the near bank fades as the camera gets to it, so it never pops through the lens
        const d = Math.abs(camera.position.z - b.z); (b.mesh.material as THREE.MeshBasicMaterial).opacity = b.base * clamp((d - 1.5) / 4, 0, 1); b.mesh.position.x = camera.position.x * 0.6;
        b.mesh.position.y = 1.2 + Math.sin(S.t * 0.25) * 0.15;
      }
    }
    sky.position.x = camera.position.x + 200; // the sky is infinitely far: it follows translation, the ridges do not
    const a = bannerGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) { const x = bannerRest[i * 3]!, y = bannerRest[i * 3 + 1]!, hang = (1 - y) / 2; a.setXYZ(i, x + Math.sin(S.t * 1.3 + y * 2) * 0.05 * hang * S.wind, y, Math.sin(S.t * 2.3 + y * 3.1 + x * 2) * 0.2 * hang * S.wind + hang * hang * 0.25 * S.wind); }
    a.needsUpdate = true;

    // --- the lantern: lit only from persisted state; warms the cairn, the ground and the athlete near it
    S.litLevel += ((S.lit ? 1 : 0) - S.litLevel) * (1 - Math.exp(-dt * 2.5)); S.flare = Math.max(0, S.flare - dt * 0.7);
    const flicker = paused ? 1 : 0.9 + 0.1 * Math.sin(S.t * 9) * Math.sin(S.t * 5.3);
    const power = S.litLevel * flicker + S.flare * 0.8;
    lamp.intensity = mode === 'full' ? power * 16 : 0;
    lanternLitMat.opacity = clamp(power, 0, 1); lanternOff.quaternion.copy(camera.quaternion); lanternLit.quaternion.copy(camera.quaternion);
    glowMat.opacity = clamp(power * 0.55, 0, 0.9); glow.quaternion.copy(camera.quaternion); glow.scale.setScalar(1 + S.flare * 1.6);
    const near = clamp(1 - actorGroup.position.distanceTo(lanternPos) / 7, 0, 1);
    actorMat.color.copy(cool).lerp(warm, near * clamp(power, 0, 1));

    if (debug) {
      (contactRay.geometry as THREE.BufferGeometry).setFromPoints([tmp.copy(P0).setY(P0.y + 2.6).clone(), P0.clone()]);
      (camVec.geometry as THREE.BufferGeometry).setFromPoints([P0.clone().setY(P0.y + 1.2), camLook.clone()]);
      contactRing.position.copy(P0).setY(P0.y + 0.05);
    }
  }

  function frame(now: number) {
    raf = 0; if (!alive) return;
    const dtRaw = S.last ? (now - S.last) / 1000 : 0.016;
    if (mode === 'lite' && dtRaw < 1 / 31) { schedule(); return; } // Lite: 30 fps
    S.last = now;
    const t0 = performance.now();
    update(Math.min(0.05, dtRaw));
    renderer.render(scene, camera);
    S.frameMs.push(performance.now() - t0); if (S.frameMs.length > 180) S.frameMs.shift();
    if (paused && S.settled && S.litLevel > 0.99 === S.lit && S.flare === 0) { running = false; return; } // paused and at rest: stop drawing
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
    camera.aspect = r.width / r.height; camera.fov = S.portrait ? 54 : 42; camera.updateProjectionMatrix();
    kick();
  }
  function applyMode() {
    tuftSets.forEach((t) => { t.count = mode === 'full' ? (t.userData.full as number) : Math.round((t.userData.full as number) * 0.4); });
    drawables.get('clouds-mid')!.userData.lite = mode === 'lite'; drawables.get('valley-mist-2')!.userData.lite = mode === 'lite';
    drawables.forEach((o) => { if (o.userData.lite !== undefined) o.visible = !o.userData.lite && o.userData.hidden !== true; });
    resize();
  }
  applyMode();

  return {
    setTarget(p) { S.sT = clamp(p, 0, 1) * LEN; kick(); },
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
    setLayerVisible(name, on) { const o = drawables.get(name); if (!o) return; o.userData.hidden = !on; o.visible = on && o.userData.lite !== true; kick(); },
    setLit(on, celebrate) { S.lit = on; if (on && celebrate) { S.flare = 1; S.cheerUntil = performance.now() + 2200; } kick(); },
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
