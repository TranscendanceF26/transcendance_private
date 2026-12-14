// Owned by plan. The scene engine of Quest Mode's My data: the camera that follows the athlete along the world's path as
// the page scrolls, the sprite, the particles (embers, mist, petals, sand, sparks, glints), the lava flow of The Grind.
// RENDER only, ported from the prototype's src/anim.js: it reads nothing from the plan and writes nothing. <WorldHero>
// creates it in an effect and destroys it on unmount. One instance per page; the loop stops off screen and in a hidden tab.
import { WORLDS, type Point, type World, type WorldId } from './worlds';

export interface Sprite { src: string; fw: number; fh: number; foot: number; anim: Record<string, number[]> }
export interface SceneEls {
  /** .quest-world: gets g-static with reduced motion. */ root: HTMLElement;
  /** .g-scene (sticky), its canvas, the .g-world layers (background + fog), .g-bg, .g-haze, .g-glow, the two .g-fog-world. */
  scene: HTMLElement; canvas: HTMLCanvasElement; worldEls: HTMLElement[]; bg: HTMLElement; haze: HTMLElement; glow: HTMLElement; fogs: HTMLElement[];
  /** .quest-hero (fades out on the climb), .g-climb (the spacer), the quests board (gets g-in), .g-arrive, .g-trail, .g-light. */
  hero: HTMLElement; climb: HTMLElement; dash: HTMLElement; arrive: HTMLElement; trail: HTMLElement; light: HTMLElement;
}
export interface SceneOptions {
  world: WorldId; reduce: boolean; sprite: Sprite; lavaMask: string;
  art: (id: WorldId) => string;
  /** The sticky header's height (the scene sits under it). Default 64. */
  headerPx?: number;
  /** walk_strong / cheer_strong (from the second lean bulk on). */
  strong?: boolean;
  /** Called when the eased scroll progress (0 → 1) changes: what a live world follows. */
  onProgress?: (p: number) => void;
}
export interface Scene {
  setWorld(id: WorldId): void; setStrong(on: boolean): void;
  /** The athlete cheers for `ms` and embers burst at its feet (day complete, phase change). */
  cheer(ms?: number): void;
  /** The warm light over the scene (.g-light). */
  light(on: boolean): void;
  layout(): void; destroy(): void;
  /** Muted: a live world draws the scene instead. The 2D layers stop drawing; the scroll choreography (hero, trail, arrival) goes on. */
  mute(on: boolean): void;
  /** Scroll progress 0 → 1 (1 = arrived at the foot of the stairs). */
  progress(): number;
}

interface Particle { k: 'ember' | 'petal' | 'sand' | 'spark' | 'glint'; x: number; y: number; vx: number; vy: number; life: number; ttl: number; sz: number; ph: number }
interface Mist { x: number; y: number; r: number; vx: number; a: number; ph: number; white?: boolean }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const arc = (pts: Point[]) => { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1])); return L; };
function along(pts: Point[], L: number[], d: number): Point {
  d = clamp(d, 0, L[L.length - 1]!);
  let i = 1;
  while (i < pts.length - 1 && L[i]! < d) i++;
  const t = (d - L[i - 1]!) / ((L[i]! - L[i - 1]!) || 1);
  return [lerp(pts[i - 1]![0], pts[i]![0], t), lerp(pts[i - 1]![1], pts[i]![1], t), lerp(pts[i - 1]![2], pts[i]![2], t)];
}
const mobile = () => innerWidth <= 740;

