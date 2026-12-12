// Owned by plan. The animated figure for an exercise that has no clip: a side-view stick athlete moving between two
// poses, with the working muscle in red and an arrow for the direction. Ported from the round-2 design board.
// The markup is built from our own numbers only (no user text), so it is safe to set as innerHTML.

type Pt = [number, number];
type Pose = Record<string, Pt>;
type Props = { bar?: 1; db?: 1; top?: 1; bench?: [number, number, number, number] };
type Def = [Pose, Pose, Props, string[]];
export type Pattern = keyof typeof POSE;

const st: Pose = { h: [160, 34], s: [160, 52], e: [161, 76], w: [162, 98], p: [160, 96], k: [162, 128], a: [160, 160] };
const W = (o: Pose): Pose => ({ ...st, ...o });
const pu: Pose = { h: [90, 98], s: [106, 106], e: [106, 132], w: [106, 158], p: [180, 130], k: [216, 144], a: [252, 156] };
const hingeB: Pose = { h: [206, 64], s: [192, 68], e: [192, 92], w: [192, 116], p: [150, 98], k: [160, 128], a: [160, 160] };

const POSE = {
  squat: [W({ e: [146, 60], w: [156, 50] }), { h: [176, 72], s: [168, 88], e: [152, 94], w: [163, 86], p: [136, 122], k: [180, 124], a: [160, 160] }, { bar: 1 }, ['Feet shoulder-width, brace your core', 'Sit down between your heels, knees follow your toes', 'Drive up through the whole foot']],
  lunge: [W({ k2: [160, 128], a2: [160, 160] }), { h: [160, 58], s: [160, 76], e: [161, 100], w: [162, 120], p: [160, 120], k: [192, 122], a: [194, 160], k2: [148, 152], a2: [116, 158] }, {}, ['Long stride, torso upright', 'Lower until the back knee nearly touches the floor', 'Push through the front heel']],
  hinge: [W({}), hingeB, { bar: 1 }, ['Soft knees, bar close to your legs', 'Push your hips back, flat back', 'Squeeze the glutes to stand up']],
  press: [{ h: [92, 108], s: [110, 112], e: [110, 88], w: [110, 62], p: [172, 114], k: [206, 108], a: [214, 160] }, { h: [92, 108], s: [110, 112], e: [94, 104], w: [110, 94], p: [172, 114], k: [206, 108], a: [214, 160] }, { bar: 1, bench: [86, 118, 130, 8] }, ['Shoulder blades pinched, feet planted', 'Lower slowly to the chest, 3 seconds', 'Press up without locking hard']],
  pushup: [pu, { h: [88, 130], s: [106, 138], e: [128, 146], w: [106, 158], p: [180, 148], k: [216, 153], a: [252, 156] }, {}, ['Hands under shoulders, body in one line', 'Chest to the floor, elbows at 45°', 'Push the floor away']],
  plank: [pu, { ...pu, p: [180, 136] }, {}, ['Body in one straight line', 'Squeeze glutes and abs', "Breathe, don't let the hips sag"]],
  row: [hingeB, { ...hingeB, e: [170, 80], w: [182, 100] }, { bar: 1 }, ['Hinge to 45°, flat back', 'Pull to the lower ribs', 'Control the way down']],
  pull: [{ h: [160, 48], s: [160, 64], e: [160, 42], w: [160, 20], p: [160, 112], k: [162, 138], a: [160, 162] }, { h: [162, 14], s: [160, 32], e: [146, 40], w: [160, 20], p: [160, 80], k: [163, 108], a: [160, 134] }, { top: 1 }, ['Full hang, shoulders active', 'Pull your elbows down to your ribs', 'Lower all the way']],
  raise: [W({ e: [166, 76], w: [170, 98] }), W({ e: [186, 54], w: [212, 54] }), { db: 1 }, ['Slight bend in the elbow', 'Lift out to the side, up to shoulder height', 'Lower in 2–3 seconds']],
  curl: [W({ e: [162, 78], w: [166, 102] }), W({ e: [162, 78], w: [176, 58] }), { db: 1 }, ['Elbows pinned to your sides', 'Curl without swinging', 'Full stretch at the bottom']],
  ext: [W({ e: [164, 80], w: [184, 64] }), W({ e: [164, 80], w: [170, 108] }), { db: 1 }, ['Elbows fixed', 'Extend fully, squeeze the triceps', 'Slow on the way back']],
  calf: [W({}), Object.fromEntries(Object.entries(st).map(([k, v]) => [k, [v[0], v[1] - 10]])) as Pose, {}, ['Balls of the feet on the edge', 'Full stretch at the bottom', 'Rise as high as you can, pause']],
  crunch: [{ h: [78, 146], s: [98, 150], e: [90, 134], w: [84, 140], p: [160, 154], k: [190, 124], a: [220, 156] }, { h: [108, 112], s: [118, 126], e: [112, 108], w: [106, 114], p: [160, 154], k: [190, 124], a: [220, 156] }, {}, ['Lower back on the floor', 'Curl the ribs toward the pelvis', 'Exhale at the top']],
  bridge: [{ h: [84, 148], s: [100, 150], e: [120, 156], w: [140, 158], p: [156, 154], k: [188, 126], a: [206, 158] }, { h: [84, 148], s: [100, 150], e: [120, 156], w: [140, 158], p: [156, 122], k: [192, 122], a: [206, 158] }, {}, ['Feet flat, shins vertical at the top', 'Drive the hips up with the glutes', 'Pause one second at the top']],
  legext: [{ h: [160, 52], s: [160, 70], e: [168, 94], w: [176, 112], p: [162, 118], k: [196, 120], a: [198, 158] }, { h: [160, 52], s: [160, 70], e: [168, 94], w: [176, 112], p: [162, 118], k: [196, 120], a: [232, 116] }, { bench: [138, 120, 60, 8] }, ['Back against the pad', 'Move only at the knee', 'Control the return']],
  birddog: [{ h: [104, 104], s: [120, 112], e: [120, 136], w: [120, 158], p: [190, 112], k: [190, 158], a: [220, 158] }, { h: [104, 104], s: [120, 112], e: [96, 108], w: [72, 104], p: [190, 112], k: [220, 110], a: [252, 108] }, {}, ['Hands under shoulders, knees under hips', 'Reach the opposite arm and leg long', 'Keep the back flat, no rotation']],
} satisfies Record<string, Def>;
const def = (p: Pattern): Def => POSE[p];

