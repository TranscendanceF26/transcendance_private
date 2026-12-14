// Owned by platform. Reverse Diet: "the climb back toward the light". A stone stairway above a sea of clouds, two flights
// and a landing, up to a gate with the sun behind it. The same engine as Pre-prep and The Grind: only this file differs.
// Art: the golden pack already in the repo (stone, ground, sky, ridge strips, cloud bands). The gate is plain blocks.
import { flightY, smooth, type WorldConfig } from './config';

const FLIGHTS = { list: [{ z0: 7.2, n: 12 }, { z0: -5.6, n: 12 }], run: 0.8, rise: 0.34, width: 3.8 };
const TOP = FLIGHTS.rise * 24; // the summit's height above the foot of the stairs

export const REVERSE: WorldConfig = {
  id: 'reverse', version: 1, art: '/world-lab/preprep/',
  route: [[0.3, 12], [0.2, 8], [0, 4], [-0.1, 0], [0, -4], [0.1, -8], [0.2, -12], [0.2, -15.2], [0.2, -19.8], [0.2, -24.4]], // through the gate, to the very edge of the summit,
  halfWidth: 0.95,
  anchors: [{ name: 'foot of the stairs', at: 0 }, { name: 'first landing', at: 0.47 }, { name: 'last step', at: 0.86 }, { name: 'gate of light', at: 1 }],
  height(x, z, d) {
    const stairs = flightY(z, FLIGHTS);
    // away from the stairway the mountain falls into the clouds, with ledges and bumps
    const side = z < -14 ? Math.min(d, Math.abs(x - 0.2)) : d; // past the last step the summit stays flat up to the gate
    const fall = smooth(2.4, 9, side) * 9 + smooth(9, 30, side) * 6;
    const rock = (Math.sin(x * 0.55 + 0.4) * Math.cos(z * 0.47) * 0.9 + Math.sin(x * 1.3 + z * 0.9) * 0.25) * smooth(3.6, 6, side);
    const behind = smooth(-26, -32, z) * 14; // the summit ends: nothing but sky behind the gate
    return stairs - fall + rock - behind;
  },
  terrain: { map: 'ground-grain-64.png', path: ['#fff6ea', '#efe2d0'], land: ['#c9d39a', '#b3bf86'], far: '#d9c3a2', farFrom: -24 },
  stone: { map: 'stone-moss-32.png', cap: '#5a7a40' },
  // the sun sits straight ahead, low over the summit: the athlete climbs towards it
  sky: { file: 'sky-clean-256.png', w: 900, h: 300, x: 300, y: 47 },
  ridges: [
    { name: 'ridge-snow', file: 'ridge-far-snow-512x128.png', z: -280, top: 34, tileW: 420, tiles: 2, show: 0.7, order: -18 },
    { name: 'ridge-mid', file: 'ridge-middle-pines-512x128.png', z: -215, top: 8, tileW: 330, tiles: 2, show: 0.6, order: -14 },
  ],
  bands: [
    { name: 'clouds-high', file: 'cloud-band-512x112.png', z: -250, y: 44, w: 760, h: 54, rep: 2, opacity: 0.8, speed: 0.004, order: -16, color: '#ffd9b0' }, // across the sun, behind the far peaks
    { name: 'sea-far', file: 'cloud-band-512x112.png', z: -190, y: -2, w: 620, h: 46, rep: 2.5, opacity: 0.95, speed: 0.006, order: -12, color: '#fff0dc' },
    { name: 'sea-mid', file: 'mist-band-512x112.png', z: -110, y: -6, w: 420, h: 34, rep: 3, opacity: 0.95, speed: 0.012, order: -9, color: '#ffe9d2', lite: true },
    { name: 'sea-near', file: 'cloud-band-512x112.png', z: -52, y: -7.5, w: 260, h: 24, rep: 3, opacity: 0.95, speed: 0.02, order: -6, color: '#fff3e4' },
    { name: 'sea-below', file: 'mist-band-512x112.png', z: -24, y: -8.5, w: 160, h: 16, rep: 2.5, opacity: 0.9, speed: 0.03, order: -5, color: '#fff6ea', lite: true },
    { name: 'mist-landing', file: 'mist-band-512x112.png', z: -3.6, y: TOP / 2 + 1.1, w: 44, h: 5, rep: 1.6, opacity: 0.32, speed: 0.05, order: 5, color: '#fff6ea', near: true }, // drifts ACROSS the landing, between the flights
    { name: 'gold-dust', file: '/world-lab/grind/ash-embers-rgba-512x112.png', z: -12, y: TOP - 1, w: 40, h: 9, rep: 1.4, opacity: 0.5, speed: 0.03, order: 6, color: '#ffe2a8', additive: true, near: true }, // motes in the low sun
  ],
  // the balustrade: stone posts on both sides, at the foot, on the landing and at the top
  pillars: [
    { name: 'post foot L', x: -2.5, z: 7.8, w: 0.9, h: 2.4, d: 0.9, cap: true }, { name: 'post foot R', x: 2.9, z: 7.8, w: 0.9, h: 2.4, d: 0.9, cap: true },
    { name: 'post mid L', x: -2.6, z: 2.6, w: 0.8, h: 1.7, d: 0.8 }, { name: 'post mid R', x: 2.6, z: 2.6, w: 0.8, h: 1.7, d: 0.8 },
    { name: 'post landing L', x: -2.6, z: -2.9, w: 0.9, h: 2.4, d: 0.9, cap: true }, { name: 'post landing R', x: 2.6, z: -2.9, w: 0.9, h: 2.4, d: 0.9, cap: true },
    { name: 'post landing L2', x: -2.6, z: -5.2, w: 0.9, h: 2.0, d: 0.9 }, { name: 'post landing R2', x: 2.7, z: -5.2, w: 0.9, h: 2.0, d: 0.9, cap: true },
    { name: 'post up L', x: -2.5, z: -10.4, w: 0.8, h: 1.7, d: 0.8, cap: true }, { name: 'post up R', x: 2.7, z: -10.4, w: 0.8, h: 1.7, d: 0.8 },
  ],
  flats: [
    // the gate of light on the summit: a painted frame, and light in its opening
    { name: 'gate', file: '/world-lab/worlds/landmarks/reverse-diet-gate.png', x: 0.2, z: -16.8, size: 9.6, px: [96, 128], light: { file: '/world-lab/worlds/landmarks/reverse-diet-gate-aperture.png', color: '#fff2c8' } },
    { name: 'ivy ruin', file: 'ruin-ivy-corner-80x80.png', x: -6.4, z: -3.4, size: 4.0, px: [80, 80], base: 2, rot: 0.3 },
    { name: 'broken wall', file: 'ruin-broken-wall-96x64.png', x: 6.6, z: 9.6, size: 4.2, px: [96, 64], base: 2, rot: -0.3 },
  ],
  flights: FLIGHTS,
  platforms: [{ x: 0.2, z: -17.7, w: 7.6, d: 1.7, h: 1.8, lead: 0.7 }], // the gate's plinth (painted on the gate's front): he jumps onto it, and off it on the far side
  floor: { y: -11, color: '#f6dcc0' },
  clear: 2.5,
  // low behind the athlete on the stairs, looking up at the light; it closes in as he climbs and ends just over his head, looking out over everything
  camera: { up: 2.5, aim: 3.2, summit: { up: 2.4, back: 6.2, aim: 3.6, lift: 0.65 } },
  speed: 7, run: true, // he runs up
  glance: false, // and looks only ahead, at the view
  cairn: { x: 1.9, z: -25 },
  tufts: { grass: [1, 2, 3, 4].map((n) => `grass-0${n}-16.png`), reeds: [1, 2].map((n) => `reed-0${n}-16.png`), grassEach: 150, reedEach: 14 },
  rocks: { count: 40, color: '#8a8388' },
  // sunrise: a strong low sun ahead, warm bounce everywhere
  light: { sky: '#ffe9cf', ground: '#9a8676', hemi: 2.3, sun: '#ffcb86', sunPower: 2.6, sunFrom: [10, 22, -90], fill: '#f0d2c0', fillPower: 1.3, athlete: '#fff3e2' },
  wind: 0.9,
  fog: { color: '#f3d3b0', near: 34, far: 170 },
  rest: 'stand',
  poster: '/quest/worlds/reverse.webp',
};
