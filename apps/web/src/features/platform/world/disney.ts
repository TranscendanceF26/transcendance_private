// Owned by platform. Disneyland: "Look how far you have come." The final destination, and it is a party: the rooftop
// terrace of the golden castle, above the clouds at night, with the castle's blue spires all round, a red carpet, string
// lights, confetti, fireworks, and a banquet table at the end (caviar, gold goblets, champagne, a cake, candles). The
// athlete is the muscular one, drawn bigger, and it celebrates whenever it stands still.
// Art: the repo's cloud bands, ridge strip and athlete sheet. Everything else is generated shapes.
import type { WorldConfig } from './config';

type Block = NonNullable<WorldConfig['blocks']>[number];
const GOLD = '#f2c14e', CLOTH = '#fff6e6', BULBS = ['#ffd866', '#ff7aa8', '#7ec8ff', '#9af0a0'];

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
// the banquet: a long table under a white cloth, and what is on it
const TZ = -17.2, TOP = 0.95, banquet: Block[] = [
  { x: 0, z: TZ, y: 0, w: 7.6, h: TOP, d: 1.7, color: CLOTH }, { x: 0, z: TZ, y: TOP, w: 7.6, h: 0.03, d: 0.5, color: GOLD, glow: true }, // the cloth and its gold runner
  // the cake, three tiers, with a candle
  { x: 0, z: TZ, y: TOP, w: 1.0, h: 0.34, d: 1.0, color: '#ffd0e0' }, { x: 0, z: TZ, y: TOP + 0.34, w: 0.72, h: 0.3, d: 0.72, color: '#fff6e6' }, { x: 0, z: TZ, y: TOP + 0.64, w: 0.46, h: 0.26, d: 0.46, color: '#ffb0cc' },
  { x: 0, z: TZ, y: TOP + 0.9, w: 0.06, h: 0.22, d: 0.06, color: '#fff6e6' }, { x: 0, z: TZ, y: TOP + 1.12, w: 0.1, h: 0.14, d: 0.1, color: '#ffd070', glow: true },
];
for (const x of [-2.9, -1.5, 1.5, 2.9]) banquet.push({ x, z: TZ + 0.15, y: TOP, w: 0.62, h: 0.16, d: 0.62, color: GOLD, glow: true }, { x, z: TZ + 0.15, y: TOP + 0.16, w: 0.46, h: 0.07, d: 0.46, color: '#17131c' }); // caviar: gold bowls heaped with black pearls
for (const x of [-3.4, -2.2, -0.9, 0.9, 2.2, 3.4]) banquet.push({ x, z: TZ + 0.6, y: TOP, w: 0.1, h: 0.2, d: 0.1, color: GOLD, glow: true }, { x, z: TZ + 0.6, y: TOP + 0.2, w: 0.2, h: 0.2, d: 0.2, color: GOLD, glow: true }); // gold goblets
for (const x of [-2.2, 2.2]) banquet.push({ x, z: TZ - 0.35, y: TOP, w: 0.2, h: 0.55, d: 0.2, color: '#1f4a2e' }, { x, z: TZ - 0.35, y: TOP + 0.55, w: 0.1, h: 0.22, d: 0.1, color: GOLD, glow: true }); // champagne
for (const x of [-3.5, -0.75, 0.75, 3.5]) banquet.push({ x, z: TZ - 0.45, y: TOP, w: 0.08, h: 0.5, d: 0.08, color: '#fff6e6' }, { x, z: TZ - 0.45, y: TOP + 0.5, w: 0.12, h: 0.16, d: 0.12, color: '#ffd070', glow: true }); // candles
for (const [x, c] of [[-1.1, '#c8324a'], [-0.85, '#7a3a9a'], [1.0, '#e8862e'], [1.25, '#c8324a']] as const) banquet.push({ x, z: TZ + 0.3, y: TOP, w: 0.22, h: 0.2, d: 0.22, color: c }); // fruit

export const DISNEY: WorldConfig = {
  id: 'disney', version: 2, art: '/world-lab/grind/',
  route: [[0, 10], [0, 4], [0, -2], [0, -8], [0, -13.6]], // down the red carpet to the banquet
  halfWidth: 0.95,
  anchors: [{ name: 'the rooftop door', at: 0 }, { name: 'under the lights', at: 0.45 }, { name: 'the banquet', at: 1 }],
  height(x, z) { return Math.abs(x) < 9.2 && z > -22.6 && z < 14 ? 0 : -40; }, // a flat terrace, and a long way down
  terrain: { map: 'gen:blocks', path: ['#fff0c0', '#f6dc98'], land: ['#f0d288', '#e2c074'], far: '#5a4a7a', farFrom: -60, glow: 0.35 },
  stone: { map: 'gen:blocks', cap: '#e8c060', tint: '#f4cf78' }, // golden stone
  sky: { gradient: [[0, '#0a0822'], [0.34, '#1a1448'], [0.52, '#3a2470'], [0.62, '#8a3e80'], [0.68, '#e0705a'], [0.72, '#ffb86a'], [0.76, '#4a3068'], [1, '#1a1438']] },
  sunDisc: { x: -78, y: 46, size: 34, colors: ['#fffbe6', '#f2ecc8', '#c8c4e8'] }, // the moon
  stars: 220,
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
    ...parapet, ...lights, ...banquet,
  ],
  flats: [],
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
  triumph: true, party: true,
  poster: '/quest/worlds/disney.webp',
};
