// Owned by platform. Disneyland: "Look how far you have come." The final destination: a golden castle with blue spires on
// an island in the clouds, at night, at the top of a lit stairway. The same engine as the other worlds: only this file
// differs. Art: the repo's cloud and mist bands and The Grind's rock tile. The castle, the steps, the sky and the trees
// are generated.
import { flightY, smooth, type WorldConfig } from './config';

const FLIGHTS = { list: [{ z0: 8, n: 9 }, { z0: -2.4, n: 9 }, { z0: -12.4, n: 8 }], run: 0.8, rise: 0.36, width: 4.2 };
const TOP = FLIGHTS.rise * 26;

export const DISNEY: WorldConfig = {
  id: 'disney', version: 1, art: '/world-lab/grind/',
  route: [[0.4, 12], [0.2, 8], [0, 3], [0, -3], [0, -8], [0, -13], [0, -17], [0, -20.6]],
  halfWidth: 0.95,
  anchors: [{ name: 'foot of the stairway', at: 0 }, { name: 'first landing', at: 0.38 }, { name: 'second landing', at: 0.68 }, { name: 'the castle gate', at: 1 }],
  height(x, z, d) {
    const stairs = flightY(z, FLIGHTS);
    const side = z < -19 ? Math.min(d, Math.max(0, Math.abs(x) - 9)) : d; // the castle's island is wide and flat at the top
    const fall = smooth(2.6, 8, side) * 10 + smooth(8, 30, side) * 8; // the island's flanks drop into the clouds
    const rock = (Math.sin(x * 0.6 + 0.3) * Math.cos(z * 0.5) * 0.8 + Math.sin(x * 1.4 + z * 0.8) * 0.25) * smooth(3.4, 6, side);
    return stairs - fall + rock - smooth(-50, -56, z) * 16;
  },
  terrain: { map: 'dark-rock-32.png', path: ['#ffe9a8', '#f6d27e'], land: ['#8fb27a', '#7a9c6a'], far: '#5a6a8a', farFrom: -30, glow: 0.5 },
  stone: { map: 'gen:blocks', cap: '#e8c060', tint: '#f0cc78' }, // golden steps
  sky: { gradient: [[0, '#0c0a24'], [0.3, '#1c1648'], [0.48, '#4a2a6e'], [0.58, '#a04a7a'], [0.64, '#f0804a'], [0.68, '#ffc070'], [0.73, '#5a3a6e'], [1, '#1c1438']] },
  sunDisc: { x: 150, y: 2, size: 44, colors: ['#ffd070', '#ff9a3c', '#e0602c'] }, // the sun going down, far to the right
  ridges: [],
  bands: [
    { name: 'clouds-dusk', file: '/world-lab/preprep/cloud-band-512x112.png', z: -250, y: 40, w: 760, h: 60, rep: 2, opacity: 0.85, speed: 0.004, order: -16, color: '#d06a8a' },
    { name: 'clouds-island', file: '/world-lab/preprep/cloud-band-512x112.png', z: -60, y: TOP - 4, w: 300, h: 34, rep: 2.5, opacity: 0.95, speed: 0.01, order: -8, color: '#e8dcff' }, // the island floats on them
    { name: 'clouds-below', file: '/world-lab/preprep/mist-band-512x112.png', z: -30, y: -6, w: 200, h: 22, rep: 2.5, opacity: 0.9, speed: 0.02, order: -5, color: '#cfc0f4', lite: true },
    { name: 'stardust', file: 'ash-embers-rgba-512x112.png', z: -9, y: TOP / 2 + 3, w: 46, h: 14, rep: 1.4, opacity: 0.9, speed: 0.03, order: 5, color: '#ffe9a8', additive: true, near: true },
    { name: 'stardust-high', file: 'ash-embers-rgba-512x112.png', z: -26, y: TOP + 9, w: 70, h: 20, rep: 1.6, opacity: 0.9, speed: 0.02, order: 4, color: '#fff2c8', additive: true, lite: true },
  ],
  pillars: [],
  flats: [],
  flights: FLIGHTS,
  castle: { x: 0, z: -44, h: 17 },
  // a lit way up: braziers at the foot, on both landings and at the gate
  braziers: [
    { x: -2.8, z: 8.6, h: 1.5 }, { x: 2.8, z: -1.4, h: 1.5 }, { x: -2.8, z: -11.6, h: 1.5 },
    { x: 2.8, z: 8.6, h: 1.5 }, { x: -2.8, z: -1.4, h: 1.5 }, { x: 2.8, z: -11.6, h: 1.5 }, { x: -4.6, z: -22.5, h: 1.9 }, { x: 4.6, z: -22.5, h: 1.9 },
  ],
  // round topiary trees along the way and in front of the castle
  trees: [
    { x: -5.2, z: 3.6, h: 2.6, spread: 1.5, colors: ['#3f7a48', '#5a9a5a', '#2f5f3a'], seed: 3 }, { x: 5.4, z: -5.6, h: 2.8, spread: 1.6, colors: ['#3f7a48', '#5a9a5a', '#2f5f3a'], seed: 7 },
    { x: -8.6, z: -25, h: 3.2, spread: 1.8, colors: ['#3f7a48', '#62a662', '#2f5f3a'], seed: 9 }, { x: 8.6, z: -25, h: 3.2, spread: 1.8, colors: ['#3f7a48', '#62a662', '#2f5f3a'], seed: 13 },
  ],
  wood: '#5a4030',
  floor: { y: -13, color: '#2c2452' },
  clear: 2.7,
  camera: { up: 2.5, aim: 3.7, lift: 0.5, arriveBack: 18 }, // low behind the athlete, looking up at the castle; level on arrival
  cairn: { x: 2.3, z: -19.4 },
  tufts: { grass: [], reeds: [], grassEach: 0, reedEach: 0 },
  rocks: { count: 22, color: '#6a6078' },
  // night: a deep blue sky, the gold of the castle and the fires on everything
  light: { sky: '#8a84c8', ground: '#ffc870', hemi: 2.4, sun: '#ffd080', sunPower: 1.6, sunFrom: [0, 20, -60], fill: '#a8a0e0', fillPower: 0.9, athlete: '#fff0d0' },
  wind: 0.6,
  fog: { color: '#241c4a', near: 30, far: 150 },
  rest: 'stand',
  glance: false,
  speed: 6, // he runs up: it is the last climb
  triumph: true,
  poster: '/quest/worlds/disney.webp',
};