const RULES: [RegExp, Pattern][] = [
  [/push-up|pushup|burpee/, 'pushup'], [/plank|hollow|taps/, 'plank'], [/pull-up|pulldown/, 'pull'], [/row/, 'row'],
  [/leg curl|leg extension/, 'legext'], [/calf/, 'calf'], [/lunge|split squat|bulgarian/, 'lunge'],
  [/squat|leg press|wall sit/, 'squat'], [/bench|press|pec deck/, 'press'], [/crunch/, 'crunch'], [/curl/, 'curl'],
  [/triceps|pushdown/, 'ext'], [/raise|fly/, 'raise'], [/deadlift|hyper/, 'hinge'], [/thrust|bridge/, 'bridge'], [/bird-dog/, 'birddog'],
];

/** Which movement an exercise looks like, from its name. Unknown names fall back to a squat. */
export function patternOf(name: string): Pattern {
  const n = name.toLowerCase();
  return RULES.find(([re]) => re.test(n))?.[1] ?? 'squat';
}

/** The three cues of a movement: setup, first phase, second phase. */
export const cuesOf = (p: Pattern): string[] => def(p)[3];

const MUS: Record<Pattern, [string, string][]> = {
  squat: [['p', 'k']], lunge: [['p', 'k']], hinge: [['p', 'k'], ['s', 'p']], press: [['s', 'e']], pushup: [['s', 'e']],
  plank: [['s', 'p']], row: [['s', 'e']], pull: [['s', 'e']], raise: [['s', 'e']], curl: [['e', 'w']], ext: [['e', 'w']],
  calf: [['k', 'a']], crunch: [['s', 'p']], bridge: [['p', 'k']], legext: [['k', 'a']], birddog: [['s', 'p']],
};

/** Phase 1 label and seconds, phase 2 label and seconds. */
export const TEMPO: Record<Pattern, [string, number, string, number]> = {
  squat: ['Lower, 3 s', 2.4, 'Drive up', 1], lunge: ['Lower, 3 s', 2.4, 'Push back up', 1], hinge: ['Hips back, 3 s', 2.4, 'Squeeze up', 1],
  press: ['Lower to chest, 3 s', 2.4, 'Press', 1], pushup: ['Lower, 3 s', 2.4, 'Push', 1], plank: ['Hold', 2, 'Keep holding', 2],
  row: ['Pull', 1, 'Lower slowly', 2.4], pull: ['Pull', 1, 'Lower slowly', 2.4], raise: ['Raise', 1, 'Lower slowly', 2.4],
  curl: ['Curl', 1, 'Lower slowly', 2.4], ext: ['Extend', 1, 'Return slowly', 2.4], calf: ['Rise', 1, 'Lower slowly', 2.4],
  crunch: ['Curl up', 1, 'Lower', 2], bridge: ['Hips up', 1, 'Lower', 2], legext: ['Extend', 1, 'Lower slowly', 2.4],
  birddog: ['Reach long', 1.5, 'Return', 1.5],
};

