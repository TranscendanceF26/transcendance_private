// Owned by platform. The painted-room engine: a room IS its approved picture, untouched, and the engine adds only what
// moves, on a 2D canvas (no WebGL): fire in the stove, steam from the pot, lamps that breathe, snow behind the window
// glass, dust in the lamp light, glints on copper, and the athlete doing push-ups on one spot. Every effect is drawn on
// the picture's own pixel grid (cells of `px` picture pixels) so it stays pixel art. RENDER only: it reads no app data.

export interface RoomConfig {
  id: string;
  /** The approved picture, and its size in px (every position below is in these px, origin top left). */
  picture: string; size: [number, number];
  /** The size of one "art pixel" of the picture, in picture px: effects are drawn in cells of this size. */
  px: number;
  /** Fire seen through a stove door: a mask picture of the glass (white = glass, soft edges) placed at `at`. The fire is drawn only there. `power` scales its heat. */
  fires: { mask: string; at: [number, number]; power: number }[];
  /** Warm light the fire throws on what is in front of it: [x, y, radius]. */
  fireGlow: [number, number, number][];
  /** Steam: rises from the segment x0 → x1 at height y, up to `rise` px. */
  steam: { x0: number; x1: number; y: number; rise: number; count: number };
  /** Lamps: centre and radius of the light each one adds; `main` follows the page's lamp level. */
  lamps: { at: [number, number]; r: number; main?: boolean; phase: number }[];
  /** Window glass: a mask picture (white = glass) placed at `at`; snow falls only there. */
  glass: { mask: string; at: [number, number]; flakes: number };
  /** Dust motes drifting in lamp light: zones [x, y, w, h] and how many in each. */
  motes: { zone: [number, number, number, number]; count: number }[];
  /** Spots that glint now and then (copper, brass, glass). */
  glints: [number, number][];
  /** The athlete: a strip of cels, the pivot inside a cel, where that pivot stands in the picture, the scale, ms per cel. */
  athlete: { file: string; frame: [number, number]; pivot: [number, number]; at: [number, number]; scale: number; ms: number[]; restMs: number; reps: number; tint: string };
  /** Where a narrow screen looks (0 → 1 across the picture). */
  narrowFocus: number;
}
export interface RoomState {
  /** 0 → 1: how bright the main lamps burn (e.g. the share of the day's meals that are cooked). */
  lamp: number;
  /** Everything is done: the fire burns low and the pot stops steaming. */
  done: boolean;
}
export interface Room { set(s: RoomState): void; resize(): void; destroy(): void }

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error(`room art missing: ${src}`)); i.src = src; });
/** Small deterministic random: the room looks the same on every load. */
function rng(seed: number) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
// fire palette, cold → hot (the painting's own stove colours)
const HEAT = ['rgba(120,20,8,0)', 'rgba(150,34,8,.16)', 'rgba(206,66,12,.3)', 'rgba(240,112,18,.44)', 'rgba(255,160,36,.56)', 'rgba(255,208,96,.66)', 'rgba(255,238,180,.74)'];

