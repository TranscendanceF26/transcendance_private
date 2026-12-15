// Owned by plan. The seven worlds of Quest Mode: one scene per phase. Ported as is from the prototype's src/worlds.js.
// Coordinates are in the art's own pixels: path = [x, y of the feet, sprite scale] from the start of the trail to the
// arrival point (the foot of the stairs, where Today's quests sit). ambient = what the canvas draws on top.
export type WorldId = 'preprep' | 'grind' | 'reverse' | 'stepzero' | 'leanbulk' | 'reset' | 'disney';
export type Point = [number, number, number];
export interface Zone { x0: number; x1: number; y0: number; y1: number }
export interface Band { y0: number; y1: number; a: number }
export interface Ambient {
  /** Ember sources: [x, y, half width, half height]. */
  embers?: [number, number, number, number][];
  lava?: boolean;
  mist?: Band; clouds?: Band; petals?: Zone; sand?: Band; spark?: Zone; glint?: Zone;
  /** Glow discs: [x, y, radius, colour]. */
  glow?: [number, number, number, string][];
  /** A sun that breathes: [x, y, radius]. */
  sunpulse?: [number, number, number];
}
export interface World {
  id: WorldId; n: string; idx: number; title: string; tag: string;
  /** The art's pixel size (the camera cover-fits it). */
  w: number; h: number;
  path: Point[]; stairs: Point[]; ambient: Ambient; haze: string;
}

export const WORLDS: Record<WorldId, World> = {
  // The golden Pre-prep (art pack v3). The 2D scene below is the fallback of the live world (features/platform/world).
  preprep: { id: 'preprep', n: 'Pre-prep', idx: 1, title: 'PRE-PREP', tag: 'Find your footing before the climb.', w: 1024, h: 576,
    path: [[400, 572, 1.1], [520, 535, 1.04], [640, 505, 0.98], [760, 480, 0.92], [860, 462, 0.86], [940, 450, 0.8]], stairs: [[940, 450, 0.8], [985, 444, 0.76], [1020, 440, 0.72]],
    ambient: { mist: { y0: 300, y1: 576, a: 0.4 }, glow: [[145, 103, 90, 'rgba(255,220,170,.22)']] }, haze: 'rgba(120,90,80,.12)' },
  grind: { id: 'grind', n: 'The Grind', idx: 2, title: 'THE GRIND', tag: 'Through the fire, one day at a time.', w: 1024, h: 633,
    path: [[482, 618, 1.14], [525, 565, 1.1], [585, 505, 1.06], [598, 462, 1.03], [560, 425, 1.0], [500, 392, 0.98], [430, 365, 0.96], [372, 332, 0.94], [352, 308, 0.93], [400, 295, 0.9], [465, 282, 0.87], [540, 262, 0.83], [610, 248, 0.79], [650, 225, 0.76], [625, 195, 0.73], [600, 172, 0.71], [640, 156, 0.69], [700, 146, 0.66], [740, 128, 0.63]],
    stairs: [[740, 128, 0.63], [765, 105, 0.6], [790, 82, 0.57], [812, 66, 0.55]],
    ambient: { embers: [[250, 105, 110, 40], [430, 215, 130, 45], [700, 215, 50, 45], [760, 305, 40, 30], [930, 120, 40, 120], [640, 60, 70, 30], [130, 180, 80, 40]], lava: true, mist: { y0: 392, y1: 633, a: 0.7 },
      glow: [[250, 105, 110, 'rgba(255,122,42,.4)'], [430, 215, 130, 'rgba(255,122,42,.4)'], [700, 215, 60, 'rgba(255,122,42,.4)'], [930, 160, 60, 'rgba(255,122,42,.4)']] }, haze: 'rgba(20,13,32,.5)' },
  reverse: { id: 'reverse', n: 'Reverse Diet', idx: 3, title: 'REVERSE DIET', tag: 'The climb back toward the light.', w: 580, h: 326,
    path: [[330, 322, 1.1], [305, 290, 1.05], [290, 258, 1.0], [300, 226, 0.95], [322, 196, 0.9], [352, 170, 0.84], [386, 148, 0.78], [420, 128, 0.72], [452, 110, 0.66], [484, 92, 0.6]], stairs: [[484, 92, 0.6], [500, 80, 0.57], [512, 70, 0.55]],
    ambient: { clouds: { y0: 110, y1: 326, a: 0.45 }, glow: [[478, 70, 120, 'rgba(255,200,120,.22)']], sunpulse: [478, 70, 160] }, haze: 'rgba(120,70,30,.12)' },
  stepzero: { id: 'stepzero', n: 'Step Zero', idx: 4, title: 'STEP ZERO', tag: 'Hold your balance. Choose what comes next.', w: 580, h: 326,
    path: [[30, 322, 1.1], [70, 306, 1.06], [108, 292, 1.02], [140, 282, 1.0], [172, 276, 0.98], [206, 278, 0.97], [236, 284, 0.96]], stairs: [[236, 284, 0.96], [262, 292, 0.95], [290, 300, 0.94]],
    ambient: { petals: { x0: 0, x1: 220, y0: 0, y1: 120 }, glint: { x0: 350, x1: 520, y0: 200, y1: 300 }, glow: [[400, 120, 80, 'rgba(255,220,160,.16)']] }, haze: 'rgba(40,70,110,.08)' },
  leanbulk: { id: 'leanbulk', n: 'Lean Bulk', idx: 5, title: 'LEAN BULK', tag: 'Build the engine. Fuel it well.', w: 580, h: 360,
    path: [[372, 358, 1.0], [362, 330, 0.97], [356, 302, 0.94], [366, 276, 0.9], [382, 252, 0.86]], stairs: [[382, 252, 0.86], [394, 236, 0.84]],
    ambient: { embers: [[258, 240, 14, 10], [478, 210, 12, 10], [170, 96, 10, 8], [336, 66, 10, 8]], glow: [[258, 232, 60, 'rgba(255,150,60,.35)'], [478, 206, 50, 'rgba(255,150,60,.35)'], [170, 92, 40, 'rgba(255,150,60,.3)'], [336, 64, 40, 'rgba(255,150,60,.3)'], [434, 76, 80, 'rgba(255,190,110,.18)']], clouds: { y0: 280, y1: 360, a: 0.35 } }, haze: 'rgba(40,20,10,.18)' },
  reset: { id: 'reset', n: 'Reset', idx: 6, title: 'RESET', tag: 'A short block, on purpose. The desert is temporary.', w: 580, h: 326,
    path: [[40, 322, 1.1], [80, 300, 1.05], [122, 276, 1.0], [160, 258, 0.96], [200, 250, 0.92], [250, 244, 0.87], [300, 232, 0.82], [350, 220, 0.76], [400, 206, 0.7]], stairs: [[400, 206, 0.7], [430, 196, 0.66], [460, 186, 0.62]],
    ambient: { sand: { y0: 150, y1: 326, a: 1 }, glow: [[412, 96, 140, 'rgba(255,170,90,.2)']], sunpulse: [412, 96, 200] }, haze: 'rgba(120,60,20,.1)' },
  disney: { id: 'disney', n: 'Disneyland', idx: 7, title: 'DISNEYLAND', tag: 'Look how far you have come.', w: 580, h: 360,
    path: [[470, 356, 1.0], [446, 324, 0.96], [416, 290, 0.9], [386, 258, 0.84], [356, 226, 0.78], [334, 196, 0.72], [318, 168, 0.66], [306, 140, 0.6], [302, 122, 0.56]], stairs: [[302, 122, 0.56], [300, 110, 0.54]],
    ambient: { clouds: { y0: 120, y1: 360, a: 0.4 }, spark: { x0: 220, x1: 390, y0: 0, y1: 120 }, glow: [[300, 60, 160, 'rgba(255,230,170,.25)'], [380, 230, 40, 'rgba(255,150,60,.3)'], [430, 290, 40, 'rgba(255,150,60,.3)']], sunpulse: [300, 60, 200] }, haze: 'rgba(60,20,70,.14)' },
};
export const WORLD_ORDER: WorldId[] = ['preprep', 'grind', 'reverse', 'stepzero', 'leanbulk', 'reset', 'disney'];

