// Owned by platform. Reset: "A short block, on purpose. The desert is temporary." Dunes at sunset under a huge low sun,
// sandstone ruins, sand blowing across the trail, and a colossal stone head half buried where the trail ends. The same
// engine as the other worlds: only this file differs. Art: the repo's cloud and mist bands. The sand, the sandstone, the sky,
// the sun and the head are generated.
import { smooth, type WorldConfig } from './config';

export const RESET: WorldConfig = {
  id: 'reset', version: 1, art: '/world-lab/preprep/',
  // over two dunes, then down to the buried head
  route: [[-1.2, 12], [-0.6, 8], [0.8, 4.2], [1.4, 0.4], [0.4, -3.6], [-1.2, -7.4], [-1.6, -11.2], [-0.4, -14.6], [0.8, -17.4]],
  halfWidth: 0.95,
  anchors: [{ name: 'the old arch', at: 0 }, { name: 'first dune', at: 0.3 }, { name: 'the columns', at: 0.65 }, { name: 'the buried head', at: 1 }],
  height(x, z, d) {
    // long dunes running across the view, sharper on their lee side
    const wave = (v: number) => { const t = v - Math.floor(v); return t < 0.72 ? t / 0.72 : (1 - t) / 0.28; };
    const dunes = wave((z - x * 0.35) / 11 + 0.2) * 1.9 + wave((z + x * 0.5) / 23 + 0.6) * 1.3 + Math.sin(x * 0.21 + z * 0.13) * 0.5;
    const soft = Math.sin(z * 0.19 + 0.5) * 0.55; // on the trail the dunes are a gentle roll
    const k = smooth(1.2, 5, d);
    return soft * (1 - k) + (dunes - 1.4) * k + smooth(11, 30, Math.abs(x)) * 2.5 + smooth(-22, -34, z) * 2;
  },
  terrain: { map: '/world-lab/worlds/tiles/reset-sand-64.png', path: ['#ffffff', '#fbf0e0'], land: ['#fff2dc', '#f6e4c8'], far: '#f0b880', farFrom: -26 },
  stone: { map: '/world-lab/worlds/tiles/reset-sandstone-32.png', cap: '#c79a66' }, // sandstone
  sky: { file: '/world-lab/worlds/skies/reset-night-256.png', w: 320, h: 170, x: 0, y: 70, show: 0.6 },
  sunDisc: { x: 46, y: 24, size: 74, colors: ['#fff2b8', '#ffd866', '#ffb03c'] },
  ridges: [],
  bands: [
    { name: 'clouds-dusk', file: 'cloud-band-512x112.png', z: -250, y: 44, w: 760, h: 52, rep: 2, opacity: 0.8, speed: 0.004, order: -16, color: '#c05a7a' },
    { name: 'heat-haze', file: 'mist-band-512x112.png', z: -150, y: 3, w: 520, h: 26, rep: 3, opacity: 0.6, speed: 0.01, order: -10, color: '#ffc880' },
    { name: 'dust-far', file: 'mist-band-512x112.png', z: -46, y: 0.4, w: 240, h: 12, rep: 3, opacity: 0.55, speed: 0.05, order: -5, color: '#ffd9a0', lite: true },
    { name: 'sand-wind', file: '/world-lab/grind/ash-embers-rgba-512x112.png', z: -5, y: 1.6, w: 46, h: 6, rep: 1.6, opacity: 0.9, speed: 0.22, order: 5, color: '#ffe6b0', near: true }, // sand streaming across the trail
    { name: 'sand-wind-2', file: 'mist-band-512x112.png', z: -11, y: 0.7, w: 60, h: 4.5, rep: 2, opacity: 0.4, speed: 0.16, order: 4, color: '#ffe0a8', near: true, lite: true },
  ],
  pillars: [
    { name: 'arch leg L', x: -5.6, z: 8.4, w: 1.3, h: 4.6, d: 1.3 }, { name: 'arch leg R', x: -2.6, z: 8.8, w: 1.3, h: 4.6, d: 1.3 },
    { name: 'column 1', x: 4.6, z: 5.2, w: 0.9, h: 4.2, d: 0.9 }, { name: 'column 2', x: 5.4, z: -4.6, w: 0.9, h: 3.0, d: 0.9 },
    { name: 'column 3', x: -5.2, z: -6.4, w: 0.9, h: 3.8, d: 0.9 }, { name: 'column 4', x: -6.4, z: -9.6, w: 0.9, h: 1.6, d: 0.9 },
    { name: 'stump', x: 6.4, z: -11.8, w: 1.1, h: 1.1, d: 1.1 },
  ],
  blocks: [
    { x: -4.1, z: 8.6, y: 4.5, w: 5.2, h: 0.8, d: 1.5 }, // the arch's lintel
    { x: 6.8, z: -0.4, y: -0.25, w: 3.0, h: 0.8, d: 0.8, rot: 0.5 }, { x: -7.8, z: 1.6, y: -0.3, w: 2.2, h: 0.8, d: 0.8, rot: -0.3 }, // fallen drums, half in the sand
  ],
  flats: [{ name: 'pharaoh', file: '/world-lab/worlds/landmarks/reset-toppled-pharaoh.png', x: 3.4, z: -26, size: 7, px: [128, 112], base: 7, rot: -0.12 }], // a pharaoh's head, toppled and half buried (its painted sand edge sinks into the dune)
  staffs: true,
  clear: 1.6,
  cairn: { x: -1.6, z: -18.4 },
  tufts: { grass: [], reeds: ['reed-01-16.png', 'reed-03-16.png'], grassEach: 0, reedEach: 12 }, // a few dry stalks
  rocks: { count: 30, color: '#c89a6a' },
  // a huge low sun ahead and to the right: everything is gold, with long violet shade
  light: { sky: '#ffd9a8', ground: '#c98a5a', hemi: 2.2, sun: '#ffb45a', sunPower: 2.6, sunFrom: [50, 16, -90], fill: '#b98aa8', fillPower: 0.8, athlete: '#ffe6c4' },
  wind: 1.3,
  fog: { color: '#f0a868', near: 26, far: 150 },
  camera: { up: 2.6, aim: 2.7, lift: 0.5, arriveBack: 16 }, // level on arrival: he stops facing the head, both above the quest board
  rest: 'stand',
  glance: false,
  speed: 3.6, // the pace of the painted staff walk
  poster: '/quest/worlds/reset.webp',
};
