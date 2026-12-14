// Owned by platform. The Grind: a rock causeway over lava, up to the foot of the stairs (art pack v3: dark rock, lava,
// ash). The same engine as Pre-prep: only this file differs. The sky gradient and the column shapes are generated.
import { smooth, type WorldConfig } from './config';

const LAVA_Y = -1.25;
const GYM: [number, number] = [-1.7, -6.4]; // the platform's centre, on the trail's second bend

export const GRIND: WorldConfig = {
  id: 'grind', version: 1, art: '/world-lab/grind/',
  route: [[-0.4, 12], [0.4, 8], [1.9, 4.6], [2.3, 1], [0.8, -2.4], [-1.4, -5], [-2.2, -8.2], [-0.8, -11.2], [1.2, -13.6], [1.6, -16.4]],
  halfWidth: 0.95,
  anchors: [{ name: 'ash gate', at: 0 }, { name: 'first bend', at: 0.35 }, { name: 'lava crossing', at: 0.7 }, { name: 'foot of the stairs', at: 1 }],
  height(x, z, d) {
    const climb = smooth(12, -18, z) * 1.6; // the causeway climbs towards the stairs
    const plateau = 1 - smooth(3.6, 5.6, Math.hypot(x - GYM[0], z - GYM[1])); // the rock platform where he trains
    const causeway = Math.max(plateau, 1 - smooth(1.3, 3.4, d)); // 1 on the trail and the platform, 0 away from them
    // away from the trail the ground is islands of rock: some rise above the lava, most sit under it
    const islands = Math.sin(x * 0.42 + 0.7) * Math.cos(z * 0.37 + 1.1) * 2.3 + Math.sin(x * 0.95 - z * 0.6) * 0.7;
    const wild = Math.max(LAVA_Y - 1.2, islands - 1.7) + smooth(12, 30, Math.abs(x)) * 4 + smooth(-19, -30, z) * 5; // walls close the horizon
    return climb * causeway + wild * (1 - causeway);
  },
  terrain: { map: 'dark-rock-32.png', path: ['#ffffff', '#f0e2d6'], land: ['#a89aa0', '#8d8087'], far: '#6a5358', farFrom: -24, glow: 0.55 },
  stone: { map: 'dark-rock-32.png', cap: '#2a2026' },
  sky: { gradient: [[0, '#160b12'], [0.4, '#38141a'], [0.62, '#8a2e16'], [0.74, '#e0661e'], [0.8, '#ffb04a'], [1, '#3c1a1a']] },
  ridges: [],
  bands: [
    { name: 'smoke-far', file: '/world-lab/preprep/cloud-band-512x112.png', z: -60, y: 9, w: 300, h: 34, rep: 2, opacity: 0.55, speed: 0.006, order: -12, color: '#4a3036' },
    { name: 'smoke-mid', file: '/world-lab/preprep/mist-band-512x112.png', z: -28, y: 3, w: 160, h: 16, rep: 2.5, opacity: 0.5, speed: 0.014, order: -6, color: '#6a4a4a', lite: true },
    { name: 'ash-far', file: 'ash-embers-rgba-512x112.png', z: -22, y: 5, w: 90, h: 20, rep: 2, opacity: 0.9, speed: 0.03, order: -4, additive: true },
    { name: 'ash-near', file: 'ash-embers-rgba-512x112.png', z: -6, y: 2.6, w: 44, h: 9.6, rep: 1.5, opacity: 0.95, speed: 0.07, order: 5, additive: true, near: true }, // drifts BETWEEN the columns
    { name: 'ash-front', file: 'ash-embers-rgba-512x112.png', z: 5, y: 3, w: 36, h: 8, rep: 1.2, opacity: 0.8, speed: 0.1, order: 6, additive: true, near: true, lite: true },
  ],
  pillars: [
    { name: 'gate stone', x: -3.2, z: 9.4, w: 1.2, h: 3.4, d: 1.2 },
    { name: 'gate stone 2', x: 2.6, z: 10.2, w: 1.0, h: 2.2, d: 1.0 },
    { name: 'marker', x: 4.4, z: -1.2, w: 0.7, h: 2.6, d: 0.7 },
  ],
  flats: [],
  // the mini gym on the platform: a rack with a loaded bar, a bench, dumbbells and plates on the rock
  barbells: [
    { x: GYM[0] - 2.6, z: GYM[1] - 1.2, len: 2.6, rot: 0.5, plates: 4, rack: true }, { x: GYM[0] + 2.7, z: GYM[1] + 1.6, len: 2.2, rot: -0.7, plates: 3 },
    { x: GYM[0] + 2.4, z: GYM[1] - 2.0, len: 0.6, rot: 0.3, plates: 1 }, { x: GYM[0] + 2.9, z: GYM[1] - 1.5, len: 0.6, rot: 1.2, plates: 1 }, { x: GYM[0] - 2.2, z: GYM[1] + 2.4, len: 0.6, rot: -0.4, plates: 1 },
  ],
  blocks: [
    { x: GYM[0] + 2.2, z: GYM[1] - 3.0, y: 0.42, w: 0.7, h: 0.14, d: 2.0, iron: true, rot: 0.9 }, { x: GYM[0] + 2.2, z: GYM[1] - 3.0, y: 0, w: 0.5, h: 0.42, d: 1.4, iron: true, rot: 0.9 }, // a bench
    { x: GYM[0] - 3.0, z: GYM[1] + 1.0, y: 0, w: 0.7, h: 0.7, d: 0.7, iron: true, rot: 0.3 }, { x: GYM[0] - 3.3, z: GYM[1] + 0.2, y: 0, w: 0.5, h: 0.45, d: 0.5, iron: true }, // a plyo box and a kettlebell-sized weight
  ],
  columns: { count: 150, seed: 71, above: LAVA_Y + 0.15, clear: 6.4, tall: 2.6 }, // well clear of the trail and the platform
  clear: 6,
  lava: { y: LAVA_Y, map: 'lava-scroll-64.png', speed: [0.012, 0.03] },
  stairs: { count: 9, rise: 0.42, run: 0.8, width: 3.2 },
  cairn: { x: 0.9, z: -8.6 },
  tufts: { grass: [], reeds: [], grassEach: 0, reedEach: 0 },
  rocks: { count: 30, color: '#3a3238' },
  // lit from below by the lava: a dark sky, a hot ground bounce
  light: { sky: '#5a4650', ground: '#ff7a2e', hemi: 3.2, sun: '#ff9a5a', sunPower: 1.4, sunFrom: [30, 10, -60], fill: '#6a5a78', fillPower: 1.6, athlete: '#ffd9c2' },
  wind: 0.8,
  fog: { color: '#3c1a1a', near: 18, far: 84 },
  // the grind: he is on his platform over the lava, curling a bar. The camera starts far behind, comes in with the scroll, and ends over his head on the lava field and the stairs.
  travel: 'spot', spot: 0.61, rest: 'curls',
  camera: { up: 3.7, aim: 1.5, far: { back: 14, up: 5 }, summit: { up: 3.4, back: 2.4, aim: 3.5, lift: 0.5 } },
  poster: '/world-lab/grind/still.webp',
};
