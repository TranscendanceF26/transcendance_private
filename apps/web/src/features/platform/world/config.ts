// Owned by platform. A world as DATA: units, route, anchors, ground, art, weather, light. The stage (stage.ts) reads
// only this, so a world is a config, not an engine. Version it like the brief's scene.json.
//
// Coordinate system: metres, +Y up, the athlete walks towards −Z. Ground height comes from `height()` and nowhere else:
// the terrain mesh, the athlete's feet, the props and the debug view all sample the same function.

export interface Pillar { name: string; x: number; z: number; w: number; h: number; d: number; cap?: boolean; rot?: number; /** Plain wood instead of the stone tile. */ wood?: boolean }
/** A painted, flat ruin standing on the ground (transparent PNG). `size` is its width in metres; `base` px sit below the ground line. */
export interface Flat { name: string; file: string; x: number; z: number; size: number; px: [number, number]; base?: number; rot?: number; /** Raised above the ground (m). */ y?: number;
  /** Self-lit and out of the fog (a landmark at night). */ glow?: boolean; /** Light in its opening: a mask image with the same size and pivot, drawn just behind it in this colour. */ light?: { file: string; color: string } }
export interface Ridge { /** Tint (night mountains). */ color?: string; name: string; file: string; z: number; top: number; tileW: number; tiles: number; show: number; order: number }
export interface Band { name: string; file: string; z: number; y: number; w: number; h: number; rep: number; opacity: number; speed: number; order: number; color?: string;
  /** Fades as the camera reaches it (a bank the trail walks through). */ near?: boolean; /** Glows (embers). */ additive?: boolean; /** Also scrolls downward at this speed, tiling in Y (falling petals). */ fall?: number; /** Tiles this many times in Y (with `fall`). */ repY?: number; /** Not drawn in Lite. */ lite?: boolean }