/** Engine phase → world (CLAUDE.md B.6). deficit_up is The Grind again, "climbing back". */
export const PHASE_WORLD: Record<string, WorldId> = {
  pre_prep: 'preprep', deficit_down: 'grind', deficit_up: 'grind', reverse: 'reverse', step_zero: 'stepzero', lean_bulk: 'leanbulk', reset: 'reset',
};
export const worldOf = (phase: string | null | undefined): WorldId => (phase && PHASE_WORLD[phase]) || 'preprep';
/**
 * The world the user is in now. Like `worldOf`, except one case: the reverse diet that closes a reset is Disneyland. The
 * coach's guide ends Reset with the user back at their preferred body composition, then the long-term cycle of lean bulks
 * and resets: reaching that point is the destination. The next phase (a lean bulk) takes its own world again.
 */
export function currentWorld(phase: string | null | undefined, journey: readonly { phase: string; to: string | null }[] = []): WorldId {
  if (phase === 'reverse') {
    const lived = journey.filter((h) => h.to !== null); // closed phases, in order; the open one is `phase`
    if (lived[lived.length - 1]?.phase === 'reset') return 'disney';
  }
  return worldOf(phase);
}

/** Art paths (apps/web/public/quest/, PR 1). Previews load on demand when a tile is tapped. */
export const worldArt = (id: WorldId) => `/quest/worlds/${id}.webp`;
export const worldPreview = (id: WorldId) => `/quest/worlds/${id}-preview.webp`;
export const LAVA_MASK = '/quest/worlds/grind-lava-mask.png';
// foot: the sheet's feet are on the frame's last row (row 47), so the ground line is y = 48 (44 drew the athlete 4 px into the ground).
export const SPRITE = { src: '/quest/athlete/athlete-sheet.png', fw: 32, fh: 48, foot: 48,
  anim: { walk: [0, 1, 2, 3, 4, 5, 6, 7], idle: [8, 9, 10, 11, 12, 13, 14, 15], cheer: [16, 17], walk_strong: [18, 19, 20, 21, 22, 23, 24, 25], cheer_strong: [26, 27], squat: [28, 29, 30, 31, 32, 33, 34, 35] } };