/** Loads the room's art, then draws it on `canvas` until destroy(). Rejects if a file is missing (the page keeps its picture). */
export async function createRoom(canvas: HTMLCanvasElement, cfg: RoomConfig, first: RoomState): Promise<Room> {
  const [W, H] = cfg.size, P = cfg.px, A = cfg.athlete;
  const [pic, mask, sheet, ...doors] = await Promise.all([load(cfg.picture), load(cfg.glass.mask), load(A.file), ...cfg.fires.map((f) => load(f.mask))]);
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const R = rng(20261214);
  const layer = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const; };

  // --- fire: one heat grid per stove door, cooled as it rises (the classic cellular fire), drawn in art-pixel cells
  // each door has a tiny heat canvas (one canvas pixel per cell: no seams) and a layer its glass mask cuts
  const fires = cfg.fires.map((f, i) => {
    const door = doors[i]!, cols = Math.max(2, Math.round(door.width / P)), rows = Math.max(3, Math.round(door.height / P));
    const [grid, gctx] = layer(cols, rows), [pane, pctx] = layer(door.width, door.height);
    return { f, door, cols, rows, heat: new Float32Array(cols * rows), grid, gctx, pane, pctx };
  });
  // --- steam: soft pixel puffs that rise, widen and thin out
  const puffs = Array.from({ length: cfg.steam.count }, () => ({ x: 0, y: 0, age: R() * 4, life: 3 + R() * 2.5, drift: (R() - 0.5) * 10, size: 2 + Math.floor(R() * 3), born: false }));
  // --- snow behind the glass: drawn on its own layer, then cut by the glass mask
  const [snow, sctx] = layer(mask.width, mask.height);
  const flakes = Array.from({ length: cfg.glass.flakes }, () => ({ x: R() * mask.width, y: R() * mask.height, v: 9 + R() * 16, sway: R() * 6.28, big: R() < 0.25 }));
  // --- dust in the lamp light
  const motes = cfg.motes.flatMap((m) => Array.from({ length: m.count }, () => ({ zone: m.zone, x: R(), y: R(), vx: (R() - 0.5) * 0.012, vy: -0.004 - R() * 0.01, ph: R() * 6.28 })));
  // --- the athlete, tinted once to the room's warm light (so it sits in the picture, not on it)
  const [fw, fh] = A.frame, cels = sheet.width / fw, [warm, wctx] = layer(sheet.width, fh);
  wctx.drawImage(sheet, 0, 0); wctx.globalCompositeOperation = 'source-atop'; wctx.fillStyle = A.tint; wctx.fillRect(0, 0, sheet.width, fh);
  const setMs = A.ms.reduce((a, b) => a + b, 0), cycle = setMs * A.reps + A.restMs;

  let state = first, alive = true, raf = 0, running = false, last = 0, t = 0, lamp = first.lamp, heatAmt = first.done ? 0.45 : 1, steamAmt = first.done ? 0 : 1, fireClock = 0;
  const cell = (x: number) => Math.round(x / P) * P; // snap to the picture's pixel grid

  function stepFire() {
    for (const F of fires) {
      const { cols, rows, heat } = F, top = HEAT.length - 1;
      for (let x = 0; x < cols; x++) { const edge = 1 - Math.abs((x + 0.5) / cols - 0.5) * 1.1; heat[(rows - 1) * cols + x] = clamp((0.55 + R() * 0.45) * edge * F.f.power * heatAmt, 0, 1) * top; } // the bed of embers
      for (let y = 0; y < rows - 1; y++) for (let x = 0; x < cols; x++) {
        const from = (y + 1) * cols + clamp(x + Math.round((R() - 0.5) * 1.4), 0, cols - 1); // rises, with a little sideways lick
        heat[y * cols + x] = Math.max(0, heat[from]! - R() * (top / rows) * 2.3);
      }
    }
  }
  function drawFire() {
    for (const F of fires) {
      F.gctx.clearRect(0, 0, F.cols, F.rows);
      for (let y = 0; y < F.rows; y++) for (let x = 0; x < F.cols; x++) { const v = Math.round(F.heat[y * F.cols + x]!); if (v > 0) { F.gctx.fillStyle = HEAT[v]!; F.gctx.fillRect(x, y, 1, 1); } }
      F.pctx.globalCompositeOperation = 'source-over'; F.pctx.clearRect(0, 0, F.pane.width, F.pane.height); F.pctx.imageSmoothingEnabled = false;
      F.pctx.drawImage(F.grid, 0, 0, F.pane.width, F.pane.height);
      F.pctx.globalCompositeOperation = 'destination-in'; F.pctx.drawImage(F.door, 0, 0); // only behind the glass: its exact shape, soft at the frame
      ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(F.pane, F.f.at[0], F.f.at[1]); // added to the painted fire, never replacing it
    }
    ctx.globalCompositeOperation = 'lighter';
    // the light it throws: breathes with the flames, stepped so it stays pixel art
    const flick = 0.8 + 0.2 * Math.sin(t * 9.7) * Math.sin(t * 6.1) + 0.06 * Math.sin(t * 23);
    for (const [gx, gy, r] of cfg.fireGlow) {
      const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r), a = Math.round(0.2 * heatAmt * flick * 24) / 24;
      g.addColorStop(0, `rgba(255,140,50,${a})`); g.addColorStop(0.55, `rgba(255,110,36,${a * 0.4})`); g.addColorStop(1, 'rgba(255,100,30,0)');
      ctx.fillStyle = g; ctx.fillRect(gx - r, gy - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawSteam(dt: number) {
    const S = cfg.steam;
    for (const p of puffs) {
      p.age += dt;
      if (p.age > p.life || !p.born) { if (steamAmt < 0.05 && p.born) continue; p.born = true; p.age = p.age > p.life ? 0 : p.age; p.x = S.x0 + R() * (S.x1 - S.x0); p.y = S.y; p.life = 3 + R() * 2.5; p.drift = (R() - 0.5) * 10; }
      const k = p.age / p.life, y = p.y - k * S.rise * (0.6 + 0.4 * (p.size / 4)), x = p.x + p.drift * k + Math.sin(t * 0.9 + p.x) * 5 * k;
      const a = Math.sin(Math.min(1, k * 1.15) * Math.PI) * 0.2 * steamAmt, s = (p.size + Math.floor(k * 3)) * P;
      if (a < 0.01) continue;
      ctx.fillStyle = `rgba(236,226,214,${a.toFixed(3)})`; ctx.fillRect(cell(x), cell(y), s, s);
      ctx.fillStyle = `rgba(236,226,214,${(a * 0.6).toFixed(3)})`; ctx.fillRect(cell(x) - P, cell(y) + P, s + 2 * P, s - 2 * P > 0 ? s - 2 * P : P); // a softer, wider belly
    }
  }
  function drawSnow(dt: number) {
    sctx.globalCompositeOperation = 'source-over'; sctx.clearRect(0, 0, snow.width, snow.height);
    for (const f of flakes) {
      f.y += f.v * dt; f.x += Math.sin(t * 0.8 + f.sway) * 6 * dt + 3 * dt;
      if (f.y > snow.height) { f.y = -4; f.x = R() * snow.width; } if (f.x > snow.width) f.x -= snow.width;
      sctx.fillStyle = f.big ? 'rgba(236,240,255,.9)' : 'rgba(214,222,250,.7)'; const s = f.big ? P : Math.max(2, P - 1); sctx.fillRect(cell(f.x), cell(f.y), s, s);
    }
    sctx.globalCompositeOperation = 'destination-in'; sctx.drawImage(mask, 0, 0); // only where there is glass: never over a mullion, the lantern or the plant
    ctx.drawImage(snow, cfg.glass.at[0], cfg.glass.at[1]);
  }
  function drawLamps() {
    ctx.globalCompositeOperation = 'lighter';
    for (const l of cfg.lamps) {
      const level = l.main ? 0.35 + 0.65 * lamp : 0.8, flick = 0.9 + 0.1 * Math.sin(t * 7.3 + l.phase) * Math.sin(t * 4.1 + l.phase * 2) + 0.04 * Math.sin(t * 19 + l.phase);
      const a = Math.round(0.22 * level * flick * 32) / 32, g = ctx.createRadialGradient(l.at[0], l.at[1], 0, l.at[0], l.at[1], l.r);
      g.addColorStop(0, `rgba(255,214,140,${a})`); g.addColorStop(0.35, `rgba(255,176,84,${a * 0.55})`); g.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = g; ctx.fillRect(l.at[0] - l.r, l.at[1] - l.r, l.r * 2, l.r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  function drawMotes(dt: number) {
    for (const m of motes) {
      m.x += (m.vx + Math.sin(t * 0.4 + m.ph) * 0.004) * dt * 6; m.y += m.vy * dt * 6; if (m.y < 0) { m.y = 1; m.x = R(); } if (m.x < 0) m.x += 1; if (m.x > 1) m.x -= 1;
      const a = (0.5 + 0.5 * Math.sin(t * 1.3 + m.ph)) * 0.5 * (0.4 + 0.6 * lamp); if (a < 0.05) continue;
      ctx.fillStyle = `rgba(255,226,170,${a.toFixed(2)})`; ctx.fillRect(cell(m.zone[0] + m.x * m.zone[2]), cell(m.zone[1] + m.y * m.zone[3]), P - 1, P - 1);
    }
  }
  let sparkle: { at: [number, number]; born: number } | null = null, nextSparkle = 1.5;
  function drawSparkle() {
    if (t > nextSparkle) { const g = cfg.glints[Math.floor(R() * cfg.glints.length)]; if (g) sparkle = { at: g, born: t }; nextSparkle = t + 1.4 + R() * 2.8; }
    if (!sparkle) return; const k = (t - sparkle.born) / 0.45; if (k > 1) { sparkle = null; return; }
    const a = Math.sin(k * Math.PI), n = k < 0.33 || k > 0.66 ? 1 : 2, [x, y] = sparkle.at; // a 4-point star that opens and closes
    ctx.fillStyle = `rgba(255,246,214,${a.toFixed(2)})`; ctx.fillRect(cell(x), cell(y), P, P);
    ctx.fillStyle = `rgba(255,232,170,${(a * 0.7).toFixed(2)})`; for (let i = 1; i <= n; i++) { ctx.fillRect(cell(x) + i * P, cell(y), P, P); ctx.fillRect(cell(x) - i * P, cell(y), P, P); ctx.fillRect(cell(x), cell(y) + i * P, P, P); ctx.fillRect(cell(x), cell(y) - i * P, P, P); }
  }
  function drawAthlete() {
    // sets of push-ups, then a breather at the top of the movement, for ever
    let e = (t * 1000) % cycle, f = 0;
    if (e < setMs * A.reps) { e %= setMs; for (let i = 0; i < A.ms.length; i++) { if (e < A.ms[i]!) { f = i; break; } e -= A.ms[i]!; } }
    f = Math.min(f, cels - 1);
    const s = A.scale, x = Math.round(A.at[0] - A.pivot[0] * s), y = Math.round(A.at[1] - A.pivot[1] * s);
    ctx.fillStyle = 'rgba(10,4,8,.42)'; ctx.fillRect(x + 2 * s, A.at[1] - s, (fw - 5) * s, 2 * s); ctx.fillRect(x + 4 * s, A.at[1] + s, (fw - 9) * s, s); // contact shadow on the rug
    ctx.drawImage(warm, f * fw, 0, fw, fh, x, y, fw * s, fh * s);
  }

  function draw(dt: number) {
    t += dt;
    lamp += (state.lamp - lamp) * (1 - Math.exp(-dt * 2)); heatAmt += ((state.done ? 0.45 : 1) - heatAmt) * (1 - Math.exp(-dt * 1.1)); steamAmt += ((state.done ? 0 : 1) - steamAmt) * (1 - Math.exp(-dt * 1.2));
    fireClock += dt; while (fireClock > 1 / 14) { fireClock -= 1 / 14; stepFire(); } // the fire ticks at its own rate: flames, not noise
    ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(pic, 0, 0, W, H);
    drawSnow(dt); drawAthlete(); drawFire(); drawSteam(dt); drawLamps(); drawMotes(dt); drawSparkle();
  }
  function frame(now: number) {
    raf = 0; if (!alive || !running) return;
    const dt = last ? (now - last) / 1000 : 0.033;
    if (last && dt < 1 / 31) { raf = requestAnimationFrame(frame); return; } // 30 fps is plenty for a room
    last = now; draw(Math.min(0.1, dt)); raf = requestAnimationFrame(frame);
  }
  function wake() { const should = alive && visible && onScreen; if (should && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); } if (!should && running) { running = false; cancelAnimationFrame(raf); raf = 0; } }
  let visible = !document.hidden, onScreen = true;
  const onVis = () => { visible = !document.hidden; wake(); };
  document.addEventListener('visibilitychange', onVis);
  const io = new IntersectionObserver((e) => { onScreen = !!e[0]?.isIntersecting; wake(); }); io.observe(canvas);
  for (let i = 0; i < 40; i++) stepFire(); // the fire is already burning when the room appears
  draw(0); wake();
  return {
    set(s) { state = s; },
    resize() { /* the canvas keeps the picture's size; CSS covers the box */ },
    destroy() { alive = false; running = false; cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', onVis); },
  };
}
