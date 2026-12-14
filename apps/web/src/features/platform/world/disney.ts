// Owned by platform. Disneyland: "Look how far you have come." The final destination, and it is a party: the rooftop
// terrace of the golden castle, above the clouds at night, with the castle's blue spires all round, a red carpet, string
// lights, confetti, fireworks, and a banquet table at the end (caviar, gold goblets, champagne, a cake, candles). The
// athlete is the muscular one, drawn bigger, and it celebrates whenever it stands still.
// Art: the repo's cloud bands, ridge strip and athlete sheet. Everything else is generated shapes.
import type { WorldConfig } from './config';

type Block = NonNullable<WorldConfig['blocks']>[number];
const GOLD = '#f2c14e', BULBS = ['#ffd866', '#ff7aa8', '#7ec8ff', '#9af0a0'];

// the parapet: a low golden wall with merlons, down both sides and across the far end (open in the middle, for the view)
const parapet: Block[] = [];
for (const x of [-8.6, 8.6]) { parapet.push({ x, z: -5, y: 0, w: 0.7, h: 1.0, d: 34 }); for (let z = -21; z <= 11; z += 2) parapet.push({ x, z, y: 1.0, w: 0.7, h: 0.5, d: 0.9 }); }
for (const x of [-6, 6]) { parapet.push({ x, z: -22, y: 0, w: 5.2, h: 1.0, d: 0.7 }); for (let k = -2; k <= 2; k += 2) parapet.push({ x: x + k, z: -22, y: 1.0, w: 0.9, h: 0.5, d: 0.7 }); }
// string lights: five garlands across the terrace, sagging in the middle, bulbs of four colours
const lights: Block[] = [];
for (const z of [8, 2, -4, -10, -16]) {
  for (const x of [-8.2, 8.2]) lights.push({ x, z, y: 1.0, w: 0.16, h: 4.2, d: 0.16, color: '#4a3010' }); // posts
  for (let i = 0; i <= 14; i++) { const u = i / 14, x = -8.2 + 16.4 * u; lights.push({ x, z, y: 5.1 - Math.sin(u * Math.PI) * 1.3, w: 0.2, h: 0.2, d: 0.2, color: BULBS[(i + Math.abs(z)) % 4]!, glow: true }); }
}
// the banquet is one painted table (192 × 64 px, pivot (96, 62)); its candles are painted unlit, and lit here on their wicks
const TZ = -17.2, WICKS = [[67, 11], [76, 10], [116, 8], [124, 11], [95, 10], [98, 9], [101, 10]];
const candles: Block[] = WICKS.map(([sx, sy]) => ({ x: (sx! - 96) / 24, z: TZ + 0.04, y: (62 - sy!) / 24, w: 0.07, h: 0.11, d: 0.02, color: '#ffd070', glow: true }));
const GUEST = (n: number) => `/world-lab/worlds/sprites/guest-0${n}.png`, TOAST = [135, 142, 157, 144], DANCE = [112, 108, 112, 108];

