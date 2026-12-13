// Owned by platform. The room engine: an indoor scene as depth layers on a 2D canvas (no WebGL, no Three.js). A room is a
// painted backdrop, furniture cut-outs at their registered spots, a window with the outside sliding behind the glass, a
// fire, steam, lamps, plates and the athlete at a station. The camera only drifts a few pixels (and pans to the athlete's
// station on a narrow screen); nearer layers drift a little more than far ones. RENDER only: it reads no app data.
// It answers three things the page tells it: where the athlete works, which plates are on the table, how bright the lamp burns.

export type Slot = 'breakfast' | 'lunch' | 'dinner';
interface Scroller { file: string; local: [number, number]; tile: number; speed: number; alpha?: number }
export interface RoomConfig {
  id: string; art: string;
  /** The composition grid every position below is in (px, origin top left). */
  size: [number, number];
  backdrop: string;
  window: { mask: string; frame: string; at: [number, number]; size: [number, number]; sky: Scroller; hills: Scroller; band?: Scroller; light: { file: string; at: [number, number]; size: [number, number] } };
  pieces: { file: string; x: number; y: number; w: number; h: number; z: number; hang?: [number, number] }[];
  fire: { file: string; frames: number; embers: string; emberFrames: number; at: [number, number]; size: [number, number]; glow: [number, number]; z: number };
  steam: { file: string; at: [number, number]; size: [number, number]; z: number };
  lamps: { lit: string; unlit: string; at: [number, number]; size: [number, number]; halo?: { file: string; at: [number, number]; size: [number, number] }; main?: boolean }[];
  plates: Record<Slot, { file: string; at: [number, number] }>;
  plateSize: [number, number]; plateZ: number;
  athlete: {
    frame: [number, number]; foot: [number, number];
    stations: Record<string, { file: string; ms: number[]; pivot: [number, number]; scale: number; z: number; focus: number }>;
    react: { file: string; ms: number[] };
  };
}
export interface RoomState {
  /** Where the athlete works (a key of the config's stations). */
  station: string;
  /** The meals that are cooked: their plates are on the table. */
  plates: Slot[];
  /** 0 → 1: how bright the main lamp burns (the share of the day's meals that are cooked). */
  lamp: number;
  /** Everything is done: the fire is banked to embers, no steam, the athlete rests. */
  done: boolean;
}
export interface Room { set(s: RoomState): void; /** The one-off reaction to a real completion (the athlete tastes and serves). */ react(): void; resize(): void; destroy(): void }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`room art missing: ${src}`)); i.src = src; });