/** The most common mistake, per movement. */
export const AVOID: Record<Pattern, string> = {
  squat: 'Knees caving in or heels lifting. Knees follow the toes, the whole foot stays down.',
  lunge: 'Front knee caving in, or bouncing the back knee off the floor. Go down under control.',
  hinge: 'Rounding the lower back. If your back starts to round, that is the end of your range.',
  press: 'Bouncing the weight off the chest, or elbows flared out at 90°.',
  pushup: 'Hips sagging or piking up. Squeeze the glutes so the body moves as one block.',
  plank: 'Hips sagging or too high. Look at the floor, one line from head to heels.',
  row: 'Swinging the torso to move the weight. The torso stays still, only the arms move.',
  pull: 'Half reps and kicking the legs. Start every rep from a full hang.',
  raise: 'Swinging the weight or shrugging. Go lighter and lower slowly.',
  curl: 'Swinging the torso or letting the elbows drift forward.',
  ext: 'Elbows flaring out or moving. Only the forearms move.',
  calf: 'Bouncing at the bottom. Pause in the stretch, then rise.',
  crunch: 'Pulling on the neck. The ribs move toward the hips, the neck stays relaxed.',
  bridge: 'Arching the lower back at the top. The glutes lift the hips, not the back.',
  legext: 'Kicking the weight up and dropping it. Control both directions.',
  birddog: 'Rotating the hips or arching the back. Imagine a glass of water on your lower back.',
};

export interface Moment { t: number; lab: string; rep: number; f: number }

/** Where the figure is after `el` seconds: pose blend t (0..1), phase label, rep number and progress in the rep. */
export function tempoAt(p: Pattern, el: number): Moment {
  const [l1, d1, l2, d2] = TEMPO[p], P2 = 0.4, cyc = d1 + d2 + 2 * P2, x = el % cyc, rep = Math.floor(el / cyc) + 1;
  const e = (v: number) => (1 - Math.cos(v * Math.PI)) / 2, f = x / cyc;
  if (x < d1) return { t: e(x / d1), lab: l1, rep, f };
  if (x < d1 + P2) return { t: 1, lab: 'Pause', rep, f };
  if (x < d1 + P2 + d2) return { t: 1 - e((x - d1 - P2) / d2), lab: l2, rep, f };
  return { t: 0, lab: 'Pause', rep, f };
}

/** The cue to light for a phase: 0 = setup (pauses), 1 = first phase, 2 = second phase. */
export const cueOf = (p: Pattern, lab: string) => (lab === TEMPO[p][0] ? 1 : lab === TEMPO[p][2] ? 2 : 0);