export function createScene(els: SceneEls, opts: SceneOptions): Scene {
  const reduce = opts.reduce, header = opts.headerPx ?? 64, SP = opts.sprite;
  let WD: World = WORLDS[opts.world], PATH = WD.path, PL = arc(PATH), PLEN = PL[PL.length - 1]!, LAVA = WD.ambient.embers ?? [];
  let strong = !!opts.strong, alive = true, muted = false;
  const sheet = new Image(); sheet.src = SP.src;
  const mask = new Image(); mask.src = opts.lavaMask;
  const ctx = els.canvas.getContext('2d')!;
  const S = { W: 0, H: 0, dpr: 1, cam: { s: 1, ox: 0, oy: 0 }, pT: 0, p: 0, past: false, pShown: -1, climbPx: 800, top: 0, run: false, raf: 0, last: 0, dist: 0, idleT: 0, mood: 'walk' as 'walk' | 'cheer', moodUntil: 0,
    embers: [] as Particle[], mist: [] as Mist[], visible: !document.hidden, onScreen: true };
  const LV: { off: HTMLCanvasElement | null; noise: HTMLCanvasElement | null } = { off: null, noise: null };

  function useWorld(id: WorldId) {
    WD = WORLDS[id]; PATH = WD.path; PL = arc(PATH); PLEN = PL[PL.length - 1]!; LAVA = WD.ambient.embers ?? [];
    els.worldEls.forEach((e) => { e.style.width = `${WD.w}px`; e.style.height = `${WD.h}px`; });
    els.bg.style.backgroundImage = `url(${opts.art(id)})`;
    els.haze.style.background = `linear-gradient(90deg,${WD.haze} 0%,transparent 55%),linear-gradient(180deg,transparent 45%,${WD.haze} 100%)`;
    els.glow.innerHTML = (WD.ambient.glow ?? []).map((z) => `<i style="left:${z[0] - z[2]}px;top:${z[1] - z[2] * 0.6}px;width:${z[2] * 2}px;height:${z[2] * 1.2}px;background:radial-gradient(closest-side,${z[3]},transparent);opacity:.55"></i>`).join('');
    const m = WD.ambient.mist ?? WD.ambient.clouds;
    els.fogs.forEach((f, i) => { f.style.display = m ? '' : 'none'; if (m) { f.style.top = `${m.y0 - (i ? -40 : 0)}px`; f.style.height = `${m.y1 - m.y0 + 60}px`; f.style.opacity = String(m.a * (i ? 0.7 : 1)); } });
    S.embers = []; S.mist = []; S.pShown = -1;
    layout();
  }
  function layout() {
    const r = els.scene.getBoundingClientRect(); S.W = Math.round(r.width); S.H = Math.round(r.height);
    if (!S.W || !S.H) return;
    S.dpr = Math.min(2, devicePixelRatio || 1);
    els.canvas.width = Math.round(S.W * S.dpr); els.canvas.height = Math.round(S.H * S.dpr); els.canvas.style.width = `${S.W}px`; els.canvas.style.height = `${S.H}px`;
    S.climbPx = reduce ? 1 : Math.round(S.H * (mobile() ? 0.55 : 0.65)); // short: the quests are what the user came for
    const overlap = Math.round(S.H * (mobile() ? 0.22 : 0.3));
    els.climb.style.setProperty('--g-climb', `${S.climbPx - overlap}px`);
    S.top = els.root.getBoundingClientRect().top + scrollY; S.pShown = -1;
    onScroll(true);
  }
  function onScroll(force?: boolean) {
    const s = scrollY - (S.top - header); S.pT = reduce ? 1 : clamp(s / S.climbPx, 0, 1);
    S.past = s > S.climbPx + S.H * 0.4; // well below the arrival: the board covers the banner's spot
    if (force || reduce) { S.p = S.pT; draw(0); }
    wake();
  }
  function camera(p: number) {
    const zoom = mobile() ? 1.0 : 1.12, s = Math.max(S.W / WD.w, S.H / WD.h) * zoom, a = along(PATH, PL, p * PLEN);
    const fx = S.W * (mobile() ? 0.5 : 0.46) - a[0] * s, fy = S.H * (mobile() ? 0.6 : 0.58) - (a[1] - 30) * s;
    return { s, ox: clamp(fx, S.W - WD.w * s, 0), oy: clamp(fy, S.H - WD.h * s, 0) };
  }
  function applyCamera(c: { s: number; ox: number; oy: number }) {
    const t = `translate3d(${c.ox.toFixed(1)}px,${c.oy.toFixed(1)}px,0) scale(${c.s.toFixed(4)})`;
    els.worldEls.forEach((e) => { e.style.transform = t; });
  }
  function drawSprite(anim: string, fi: number, x: number, y: number, scale: number) {
    const n = SP.anim[anim] ?? SP.anim.walk!, f = n[((fi % n.length) + n.length) % n.length]!, w = SP.fw * scale, h = SP.fh * scale;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sheet, f * SP.fw, 0, SP.fw, SP.fh, Math.round(x - w / 2), Math.round(y - SP.foot * scale), Math.round(w), Math.round(h));
  }
  function athlete(dt: number, now: number) {
    const a = along(PATH, PL, S.p * PLEN), c = S.cam, x = c.ox + a[0] * c.s, y = c.oy + a[1] * c.s, base = 2.35 * c.s * a[2] * (WD.w / 1024);
    const movedPx = Math.abs(S.p - S.pShown) * PLEN;
    let moving: boolean;
    if (movedPx > 0.05) { S.dist += (S.p - (S.pShown < 0 ? S.p : S.pShown)) * PLEN; S.idleT = 0; moving = true; }
    else { S.idleT += dt; moving = S.idleT <= 260; }
    let anim = strong ? 'walk_strong' : 'walk', fi = Math.floor(S.dist / 9);
    if (!moving) {
      if (S.mood === 'cheer' && now < S.moodUntil) { anim = strong ? 'cheer_strong' : 'cheer'; fi = Math.floor(now / 320); }
      else { anim = 'idle'; fi = Math.floor(now / 150); }
    }
    drawSprite(anim, fi, x, y, base / (SP.fh / 48));
  }
  function spawn(n: number, at?: [number, number, number, number]) {
    for (let i = 0; i < n; i++) {
      const z = at ?? LAVA[Math.floor(Math.random() * LAVA.length)]; if (!z) return;
      const e: Particle = { k: 'ember', x: z[0] + (Math.random() - 0.5) * 2 * z[2], y: z[1] + (Math.random() - 0.5) * 2 * z[3], vx: -6 - Math.random() * 10, vy: -14 - Math.random() * 22, life: 0, ttl: 2.2 + Math.random() * 2.6, sz: 1.5 + Math.random() * 2.1, ph: Math.random() * 6.28 };
      if (at) { e.vx = (Math.random() - 0.5) * 60; e.vy = -40 - Math.random() * 70; e.ttl = 1.2 + Math.random() * 1.2; e.sz = 1.6 + Math.random() * 2.2; }
      S.embers.push(e);
    }
  }
  function spawnKind() {
    const A = WD.ambient, r = Math.random(), rnd = (lo: number, hi: number) => lo + Math.random() * (hi - lo);
    if (A.mist && r < 0.5 && S.mist.length < (mobile() ? 6 : 12)) S.mist.push({ x: -200 + Math.random() * (WD.w + 400), y: rnd(A.mist.y0, A.mist.y1), r: 90 + Math.random() * 160, vx: 4 + Math.random() * 9, a: A.mist.a * (0.25 + Math.random() * 0.35), ph: Math.random() * 6.28 });
    if (A.clouds && r < 0.5 && S.mist.length < (mobile() ? 5 : 10)) S.mist.push({ x: -200 + Math.random() * (WD.w + 400), y: rnd(A.clouds.y0, A.clouds.y1), r: 60 + Math.random() * 120, vx: 3 + Math.random() * 6, a: A.clouds.a * (0.3 + Math.random() * 0.4), ph: Math.random() * 6.28, white: true });
    if (A.petals && S.embers.length < 40 && Math.random() < 0.35) S.embers.push({ k: 'petal', x: rnd(A.petals.x0, A.petals.x1), y: rnd(A.petals.y0, A.petals.y1), vx: 10 + Math.random() * 14, vy: 14 + Math.random() * 12, life: 0, ttl: 6 + Math.random() * 4, sz: 1.6 + Math.random() * 1.4, ph: Math.random() * 6.28 });
    if (A.sand && S.embers.length < 50 && Math.random() < 0.5) S.embers.push({ k: 'sand', x: -20 + Math.random() * (WD.w + 40), y: rnd(A.sand.y0, A.sand.y1), vx: 40 + Math.random() * 50, vy: -3 + Math.random() * 6, life: 0, ttl: 3 + Math.random() * 3, sz: 1 + Math.random() * 1.2, ph: Math.random() * 6.28 });
    if (A.spark && S.embers.length < 40 && Math.random() < 0.3) S.embers.push({ k: 'spark', x: rnd(A.spark.x0, A.spark.x1), y: rnd(A.spark.y0, A.spark.y1), vx: 0, vy: -2, life: 0, ttl: 1.5 + Math.random() * 1.5, sz: 1.5 + Math.random() * 1.5, ph: Math.random() * 6.28 });
    if (A.glint && S.embers.length < 50 && Math.random() < 0.4) S.embers.push({ k: 'glint', x: rnd(A.glint.x0, A.glint.x1), y: rnd(A.glint.y0, A.glint.y1), vx: 0, vy: 0, life: 0, ttl: 0.8 + Math.random(), sz: 1, ph: 0 });
  }
  function particles(dt: number, now: number) {
    const A = WD.ambient, want = mobile() ? 40 : 90;
    if (A.embers && S.embers.filter((e) => e.k === 'ember').length < want && Math.random() < 0.5) spawn(1);
    spawnKind();
    const wind = Math.sin(now / 5200) * 9 - 4, c = S.cam;
    for (let i = S.mist.length - 1; i >= 0; i--) {
      const m = S.mist[i]!; m.x += (m.vx + wind * 0.4) * dt / 1000;
      if (m.x - m.r > WD.w + 200) { S.mist.splice(i, 1); continue; }
      const px = c.ox + m.x * c.s, py = c.oy + (m.y + Math.sin(now / 2600 + m.ph) * 8) * c.s, r = m.r * c.s;
      if (px + r < 0 || px - r > S.W || py + r < 0 || py - r > S.H) continue;
      const g = ctx.createRadialGradient(px, py, 0, px, py, r), col = m.white ? '255,250,245' : '200,196,205';
      g.addColorStop(0, `rgba(${col},${m.a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(px - r, py - r, r * 2, r * 2);
    }
    for (let i = S.embers.length - 1; i >= 0; i--) {
      const e = S.embers[i]!; e.life += dt / 1000;
      if (e.life > e.ttl) { S.embers.splice(i, 1); continue; }
      const t = e.life / e.ttl;
      if (e.k === 'petal') { e.x += (e.vx + wind * 0.5 + Math.sin(now / 600 + e.ph) * 14) * dt / 1000; e.y += e.vy * dt / 1000; }
      else if (e.k === 'sand') { e.x += (e.vx + wind) * dt / 1000; e.y += (e.vy + Math.sin(now / 300 + e.ph) * 8) * dt / 1000; }
      else if (e.k === 'glint' || e.k === 'spark') e.y += e.vy * dt / 1000;
      else { e.x += (e.vx + wind + Math.sin(now / 700 + e.ph) * 6) * dt / 1000; e.y += e.vy * dt / 1000; }
      const al = t < 0.15 ? t / 0.15 : 1 - ss(0.45, 1, t), px = c.ox + e.x * c.s, py = c.oy + e.y * c.s, sz = Math.max(1, Math.round(e.sz * c.s * 0.9));
      if (px < -10 || px > S.W + 10 || py < -10 || py > S.H + 10) continue;
      ctx.globalAlpha = al * 0.9;
      ctx.fillStyle = e.k === 'petal' ? (t < 0.5 ? '#ffc4d6' : '#ff9fbd') : e.k === 'sand' ? 'rgba(255,230,170,.7)' : e.k === 'spark' ? '#fff6c8' : e.k === 'glint' ? '#fffbe6' : (t < 0.5 ? '#ffcf7a' : '#ff7a3a');
      if (e.k === 'glint') { const f = Math.sin(t * Math.PI); ctx.fillRect(Math.round(px - sz * f), Math.round(py), Math.round(sz * 2 * f) + 1, 1); ctx.fillRect(Math.round(px), Math.round(py - sz * f), 1, Math.round(sz * 2 * f) + 1); }
      else ctx.fillRect(Math.round(px), Math.round(py), sz, sz);
    }
    ctx.globalAlpha = 1;
    if (A.sunpulse) {
      const [x, y, r] = A.sunpulse, px = c.ox + x * c.s, py = c.oy + y * c.s, rr = r * c.s * (1 + 0.04 * Math.sin(now / 1800));
      const g = ctx.createRadialGradient(px, py, 0, px, py, rr); g.addColorStop(0, 'rgba(255,230,170,.22)'); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.fillRect(px - rr, py - rr, rr * 2, rr * 2);
    }
    if (A.lava) lavaFlow(now);
  }
  function noiseTile() {
    const n = 128, c = document.createElement('canvas'); c.width = c.height = n;
    const x = c.getContext('2d')!, d = x.createImageData(n, n), r: number[] = [];
    for (let i = 0; i < 64 * 64; i++) r.push(Math.random());
    const v = (px: number, py: number) => {
      const gx = px / 2, gy = py / 2, x0 = Math.floor(gx) & 63, y0 = Math.floor(gy) & 63, x1 = (x0 + 1) & 63, y1 = (y0 + 1) & 63, fx = gx - Math.floor(gx), fy = gy - Math.floor(gy);
      const a = r[y0 * 64 + x0]!, b = r[y0 * 64 + x1]!, c2 = r[y1 * 64 + x0]!, d2 = r[y1 * 64 + x1]!, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
      return (a * (1 - u) + b * u) * (1 - w) + (c2 * (1 - u) + d2 * u) * w;
    };
    for (let y = 0; y < n; y++) for (let p = 0; p < n; p++) {
      const k = (y * n + p) * 4, q = Math.pow(0.55 * v(p, y) + 0.3 * v(p * 2.1, y * 2.1) + 0.15 * v(p * 4.3, y * 4.3), 1.6);
      d.data[k] = 255; d.data[k + 1] = 120 + 120 * q; d.data[k + 2] = 30 + 60 * q; d.data[k + 3] = Math.round(255 * q);
    }
    x.putImageData(d, 0, 0); return c;
  }
  function lavaFlow(now: number) {
    if (!mask.complete || !mask.naturalWidth) return;
    const c = S.cam;
    if (!LV.off) { LV.off = document.createElement('canvas'); LV.off.width = 512; LV.off.height = 316; LV.noise = noiseTile(); }
    const o = LV.off.getContext('2d')!; o.globalCompositeOperation = 'source-over'; o.clearRect(0, 0, 512, 316);
    const sp = (now / 55) % 128, sp2 = (now / 90) % 128;
    o.globalAlpha = 0.6; for (let y = -128 + sp; y < 316; y += 128) for (let x = 0; x < 512; x += 128) o.drawImage(LV.noise!, x, y);
    for (let y = -128 + sp2; y < 316; y += 128) for (let x = -64; x < 512; x += 128) o.drawImage(LV.noise!, x, y);
    o.globalAlpha = 1; o.globalCompositeOperation = 'destination-in'; o.drawImage(mask, 0, 0, 512, 316);
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.2 + 0.06 * Math.sin(now / 900); ctx.imageSmoothingEnabled = false;
    ctx.drawImage(LV.off, c.ox, c.oy, WD.w * c.s, WD.h * c.s); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }
  function wake() {
    const should = alive && S.onScreen && S.visible && !reduce;
    if (should && !S.run) { S.run = true; S.last = performance.now(); S.raf = requestAnimationFrame(tick); }
    if (!should && S.run) { S.run = false; cancelAnimationFrame(S.raf); if (reduce) draw(0); }
  }
  function tick(now: number) { if (!S.run) return; const dt = Math.min(50, now - S.last); S.last = now; draw(dt, now); S.raf = requestAnimationFrame(tick); }
  function draw(dt: number, now = performance.now()) {
    if (!S.W) return;
    if (!reduce) { const k = 1 - Math.exp(-dt / 70); S.p += (S.pT - S.p) * k; if (Math.abs(S.pT - S.p) < 0.0004) S.p = S.pT; } else S.p = 1;
    if (!muted) {
      S.cam = camera(S.p); applyCamera(S.cam);
      ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.W, S.H);
      if (!reduce) particles(dt, now);
      if (sheet.complete && sheet.naturalWidth) athlete(dt, now);
    }
    if (S.p !== S.pShown) opts.onProgress?.(S.p);
    S.pShown = S.p;
    const fade = 1 - ss(0.08, 0.5, S.p);
    els.hero.style.opacity = fade.toFixed(3); els.hero.classList.toggle('g-gone', fade < 0.03 && !reduce);
    els.trail.classList.toggle('on', S.p > 0.02 && S.p < 0.995 && !reduce);
    const bar = els.trail.querySelector('i'); if (bar) bar.style.width = `${(S.p * 100).toFixed(1)}%`;
    els.arrive.classList.toggle('on', S.p > 0.985 && !S.past && !reduce);
  }

  // ---- wiring ----
  if (reduce) els.root.classList.add('g-static');
  const ro = new ResizeObserver(layout); ro.observe(els.scene);
  const io = new IntersectionObserver((e) => { S.onScreen = !!e[0]?.isIntersecting; wake(); }, { threshold: 0 }); io.observe(els.scene);
  const io2 = new IntersectionObserver((e) => { if (e[0]?.isIntersecting) els.dash.classList.add('g-in'); }, { threshold: 0.08 }); io2.observe(els.dash);
  const onVis = () => { S.visible = !document.hidden; wake(); };
  const onResize = () => layout(), onScrollEv = () => onScroll();
  addEventListener('resize', onResize, { passive: true }); addEventListener('scroll', onScrollEv, { passive: true }); document.addEventListener('visibilitychange', onVis);
  sheet.onload = () => draw(0);
  useWorld(opts.world);

  return {
    setWorld: (id) => { useWorld(id); draw(0); },
    setStrong: (on) => { strong = on; },
    cheer: (ms = 3200) => {
      if (reduce) return;
      S.mood = 'cheer'; S.moodUntil = performance.now() + ms;
      const a = along(PATH, PL, S.p * PLEN); spawn(mobile() ? 40 : 80, [a[0], a[1] - 40, 20, 20]);
    },
    light: (on) => els.light.classList.toggle('on', on),
    layout, progress: () => S.p,
    mute: (on) => { muted = on; S.embers = []; S.mist = []; if (on) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, els.canvas.width, els.canvas.height); } else { S.pShown = -1; draw(0); } },
    destroy: () => {
      alive = false; S.run = false; cancelAnimationFrame(S.raf);
      ro.disconnect(); io.disconnect(); io2.disconnect();
      removeEventListener('resize', onResize); removeEventListener('scroll', onScrollEv); document.removeEventListener('visibilitychange', onVis);
    },
  };
}
