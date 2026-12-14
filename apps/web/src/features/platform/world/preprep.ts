// Owned by platform. Pre-prep: the golden ruin trail above the valley (art pack v3).
import { smooth, type WorldConfig } from './config';

export const PREPREP: WorldConfig = {
  id: 'preprep', version: 3, art: '/world-lab/preprep/',
  route: [[0.6, 12], [0.2, 8], [-1.0, 4.5], [-2.0, 1], [-1.4, -2.5], [0.4, -5.5], [2.0, -8.5], [2.5, -11.5], [2.45, -14], [2.2, -16.3]],
  halfWidth: 0.95,
  anchors: [{ name: 'trailhead', at: 0 }, { name: 'banner tower', at: 0.3 }, { name: 'old arch', at: 0.62 }, { name: 'lookout cairn', at: 1 }],
  height(x, z, d) {
    const roll = 0.45 * Math.sin(z * 0.17 + 0.4); // the trail itself rises and falls
    const bumps = (Math.sin(x * 0.36 + 1.3) * Math.cos(z * 0.29) * 0.42 + Math.sin(x * 0.93 + z * 0.71) * 0.13) * smooth(0.9, 3.2, d);
    const side = smooth(9, 26, Math.abs(x)) * 2.2; // low shoulders left and right
    const cliff = smooth(-18.5, -27, z) * 8.5; // the ledge drops into the valley
    return roll + bumps + side - cliff;
  },
  terrain: { map: 'ground-grain-64.png', path: ['#ffffff', '#e6dccb'], land: ['#b9d98a', '#a3c476'], far: '#8fae9a', farFrom: -22 },
  stone: { map: 'stone-moss-32.png', cap: '#4c6f3a' },
  // stretched 3:1 as its registration asks (that is what makes the sun round), shifted so the sun sits low on the left
  sky: { file: 'sky-clean-256.png', w: 900, h: 300, x: 200, y: -3 },
  ridges: [
    { name: 'ridge-snow', file: 'ridge-far-snow-512x128.png', z: -270, top: 62, tileW: 420, tiles: 2, show: 0.75, order: -18 },
    { name: 'ridge-mid', file: 'ridge-middle-pines-512x128.png', z: -205, top: 36, tileW: 330, tiles: 2, show: 0.8, order: -14 },
    { name: 'ridge-castle', file: 'ridge-near-castle-aqueduct-512x128.png', z: -150, top: 33, tileW: 250, tiles: 1, show: 1, order: -10 },
  ],
  bands: [
    { name: 'clouds-far', file: 'cloud-band-512x112.png', z: -240, y: 30, w: 700, h: 50, rep: 2, opacity: 0.75, speed: 0.004, order: -16, color: '#ffe2c4' }, // behind the mid ridge
    { name: 'clouds-mid', file: 'cloud-band-512x112.png', z: -178, y: 12, w: 520, h: 36, rep: 2.5, opacity: 0.7, speed: 0.008, order: -12, color: '#f3e6e0', lite: true }, // behind the castle ridge
    { name: 'valley-mist', file: 'mist-band-512x112.png', z: -46, y: -5.5, w: 260, h: 20, rep: 3, opacity: 0.8, speed: 0.016, order: -6, color: '#e6e9f7' },
    { name: 'valley-mist-2', file: 'cloud-band-512x112.png', z: -30, y: -7.2, w: 200, h: 12, rep: 2.5, opacity: 0.65, speed: 0.024, order: -5, color: '#d9deef', lite: true },
    { name: 'near-mist', file: 'mist-band-512x112.png', z: -1.6, y: 1.2, w: 46, h: 5.2, rep: 1.6, opacity: 0.4, speed: 0.05, order: 5, color: '#eef0fb', near: true }, // BETWEEN the tower and the arch
  ],
  pillars: [
    { name: 'banner tower', x: -5.4, z: 4.2, w: 1.7, h: 6.4, d: 1.7, cap: true },
    { name: 'mid pillar', x: 4.6, z: 1.6, w: 1.3, h: 3.0, d: 1.3, cap: true },
    { name: 'broken column', x: -3.9, z: -0.4, w: 0.55, h: 2.1, d: 0.55 },
    { name: 'broken column 2', x: -4.6, z: -3.2, w: 0.5, h: 1.3, d: 0.5 },
  ],
  flats: [
    { name: 'old arch', file: 'ruin-broken-arch-96x96.png', x: 0.4, z: -5.5, size: 7.0, px: [96, 96], base: 2, rot: -0.52 }, // square to the trail where it crosses,
    { name: 'broken wall', file: 'ruin-broken-wall-96x64.png', x: 6.2, z: 5.4, size: 4.6, px: [96, 64], base: 2, rot: -0.25 },
    { name: 'broken wall 2', file: 'ruin-broken-wall-96x64.png', x: -4.4, z: 9.4, size: 4.0, px: [96, 64], base: 2, rot: 0.3 },
    { name: 'ivy corner', file: 'ruin-ivy-corner-80x80.png', x: -8.0, z: 3.4, size: 4.4, px: [80, 80], base: 2, rot: 0.2 },
    { name: 'ivy corner 2', file: 'ruin-ivy-corner-80x80.png', x: 7.4, z: -11.5, size: 3.6, px: [80, 80], base: 2, rot: -0.35 },
  ],
  gate: 'old arch',
  banner: { file: 'banner-blue-swallowtail-16x32.png', x: -4.35, y: 5.3, z: 4.2 },
  cairn: { x: 3.7, z: -17.0 },
  tufts: { grass: [1, 2, 3, 4].map((n) => `grass-0${n}-16.png`), reeds: [1, 2, 3, 4].map((n) => `reed-0${n}-16.png`), grassEach: 230, reedEach: 18 },
  rocks: { count: 46, color: '#6f6e78' },
  light: { sky: '#e6dcdc', ground: '#6a6068', hemi: 2.3, sun: '#ffbf78', sunPower: 2.0, sunFrom: [-70, 16, -90], fill: '#b9c0e6', fillPower: 0.9, athlete: '#fff1e4' },
  wind: 1,
  fog: { color: '#93a4c6', near: 24, far: 110 },
  // the work before the climb: he is already at the edge of the ledge, doing burpees. The camera starts far behind, comes in with the scroll, and ends over his head on the whole valley.
  travel: 'spot', rest: 'burpees',
  camera: { up: 3.7, aim: 1.5, far: { back: 15, up: 4.6 }, summit: { up: 3.2, back: 2.2, aim: 4.5, lift: 0.5 } },
  poster: '/world-lab/preprep/still.webp',
};