/** Loads the room's art, then draws it on `canvas` until destroy(). Rejects if a file is missing (the page keeps its picture). */
export async function createRoom(canvas: HTMLCanvasElement, cfg: RoomConfig, first: RoomState): Promise<Room> {
  const A = cfg.athlete, W = cfg.window;
  const files = [cfg.backdrop, W.mask, W.frame, W.sky.file, W.hills.file, W.band?.file, W.light.file, ...cfg.pieces.map((p) => p.file), cfg.fire.file, cfg.fire.embers, cfg.steam.file,
    ...cfg.lamps.flatMap((l) => [l.lit, l.unlit, l.halo?.file]), ...Object.values(cfg.plates).map((p) => p.file), ...Object.values(A.stations).map((s) => s.file), A.react.file].filter((f): f is string => !!f);
  const names = [...new Set(files)], imgs = new Map((await Promise.all(names.map((f) => load(cfg.art + f)))).map((im, i) => [names[i]!, im]));
  const img = (f: string) => imgs.get(f)!;
  const ctx = canvas.getContext('2d')!;
  const pane = document.createElement('canvas'); pane.width = W.size[0]; pane.height = W.size[1]; const pctx = pane.getContext('2d')!; // the window, composed apart then masked
  const mist = document.createElement('canvas'); mist.width = cfg.steam.size[0]; mist.height = cfg.steam.size[1]; const mctx = mist.getContext('2d')!; // the steam, faded at the top

  let state = first, alive = true, raf = 0, running = false, last = 0, t = 0, k = 3, viewW = cfg.size[0], viewH = cfg.size[1], narrow = false;
  let camX = cfg.size[0] / 2, lamp = first.lamp, steamAmt = 0, fireAmt = first.done ? 0 : 1, reactAt = -1, clipT = 0;
  // one ordered list: pieces, fire, steam, plates and the athlete each take their place by z
  type Item = { z: number; draw: (dx: number) => void };
  const depth = (z: number) => clamp((z - 10) / 55, 0, 1); // 0 on the back wall, 1 nearest the camera

  function piece(p: RoomConfig['pieces'][number], dx: number) {
    const x = p.x + dx * depth(p.z);
    if (!p.hang) { ctx.drawImage(img(p.file), x * k, p.y * k, p.w * k, p.h * k); return; }
    const a = Math.sin(t * 0.9 + p.x * 0.37) * 0.045 + Math.sin(t * 0.31 + p.x) * 0.02; // sways around its pin
    ctx.save(); ctx.translate((x + p.hang[0]) * k, (p.y + p.hang[1]) * k); ctx.rotate(a); ctx.drawImage(img(p.file), -p.hang[0] * k, -p.hang[1] * k, p.w * k, p.h * k); ctx.restore();
  }
  function fire(dx: number) {
    const F = cfg.fire, x = (F.at[0] + dx * depth(F.z)) * k, y = F.at[1] * k, flick = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 6.3);
    const live = fireAmt > 0.5, src = img(live ? F.file : F.embers), n = live ? F.frames : F.emberFrames, f = Math.floor(t * (live ? 9 : 1.6)) % n, fw = src.width / n;
    ctx.drawImage(src, f * fw, 0, fw, src.height, x, y, F.size[0] * k, F.size[1] * k);
    // the warm light the fire throws on the floor and the stove front
    const gx = (F.glow[0] + dx * depth(F.z)) * k, gy = (F.glow[1] + 6) * k, r = (22 + 16 * fireAmt) * k, g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r);
    g.addColorStop(0, `rgba(255,150,60,${(0.1 + 0.2 * fireAmt) * flick})`); g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.fillRect(gx - r, gy - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over';
  }
  function steam(dx: number) {
    if (steamAmt < 0.02) return;
    const S = cfg.steam, src = img(S.file), sc = S.size[0] / src.width, th = src.height * sc, off = (t * 9) % th;
    mctx.globalCompositeOperation = 'source-over'; mctx.clearRect(0, 0, mist.width, mist.height); mctx.imageSmoothingEnabled = false;
    for (let y = -off; y < mist.height; y += th) mctx.drawImage(src, 0, y, S.size[0], th); // scrolls upward
    const g = mctx.createLinearGradient(0, 0, 0, mist.height); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.45, 'rgba(0,0,0,.8)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    mctx.globalCompositeOperation = 'destination-in'; mctx.fillStyle = g; mctx.fillRect(0, 0, mist.width, mist.height); // thins out at the top
    ctx.globalAlpha = 0.75 * steamAmt; ctx.drawImage(mist, (S.at[0] + dx * depth(S.z) + Math.sin(t * 0.7) * 0.6) * k, S.at[1] * k, S.size[0] * k, S.size[1] * k); ctx.globalAlpha = 1;
  }
  function athlete(dx: number) {
    const st = A.stations[state.station] ?? Object.values(A.stations)[0]!;
    let file = st.file, ms = st.ms, f = 0;
    if (reactAt >= 0) { // the one-off: tastes, nods, lifts a plate
      let e = (t - reactAt) * 1000; file = A.react.file; ms = A.react.ms; f = ms.length - 1;
      for (let i = 0; i < ms.length; i++) { if (e < ms[i]!) { f = i; break; } e -= ms[i]!; }
      if ((t - reactAt) * 1000 > ms.reduce((a, b) => a + b, 0) + 900) reactAt = -1; // holds the plate a moment, then back to work
    } else if (!state.done) {
      const total = ms.reduce((a, b) => a + b, 0), busy = state.station === 'stir' || (clipT % 9) < 5.2; // chops in bursts, stirs all along
      if (busy) { let e = (clipT * 1000) % total; for (let i = 0; i < ms.length; i++) { if (e < ms[i]!) { f = i; break; } e -= ms[i]!; } }
    }
    const src = img(file), [fw, fh] = A.frame, s = st.scale, x = st.pivot[0] + dx * depth(st.z) - A.foot[0] * s, y = st.pivot[1] - A.foot[1] * s;
    ctx.drawImage(src, f * fw, 0, fw, fh, Math.round(x * k), Math.round(y * k), Math.round(fw * s * k), Math.round(fh * s * k));
  }
  const items: Item[] = [
    ...cfg.pieces.map((p) => ({ z: p.z, draw: (dx: number) => piece(p, dx) })),
    { z: cfg.fire.z, draw: fire }, { z: cfg.steam.z, draw: steam },
    ...(Object.keys(cfg.plates) as Slot[]).map((slot) => ({ z: cfg.plateZ, draw: (dx: number) => { if (state.plates.includes(slot)) { const p = cfg.plates[slot]; ctx.drawImage(img(p.file), (p.at[0] + dx * depth(44)) * k, p.at[1] * k, cfg.plateSize[0] * k, cfg.plateSize[1] * k); } } })),
    ...Object.values(A.stations).map((st) => ({ z: st.z, draw: (dx: number) => { if ((A.stations[state.station] ?? Object.values(A.stations)[0]) === st) athlete(dx); } })),
  ].sort((a, b) => a.z - b.z);

  function draw(dt: number) {
    t += dt; clipT += dt;
    lamp += (state.lamp - lamp) * (1 - Math.exp(-dt * 2.2));
    steamAmt += ((state.done ? 0 : state.station === 'stir' ? 1 : 0.4) - steamAmt) * (1 - Math.exp(-dt * 1.5));
    fireAmt += ((state.done ? 0 : 1) - fireAmt) * (1 - Math.exp(-dt * 1.2));
    // camera: on a wide screen the whole room, a slow drift; on a narrow one it pans to the athlete's station
    const focus = narrow ? (A.stations[state.station]?.focus ?? cfg.size[0] / 2) : cfg.size[0] / 2;
    const want = clamp(focus, viewW / 2, cfg.size[0] - viewW / 2); camX += (want - camX) * (1 - Math.exp(-dt * 1.8));
    const drift = Math.sin(t * 0.17) * 2.6 + Math.sin(t * 0.07 + 1) * 1.2; // art px: near layers take all of it, the back wall none
    const ox = Math.round((viewW / 2 - camX) * k) / k;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(1, 0, 0, 1, ox * k, Math.round((viewH - cfg.size[1]) / 2 * k));
    ctx.drawImage(img(cfg.backdrop), 0, 0, cfg.size[0] * k, cfg.size[1] * k);
    // the window: sky, then mountains, then a drifting band, cut to the glass, under the frame
    pctx.globalCompositeOperation = 'source-over'; pctx.clearRect(0, 0, pane.width, pane.height); pctx.imageSmoothingEnabled = false;
    for (const s of [W.sky, W.hills, W.band]) { if (!s) continue; const im = img(s.file), off = ((s.local[0] - t * s.speed + drift * 0.6) % s.tile + s.tile) % s.tile - s.tile; pctx.globalAlpha = s.alpha ?? 1; for (let x = off; x < pane.width; x += s.tile) pctx.drawImage(im, x, s.local[1]); }
    pctx.globalAlpha = 1; pctx.globalCompositeOperation = 'destination-in'; pctx.drawImage(img(W.mask), 0, 0);
    ctx.drawImage(pane, W.at[0] * k, W.at[1] * k, W.size[0] * k, W.size[1] * k); ctx.drawImage(img(W.frame), W.at[0] * k, W.at[1] * k, W.size[0] * k, W.size[1] * k);
    ctx.globalAlpha = 0.55 + 0.12 * Math.sin(t * 0.23); ctx.drawImage(img(W.light.file), W.light.at[0] * k, W.light.at[1] * k, W.light.size[0] * k, W.light.size[1] * k); ctx.globalAlpha = 1; // the dusk light on the floor
    for (const it of items) it.draw(drift);
    // the room is dimmer before anything is cooked; it brightens with the lamp
    ctx.fillStyle = `rgba(12,6,14,${(0.15 * (1 - lamp)).toFixed(3)})`; ctx.fillRect(0, 0, cfg.size[0] * k, cfg.size[1] * k);
    for (const l of cfg.lamps) {
      const level = l.main ? 0.25 + 0.75 * lamp : 0.9, flick = 0.93 + 0.07 * Math.sin(t * 8.3 + l.at[0]) * Math.sin(t * 5.1), x = (l.at[0] + drift * (l.main ? 1 : depth(44))) * k;
      ctx.drawImage(img(l.unlit), x, l.at[1] * k, l.size[0] * k, l.size[1] * k);
      ctx.globalAlpha = clamp(level * flick, 0, 1); ctx.drawImage(img(l.lit), x, l.at[1] * k, l.size[0] * k, l.size[1] * k);
      if (l.halo) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = clamp((0.2 + 0.8 * lamp) * flick, 0, 1); const grow = 1 + 0.6 * lamp, w = l.halo.size[0] * grow, h = l.halo.size[1] * grow; ctx.drawImage(img(l.halo.file), (l.halo.at[0] + drift - (w - l.halo.size[0]) / 2) * k, (l.halo.at[1] - (h - l.halo.size[1]) / 2) * k, w * k, h * k); ctx.globalCompositeOperation = 'source-over'; }
      ctx.globalAlpha = 1;
    }
  }
  function frame(now: number) {
    raf = 0; if (!alive || !running) return;
    const dt = last ? (now - last) / 1000 : 0.033;
    if (last && dt < 1 / 31) { raf = requestAnimationFrame(frame); return; } // 30 fps is plenty for a room
    last = now; draw(Math.min(0.1, dt)); raf = requestAnimationFrame(frame);
  }
  function wake() { const should = alive && visible && onScreen; if (should && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); } if (!should && running) { running = false; cancelAnimationFrame(raf); raf = 0; } }
  function resize() {
    const r = canvas.getBoundingClientRect(); if (!r.width || !r.height) return;
    const s = Math.max(r.width / cfg.size[0], r.height / cfg.size[1]); // cover: the room fills the box, the camera chooses what shows
    k = clamp(Math.round(s), 2, 4); viewW = Math.min(cfg.size[0], r.width / s); viewH = Math.min(cfg.size[1], r.height / s); narrow = viewW < cfg.size[0] * 0.8;
    canvas.width = Math.round(viewW * k); canvas.height = Math.round(viewH * k);
    camX = clamp(camX, viewW / 2, cfg.size[0] - viewW / 2);
    if (running) draw(0); else wake();
  }
  let visible = !document.hidden, onScreen = true;
  const onVis = () => { visible = !document.hidden; wake(); };
  document.addEventListener('visibilitychange', onVis);
  const io = new IntersectionObserver((e) => { onScreen = !!e[0]?.isIntersecting; wake(); }); io.observe(canvas);
  resize();
  return {
    set(s) { if (s.station !== state.station) clipT = 0; state = s; },
    react() { reactAt = t; },
    resize,
    destroy() { alive = false; running = false; cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', onVis); },
  };
}