const JOINTS = ['h', 's', 'e', 'w', 'p', 'k', 'a'] as const;
const f1 = (v: number) => v.toFixed(1);
const line = (c: string, w: number, ...pts: Pt[]) =>
  `<polyline points="${pts.map((q) => f1(q[0]) + ',' + f1(q[1])).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const off = (q: Pt, dx: number, dy: number): Pt => [q[0] + dx, q[1] + dy];

/** SVG markup (inside a 320×180 viewBox) for the figure at blend t. `full` adds the ghost start pose and the red muscle. */
export function figure(p: Pattern, t: number, ink = '#fff1dc', full = false): string {
  const [A, B, o] = def(p);
  const mid = '#8a8a88', far = '#5a5a58';
  const L = (k: string, tt: number): Pt => { const a = A[k]!, b = B[k]!; return [a[0] + (b[0] - a[0]) * tt, a[1] + (b[1] - a[1]) * tt]; };
  const J = (tt: number) => {
    const j: Pose = {};
    for (const k of JOINTS) j[k] = L(k, tt);
    if (A.k2) { j.k2 = L('k2', tt); j.a2 = L('a2', tt); }
    return j;
  };
  const body = (j: Pose, c: string, cf: string, hl: boolean) => {
    let g = line(cf, 8, off(j.s!, 7, -2), off(j.e!, 7, -2), off(j.w!, 7, -2));
    g += j.k2 ? line(cf, 9, j.p!, j.k2, j.a2!) : line(cf, 9, off(j.p!, 6, -2), off(j.k!, 6, -2), off(j.a!, 6, -2));
    g += line(c, 15, j.s!, j.p!) + line(c, 10, j.p!, j.k!, j.a!) + line(c, 9, j.s!, j.e!, j.w!);
    if (hl) for (const [a, b] of MUS[p]) {
      g += `<line x1="${f1(j[a]![0])}" y1="${f1(j[a]![1])}" x2="${f1(j[b]![0])}" y2="${f1(j[b]![1])}" stroke="#ff6b5b" stroke-width="${a === 's' && b === 'p' ? 11 : 7}" stroke-linecap="round" opacity=".9"/>`;
    }
    g += `<line x1="${f1(j.s![0])}" y1="${f1(j.s![1])}" x2="${f1(j.h![0])}" y2="${f1(j.h![1])}" stroke="${c}" stroke-width="7"/><circle cx="${f1(j.h![0])}" cy="${f1(j.h![1])}" r="12" fill="${c}"/>`;
    return g;
  };
  const j = J(t);
  let g = '<line x1="30" y1="165" x2="290" y2="165" stroke="#ffffff30" stroke-width="2"/>';
  if (o.bench) g += `<rect x="${o.bench[0]}" y="${o.bench[1]}" width="${o.bench[2]}" height="${o.bench[3]}" fill="#4a4a48"/><rect x="${o.bench[0] + o.bench[2] / 2 - 4}" y="${o.bench[1] + 8}" width="8" height="${165 - o.bench[1] - 8}" fill="#3a3a38"/>`;
  if (o.top) g += `<line x1="100" y1="20" x2="220" y2="20" stroke="${mid}" stroke-width="5"/>`;
  if (full) g += `<g opacity=".14">${body(J(0), '#fff', '#fff', false)}</g>`;
  g += body(j, ink, far, full);
  const w = j.w!;
  if (o.bar) g += `<line x1="${f1(w[0] - 6)}" y1="${f1(w[1])}" x2="${f1(w[0] + 12)}" y2="${f1(w[1])}" stroke="${mid}" stroke-width="4"/><rect x="${f1(w[0] - 4)}" y="${f1(w[1] - 18)}" width="9" height="36" rx="2" fill="${mid}"/><rect x="${f1(w[0] + 5)}" y="${f1(w[1] - 14)}" width="6" height="28" rx="2" fill="${far}"/>`;
  if (o.db) g += `<rect x="${f1(w[0] - 10)}" y="${f1(w[1] - 4)}" width="20" height="8" rx="2" fill="${mid}"/><rect x="${f1(w[0] - 12)}" y="${f1(w[1] - 7)}" width="5" height="14" rx="1" fill="${mid}"/><rect x="${f1(w[0] + 7)}" y="${f1(w[1] - 7)}" width="5" height="14" rx="1" fill="${mid}"/>`;
  return g;
}

/** The joint that travels the most: it shows the direction of the movement. */
function mover(p: Pattern): string {
  const [A, B] = def(p);
  let best = 'h', d = -1;
  for (const k of JOINTS) { const v = Math.hypot(B[k]![0] - A[k]![0], B[k]![1] - A[k]![1]); if (v > d) { d = v; best = k; } }
  return best;
}

/** A dashed track beside the moving joint, with an arrow for the current direction. */
export function guide(p: Pattern, t: number, lab: string): string {
  const [A, B] = def(p), k = mover(p), a = A[k]!, b = B[k]!, T = TEMPO[p];
  const cur: Pt = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len, js = [...Object.values(A), ...Object.values(B)];
  const cx = js.reduce((v, q) => v + q[0], 0) / js.length, cy = js.reduce((v, q) => v + q[1], 0) / js.length;
  const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], sg = ((m[0] - cx) * -uy + (m[1] - cy) * ux) >= 0 ? 1 : -1;
  const nx = -uy * 30 * sg, ny = ux * 30 * sg;
  let g = `<polyline points="${f1(a[0] + nx)},${f1(a[1] + ny)} ${f1(b[0] + nx)},${f1(b[1] + ny)}" stroke="#ffffff55" stroke-width="2" stroke-dasharray="3 4" fill="none"/>`;
  g += `<circle cx="${f1(a[0] + nx)}" cy="${f1(a[1] + ny)}" r="3.5" fill="none" stroke="#ffffffaa" stroke-width="1.5"/><circle cx="${f1(b[0] + nx)}" cy="${f1(b[1] + ny)}" r="3.5" fill="#ffffffaa"/>`;
  const dir = lab === T[0] ? 1 : lab === T[2] ? -1 : 0;
  if (dir) {
    const sx = cur[0] + nx, sy = cur[1] + ny, ex = sx + ux * dir * 22, ey = sy + uy * dir * 22, hx = ux * dir, hy = uy * dir;
    g += `<line x1="${f1(sx)}" y1="${f1(sy)}" x2="${f1(ex)}" y2="${f1(ey)}" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/><polygon points="${f1(ex + hx * 8)},${f1(ey + hy * 8)} ${f1(ex - hy * 6)},${f1(ey + hx * 6)} ${f1(ex + hy * 6)},${f1(ey - hx * 6)}" fill="#fff"/>`;
  }
  return g;
}