export interface WorldConfig {
  id: string; version: number;
  /** Folder of this world's art under public/. A file starting with "/" is taken as is. */
  art: string;
  /** Route centreline control points [x, z], near → far. The stage smooths them and measures arc length. */
  route: [number, number][];
  /** Half width of the walkable ribbon around the centreline. */
  halfWidth: number;
  /** Named stops along the route, as a fraction of its length. The last one is where the athlete settles. */
  anchors: { name: string; at: number }[];
  /** The one ground function of the world. `d` is the distance to the route centreline. */
  height(x: number, z: number, d: number): number;
  terrain: { map: string; path: [string, string]; land: [string, string]; far: string; farFrom: number; /** The ground tile's size in px (default 64). */ tilePx?: number; /** Self-lit share of the ground texture (a dark tile under a dark sky). */ glow?: number };
  stone: { map: string; cap: string; /** Tints the stone tile (sandstone, for instance). */ tint?: string };
  sky: { file: string; w: number; h: number; x: number; y: number; /** Show only this lower share of it (0 → 1). */ show?: number } | { gradient: [number, string][] };
  ridges: Ridge[];
  bands: Band[];
  pillars: Pillar[];
  flats: Flat[];
  /** The flat ruin the trail goes through: the camera ducks to look through it. */
  gate?: string;
  /** Basalt-like columns scattered off the trail (one instanced mesh). */
  columns?: { count: number; seed: number; above: number; /** Kept clear around the trail (m). */ clear: number; /** Tallest column (m). */ tall: number };
  /** A flat, glowing, scrolling surface (lava) at height y. */
  lava?: { y: number; map: string; speed: [number, number] };
  /** Flights of real steps ON the route (the athlete climbs them): each flight starts at z0 and has n steps towards −Z. `height()` must use the same numbers (see flightY). */
  flights?: { list: { z0: number; n: number }[]; run: number; rise: number; width: number };
  /** Plain stone blocks (lintels, roofs): centre x / z, bottom y above the ground there, size. */
  blocks?: { x: number; z: number; y: number; w: number; h: number; d: number; wood?: boolean; /** Dark iron. */ iron?: boolean; /** Pale carved stone (a statue). */ pale?: boolean; rot?: number; /** A plain colour instead of stone; `glow` makes it self-lit (lights, flames, gold). */ color?: string; glow?: boolean }[];
  /** Still water at height y (a generated tile, slowly drifting), with the low sun's glitter trail on it at x. */
  water?: { y: number; colors: [string, string, string]; /** A painted tile instead of the generated one. */ map?: string; glitter?: { x: number; width: number; color: string } };
  /** The colour of plain wood (fence posts, decks, trunks). */
  wood?: string;
  /** Fire bowls on stone posts: a flickering flame, its halo and (the first three, in Full) a warm light on what is near. */
  braziers?: { x: number; z: number; h: number }[];
  /** Barbells on racks: centre, bar length, rotation around Y, and how many plates a side. */
  barbells?: { x: number; z: number; len: number; rot?: number; plates: number; rack?: boolean }[];
  /** A flat, endless floor far below (a sea of clouds): its height and colour. */
  floor?: { y: number; color: string };
  /** Kept clear of grass and rocks around the route (m). Default: just the trail. */
  clear?: number;
  /** Camera: how high above the athlete it rides, and how far above the athlete's feet it aims. */
  camera?: { up: number; aim: number;
    /** With travel 'spot': where the camera starts, far behind the athlete (m back, m up). */
    far?: { back: number; up: number };
    /** Extra drop of the aim on arrival (m), so the athlete stands clear above the quest board. */
    low?: number;
    /** On arrival, keep the camera level and slide the picture up instead (0 → 1 of the half height): the athlete and what stands behind it both stay above the quest board. */
    lift?: number;
    /** How far behind the athlete the camera ends on arrival (m): further back fits more of what stands ahead. */
    arriveBack?: number;
    /** The summit shot, reached progressively along the whole route: the camera closes in on the athlete as it advances and ends just over its head (`up` above its feet, `back` behind), looking out (`aim` above its feet, far ahead) at the whole view. `lift` shifts the picture up (0 → 1 of the half height), so the athlete and the horizon sit above the quest board. */
    summit?: { up: number; back: number; aim: number; lift: number } };
  /** Stone platforms across the route that the athlete jumps onto and off again (a gate's plinth): centre, size, height (m). The stage builds the block; `lead` is how far before its front face the jump starts. */
  platforms?: { x: number; z: number; w: number; d: number; h: number; lead: number }[];
  /** Top speed on foot, m/s (default 3.3: a walk; 6 and more reads as a run). */
  speed?: number;
  /** False: the athlete never does the "looks up the trail" idle (a profile glance). */
  glance?: boolean;
  /** Steps climbing away from the end of the route. */
  stairs?: { count: number; rise: number; run: number; width: number };
  banner?: { file: string; x: number; y: number; z: number };
  cairn: { x: number; z: number };
  tufts: { grass: string[]; reeds: string[]; grassEach: number; reedEach: number };
  rocks: { count: number; color: string };
  light: { sky: string; ground: string; hemi: number; sun: string; sunPower: number; sunFrom: [number, number, number]; fill: string; fillPower: number; athlete: string };
  wind: number;
  fog: { color: string; near: number; far: number };
  /** What the athlete does when it has stopped: stand (idle), or sets of push-ups. */
  rest: 'stand' | 'pushups' | 'burpees' | 'curls';
  /** At the end of the route the athlete celebrates for good: it hops with both arms up. */
  triumph?: boolean;
  /** A party: the athlete celebrates whenever it is not moving, anywhere on the route. */
  party?: boolean;
  /** The muscular athlete (the sheet's strong walk and cheer), and how much bigger it is drawn. */
  strong?: boolean; athleteScale?: number;
  /** Seen from behind, the athlete runs (the painted run) instead of walking. */
  run?: boolean;
  /** At rest the athlete faces us and flexes (the muscular celebration) instead of hopping. */
  flex?: boolean;
  /** Guests standing in the scene: a 4-cel loop each (file, per-cel ms), started `delay` seconds apart so they do not move together. */
  guests?: { file: string; x: number; z: number; ms: number[]; delay: number }[];
  /** Castle towers standing round the scene: a golden shaft rising from far below to `top` (m), a blue cone spire and a flag. */
  spires?: { x: number; z: number; w: number; top: number; cone: number }[];
  /** Fireworks bursting in the sky ahead: one burst colour each. */
  fireworks?: string[];
  /** Stars in the sky. */
  stars?: number;
  /** A golden castle with blue spires, glowing (a generated pixel relief): where it stands and how tall it is (m). */
  castle?: { x: number; z: number; h: number };
  /** How the athlete travels: walking with the scroll (default), or one forward roll: the first scroll sends it the whole route in one go, and it stays at the end. */
  travel?: 'walk' | 'roll' | 'dive' | 'spot';
  /** With travel 'spot': the athlete stays at this fraction of the route (default 1, the end) and works there; the scroll moves only the camera, from `camera.far` to `camera.summit`. */
  spot?: number;
  /** With travel 'dive' (needs `water`): the athlete hops for joy when idle, runs with the scroll, and at the end of the route jumps this far (m) into the water. It then stays there, only its head above the surface. */
  dive?: { distance: number };
  /** A carved plaque of an athlete flexing, set in a wall and lit by the fires: where, how tall (m), its image and size in px. */
  statue?: { x: number; z: number; h: number; y?: number; file: string; px: [number, number] };
  /** A big sun disc in the sky (banded, generated): where it sits relative to the camera's opening view, and its size (m at 290 m). */
  sunDisc?: { x: number; y: number; size: number; colors: [string, string, string] };
  /** The athlete walks with two tall staffs: a painted walk, staffs and hands included. */
  staffs?: boolean;
  /** The still: the whole experience without motion, and the placeholder while the live scene loads. */
  poster: string;
}

export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The height of a stairway made of flights (going towards −Z): flat before a flight, one rise per run inside it, flat after. */
export function flightY(z: number, f: NonNullable<WorldConfig['flights']>) {
  let y = 0;
  for (const fl of f.list) y += f.rise * Math.min(fl.n, Math.max(0, Math.ceil((fl.z0 - z) / f.run)));
  return y;
}