export const DISNEY: WorldConfig = {
  id: 'disney', version: 2, art: '/world-lab/grind/',
  route: [[0, 10], [0, 4], [0, -2], [0, -8], [0, -13.6]], // down the red carpet to the banquet
  halfWidth: 0.95,
  anchors: [{ name: 'the rooftop door', at: 0 }, { name: 'under the lights', at: 0.45 }, { name: 'the banquet', at: 1 }],
  height(x, z) { return Math.abs(x) < 9.2 && z > -22.6 && z < 14 ? 0 : -40; }, // a flat terrace, and a long way down
  terrain: { map: '/world-lab/worlds/tiles/disneyland-golden-stone-32.png', tilePx: 32, path: ['#ffffff', '#fff6e0'], land: ['#fff2d0', '#f6e6bc'], far: '#5a4a7a', farFrom: -60, glow: 0.35 },
  stone: { map: '/world-lab/worlds/tiles/disneyland-golden-stone-32.png', cap: '#e8c060' }, // golden stone
  sky: { file: '/world-lab/worlds/skies/disneyland-night-256.png', w: 320, h: 170, x: 0, y: 70, show: 0.6 },
  sunDisc: { x: -78, y: 46, size: 34, colors: ['#fffbe6', '#f2ecc8', '#c8c4e8'] }, // the moon
  fireworks: ['#ffd866', '#ff7aa8', '#7ec8ff', '#ffffff', '#9af0a0'],
  ridges: [{ name: 'night-peaks', file: '/world-lab/preprep/ridge-far-snow-512x128.png', z: -270, top: 30, tileW: 420, tiles: 2, show: 0.7, order: -18, color: '#7a78c0' }],
  bands: [
    { name: 'clouds-dusk', file: '/world-lab/preprep/cloud-band-512x112.png', z: -250, y: 34, w: 760, h: 56, rep: 2, opacity: 0.8, speed: 0.004, order: -16, color: '#b85a8a' },
    { name: 'sea-far', file: '/world-lab/preprep/cloud-band-512x112.png', z: -170, y: -4, w: 600, h: 44, rep: 2.5, opacity: 0.95, speed: 0.006, order: -12, color: '#cdbcf4' },
    { name: 'sea-near', file: '/world-lab/preprep/mist-band-512x112.png', z: -70, y: -9, w: 340, h: 30, rep: 3, opacity: 0.95, speed: 0.014, order: -8, color: '#e0d4ff' },
    { name: 'confetti-pink', file: 'ash-embers-rgba-512x112.png', z: -3, y: 3.4, w: 30, h: 11, rep: 1.2, repY: 2, opacity: 1, speed: 0.03, fall: 0.09, order: 5, color: '#ff8ab8', near: true },
    { name: 'confetti-gold', file: 'ash-embers-rgba-512x112.png', z: -9, y: 3.6, w: 34, h: 12, rep: 1.5, repY: 2, opacity: 1, speed: 0.02, fall: 0.07, order: 5, color: '#ffe07a', near: true },
    { name: 'confetti-blue', file: 'ash-embers-rgba-512x112.png', z: -14.5, y: 3.6, w: 36, h: 12, rep: 1.7, repY: 2, opacity: 1, speed: 0.025, fall: 0.08, order: 5, color: '#8ad0ff', near: true, lite: true },
  ],
  pillars: [],
  blocks: [
    { x: 0, z: -1.6, y: 0, w: 2.4, h: 0.04, d: 25, color: '#b8283c' }, { x: -1.25, z: -1.6, y: 0, w: 0.1, h: 0.05, d: 25, color: GOLD, glow: true }, { x: 1.25, z: -1.6, y: 0, w: 0.1, h: 0.05, d: 25, color: GOLD, glow: true }, // the red carpet, gold-edged
    ...parapet, ...lights, ...candles,
  ],
  flats: [{ name: 'banquet', file: '/world-lab/worlds/landmarks/disneyland-banquet.png', x: 0, z: TZ, size: 8, px: [192, 64], base: 2, glow: true }],
  // 01 and 03 raise a glass, 02 and 04 dance; each starts on its own beat
  guests: [{ file: GUEST(1), x: -3.3, z: -15.3, ms: TOAST, delay: 0 }, { file: GUEST(2), x: -4.9, z: -13.6, ms: DANCE, delay: 0.21 }, { file: GUEST(3), x: 2.3, z: -15.5, ms: TOAST, delay: 0.33 }, { file: GUEST(4), x: 5.6, z: -15.1, ms: DANCE, delay: 0.1 }],
  // the castle rises all round: its keep and towers
  spires: [
    { x: -24, z: -36, w: 8, top: 15, cone: 12 }, { x: 24, z: -38, w: 7, top: 12, cone: 11 }, { x: -15, z: -29, w: 4, top: 8, cone: 8 }, { x: 15.5, z: -29, w: 4, top: 7, cone: 8 }, // the keep and its towers stand to the sides: the middle is open on the view
    { x: -12.5, z: -20, w: 3.6, top: 6.5, cone: 6 }, { x: 12.5, z: -20, w: 3.6, top: 6.5, cone: 6 },
    { x: -12.5, z: -4, w: 3.2, top: 4.5, cone: 5 }, { x: 12.5, z: -4, w: 3.2, top: 4.5, cone: 5 }, { x: -12.5, z: 10, w: 3.2, top: 3.5, cone: 5 }, { x: 12.5, z: 10, w: 3.2, top: 3.5, cone: 5 },
  ],
  braziers: [{ x: -6.6, z: -19.4, h: 1.6 }, { x: 6.6, z: -19.4, h: 1.6 }, { x: -6.8, z: 5, h: 1.6 }, { x: 6.8, z: 5, h: 1.6 }, { x: -6.8, z: -7, h: 1.6 }, { x: 6.8, z: -7, h: 1.6 }],
  floor: { y: -15, color: '#3a2f66' },
  clear: 40, // a terrace: no rocks
  camera: { up: 2.9, aim: 2.5, lift: 0.5, arriveBack: 12.5 }, // level on arrival: the athlete, the banquet and the view, above the quest board
  cairn: { x: 3.6, z: -14.2 },
  tufts: { grass: [], reeds: [], grassEach: 0, reedEach: 0 },
  rocks: { count: 0, color: '#e2c074' },
  // night, but everything up here is lit gold
  light: { sky: '#c0b8f4', ground: '#ffd890', hemi: 2.7, sun: '#ffdc9a', sunPower: 1.5, sunFrom: [10, 24, 30], fill: '#b0a8e8', fillPower: 1.0, athlete: '#fff4dc' },
  wind: 0.5,
  fog: { color: '#2a2052', near: 40, far: 190 },
  rest: 'stand',
  glance: false,
  speed: 5,
  strong: true, athleteScale: 1.25,
  triumph: true, party: true, flex: true,
  poster: '/quest/worlds/disney.webp',
};
