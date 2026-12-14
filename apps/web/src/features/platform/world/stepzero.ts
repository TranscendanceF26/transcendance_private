// Owned by platform. Step Zero: "Hold your balance. Choose what comes next." The calm after the climb: a flat path along
// a lake at sunset, a blossom tree shedding petals, a wooden fence, the castle and its waterfall across the water, and a
// deck on a small headland where the path ends. The same engine as the other worlds: only this file differs.
// Art: the golden pack already in the repo. The water, the sun's glitter, the tree and the wood are generated.
import { smooth, type WorldConfig } from './config';

const WATER = -0.75;

export const STEPZERO: WorldConfig = {
  id: 'stepzero', version: 1, art: '/world-lab/preprep/',
  // along the shore, then out onto the headland
  route: [[-2.6, 12], [-2.2, 8], [-1.2, 4.4], [-0.9, 0.6], [-1.6, -3.2], [-1.4, -7], [0.4, -10.2], [2.8, -12.6], [4.6, -15.4], [5.1, -18.6]],
  halfWidth: 0.95,
  anchors: [{ name: 'the fence', at: 0 }, { name: 'blossom tree', at: 0.36 }, { name: 'the shore', at: 0.7 }, { name: 'end of the deck', at: 1 }],
  height(x, z, d) {
    const bank = 1 - smooth(1.6, 4.6, d); // 1 on the path, 0 away from it
    // left of the path the meadow rises gently; right of it the bank slips under the water
    const meadow = smooth(-1, -16, x) * 2.6 + Math.sin(x * 0.4 + 0.6) * Math.cos(z * 0.33) * 0.35;
    const lakeBed = WATER - 1.1;
    const land = x < 1 - z * 0.12 ? meadow : lakeBed + smooth(4, 0, x + z * 0.12) * 1.4; // the shoreline runs slightly across the view
    const base = 0.12 * Math.sin(z * 0.2 + 0.3);
    return (base + 0.1) * bank + land * (1 - bank);
  },
  terrain: { map: 'ground-grain-64.png', path: ['#fff3e0', '#eadcc6'], land: ['#b6dd8c', '#9fca78'], far: '#8fb89a', farFrom: -30 },
  stone: { map: 'stone-moss-32.png', cap: '#4c6f3a' },
  // the sun sits low over the water, right of the path's end
  sky: { file: 'sky-clean-256.png', w: 900, h: 300, x: 340, y: -8 },
  ridges: [
    { name: 'ridge-snow', file: 'ridge-far-snow-512x128.png', z: -275, top: 60, tileW: 420, tiles: 2, show: 0.75, order: -18 },
    { name: 'ridge-mid', file: 'ridge-middle-pines-512x128.png', z: -215, top: 34, tileW: 330, tiles: 2, show: 0.75, order: -14 },
    { name: 'ridge-castle', file: 'ridge-near-castle-aqueduct-512x128.png', z: -165, top: 34, tileW: 260, tiles: 1, show: 0.86, order: -10 }, // the castle and its waterfall, across the lake
  ],
  bands: [
    { name: 'clouds-far', file: 'cloud-band-512x112.png', z: -245, y: 34, w: 700, h: 50, rep: 2, opacity: 0.7, speed: 0.004, order: -16, color: '#ffe0c0' },
    { name: 'lake-haze', file: 'mist-band-512x112.png', z: -120, y: 2.5, w: 420, h: 22, rep: 3, opacity: 0.55, speed: 0.008, order: -8, color: '#eef2ff' }, // low over the far water
    { name: 'shore-mist', file: 'mist-band-512x112.png', z: -34, y: 0.6, w: 180, h: 9, rep: 2.5, opacity: 0.4, speed: 0.016, order: -5, color: '#f4f6ff', lite: true },
    { name: 'petals', file: '/world-lab/worlds/landmarks/step-zero-petals-repeat.png', z: -1.6, y: 3.2, w: 30, h: 13, rep: 1.2, repY: 2, opacity: 1, speed: 0.035, fall: 0.07, order: 5, near: true }, // off the blossom tree, across the path
    { name: 'petals-far', file: '/world-lab/worlds/landmarks/step-zero-petals-repeat.png', z: -9, y: 3, w: 44, h: 14, rep: 1.8, repY: 2, opacity: 0.8, speed: 0.028, fall: 0.05, order: 4, near: true, lite: true },
  ],
  // the wooden fence along the path, and the deck's two lantern posts
  pillars: [
    { name: 'fence 1', x: -4.6, z: 9.4, w: 0.42, h: 1.25, d: 0.42, wood: true }, { name: 'fence 2', x: -4.1, z: 5.6, w: 0.42, h: 1.25, d: 0.42, wood: true },
    { name: 'fence 3', x: -3.2, z: 2.0, w: 0.42, h: 1.25, d: 0.42, wood: true }, { name: 'fence 4', x: 1.2, z: 3.4, w: 0.42, h: 1.15, d: 0.42, wood: true },
    { name: 'fence 5', x: 1.4, z: -0.6, w: 0.42, h: 1.15, d: 0.42, wood: true },
    { name: 'deck post L', x: 3.6, z: -16.8, w: 0.36, h: 1.3, d: 0.36, wood: true }, { name: 'deck post R', x: 6.9, z: -16.6, w: 0.36, h: 1.3, d: 0.36, wood: true }, // at the shore end, so the jump and the swimmer stay in view
  ],
  blocks: [
    { x: -4.35, z: 7.5, y: 0.78, w: 0.14, h: 0.16, d: 3.9, wood: true, rot: -0.13 }, { x: -3.65, z: 3.8, y: 0.78, w: 0.14, h: 0.16, d: 3.8, wood: true, rot: -0.24 }, // fence rails
    { x: 1.3, z: 1.4, y: 0.72, w: 0.14, h: 0.16, d: 4.1, wood: true, rot: -0.05 },
    { x: 5.2, z: -18.2, y: 0.02, w: 3.4, h: 0.14, d: 3.6, wood: true, rot: 0.1 }, // the deck
  ],
  flats: [
    { name: 'blossom tree', file: '/world-lab/worlds/landmarks/step-zero-blossom-tree.png', x: -7.2, z: -2.6, size: 6.6, px: [96, 112], base: 2, rot: 0.3 },
    { name: 'blossom tree far', file: '/world-lab/worlds/landmarks/step-zero-blossom-tree.png', x: -12.5, z: -13, size: 5.2, px: [96, 112], base: 2, rot: 0.3 },
    { name: 'old wall', file: 'ruin-broken-wall-96x64.png', x: -10.4, z: 4.2, size: 4.0, px: [96, 64], base: 2, rot: 0.35 },
  ],
  water: { y: WATER, colors: ['#35619a', '#4d7db6', '#86aed6'], map: '/world-lab/worlds/tiles/step-zero-still-water-64.png', glitter: { x: 18, width: 14, color: '#ffb24a' } },
  wood: '#7a5236',
  clear: 1.5,
  cairn: { x: 6.3, z: -17.4 },
  tufts: { grass: [1, 2, 3, 4].map((n) => `grass-0${n}-16.png`), reeds: [1, 2, 3, 4].map((n) => `reed-0${n}-16.png`), grassEach: 210, reedEach: 26 },
  rocks: { count: 46, color: '#8f8a92' },
  // sunset over water: a low warm sun to the right, a soft blue sky fill
  light: { sky: '#dfe6ff', ground: '#7a7f86', hemi: 2.2, sun: '#ffc27a', sunPower: 2.2, sunFrom: [60, 18, -90], fill: '#c4cdf0', fillPower: 1.0, athlete: '#fff1e4' },
  wind: 0.7,
  fog: { color: '#a9bbdc', near: 30, far: 150 },
  rest: 'stand',
  run: true,
  travel: 'dive', dive: { distance: 5 }, // happy on the shore, a fast run with the scroll, then off the end of the deck into the lake
  poster: '/quest/worlds/stepzero.webp',
};
