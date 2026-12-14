// Owned by platform. Lean Bulk: "Build the engine. Fuel it well." A forge-gym on a cliff at night: a stone terrace lit by
// braziers, racks of barbells, columns, and a statue of an athlete at the back. The same engine as the other worlds: only
// this file differs. Art: The Grind's dark rock tile. The braziers, barbells, columns and statue are generated shapes.
import { smooth, type WorldConfig } from './config';

export const LEANBULK: WorldConfig = {
  id: 'leanbulk', version: 1, art: '/world-lab/grind/',
  // up the last steps of the cliff path, then across the terrace, between the racks, to the foot of the statue
  route: [[1.2, 12], [0.9, 8.5], [0.2, 5], [-0.4, 1.5], [0, -2.5], [0.4, -6.5], [0.2, -10.5], [0, -14], [0, -16.8]],
  halfWidth: 0.95,
  anchors: [{ name: 'cliff path', at: 0 }, { name: 'the terrace', at: 0.3 }, { name: 'the racks', at: 0.62 }, { name: 'the statue', at: 1 }],
  height(x, z, d) {
    const path = 1 - smooth(1.4, 3.2, d);
    const onTerrace = (1 - smooth(9.5, 12, Math.abs(x))) * (1 - smooth(-22, -25, z)) * (1 - smooth(4.5, 7, z)); // a flat stone floor
    const approach = -smooth(5, 12, z) * 1.6; // the path climbs to the terrace
    const abyss = -13 + Math.sin(x * 0.5) * Math.cos(z * 0.4) * 1.2; // everything else falls away into the night
    const flat = Math.max(onTerrace, path);
    return (approach * (1 - onTerrace)) * flat + abyss * (1 - flat);
  },
  terrain: { map: 'dark-rock-32.png', path: ['#ffe9c8', '#f0d4ac'], land: ['#d9b890', '#c4a27c'], far: '#5a4a5a', farFrom: -26, glow: 0.42 },
  stone: { map: 'dark-rock-32.png', cap: '#3a3038' },
  sky: { gradient: [[0, '#0d0b1e'], [0.34, '#1c1840'], [0.5, '#4a2a5e'], [0.58, '#b0506a'], [0.63, '#ff9a52'], [0.67, '#ffd28a'], [0.72, '#6a4a6e'], [1, '#2a2040']] }, // night, with the last light on the horizon
  ridges: [],
  bands: [
    { name: 'clouds-night', file: '/world-lab/preprep/cloud-band-512x112.png', z: -230, y: 22, w: 700, h: 56, rep: 2, opacity: 0.85, speed: 0.004, order: -16, color: '#8a78c8' },
    { name: 'clouds-low', file: '/world-lab/preprep/cloud-band-512x112.png', z: -150, y: -4, w: 520, h: 44, rep: 2.5, opacity: 0.9, speed: 0.008, order: -12, color: '#b79ae0' },
    { name: 'sea-below', file: '/world-lab/preprep/mist-band-512x112.png', z: -60, y: -9, w: 300, h: 26, rep: 3, opacity: 0.8, speed: 0.016, order: -6, color: '#9c8ad0', lite: true },
    { name: 'sparks', file: 'ash-embers-rgba-512x112.png', z: -8, y: 3.4, w: 40, h: 11, rep: 1.4, opacity: 1, speed: 0.05, order: 5, additive: true, near: true }, // off the braziers, across the terrace
    { name: 'sparks-far', file: 'ash-embers-rgba-512x112.png', z: -17, y: 4.6, w: 44, h: 12, rep: 1.6, opacity: 0.9, speed: 0.035, order: 4, additive: true, lite: true },
  ],
  // columns round the terrace, and the hall behind the statue
  pillars: [
    { name: 'column L1', x: -6.6, z: 2.4, w: 1.0, h: 4.6, d: 1.0 }, { name: 'column R1', x: 6.8, z: 2.2, w: 1.0, h: 4.6, d: 1.0 },
    { name: 'column L2', x: -8.2, z: -8, w: 1.0, h: 5.4, d: 1.0 }, { name: 'column R2', x: 8.2, z: -8.4, w: 1.0, h: 5.4, d: 1.0 },
    { name: 'hall L', x: -5.4, z: -20.4, w: 1.3, h: 7.4, d: 1.3 }, { name: 'hall R', x: 5.4, z: -20.4, w: 1.3, h: 7.4, d: 1.3 },
  ],
  blocks: [
    { x: 0, z: -23.4, y: 0, w: 12.6, h: 8.2, d: 1.0 }, // the parapet behind the statue (it stands on the cliff's edge, so only its top shows)
    { x: 0, z: -20.4, y: 7.3, w: 13.6, h: 0.9, d: 2.2 }, // its lintel
    // the statue: an athlete flexing, in stone blocks
    { x: 0, z: -20.2, y: 0, w: 3.2, h: 0.7, d: 1.6 }, // plinth
    { x: -0.5, z: -20.2, y: 0.7, w: 0.75, h: 1.9, d: 0.8 , pale: true }, { x: 0.5, z: -20.2, y: 0.7, w: 0.75, h: 1.9, d: 0.8 , pale: true }, // legs
    { x: 0, z: -20.2, y: 2.6, w: 1.9, h: 1.0, d: 0.95 , pale: true }, { x: 0, z: -20.2, y: 3.6, w: 2.5, h: 1.2, d: 1.05 , pale: true }, // waist, chest
    { x: 0, z: -20.2, y: 4.9, w: 0.85, h: 0.9, d: 0.85 , pale: true }, // head
    { x: -1.7, z: -20.2, y: 4.1, w: 0.95, h: 0.75, d: 0.8 , pale: true }, { x: 1.7, z: -20.2, y: 4.1, w: 0.95, h: 0.75, d: 0.8 , pale: true }, // upper arms, out
    { x: -2.0, z: -20.2, y: 4.85, w: 0.7, h: 1.25, d: 0.75 , pale: true }, { x: 2.0, z: -20.2, y: 4.85, w: 0.7, h: 1.25, d: 0.75 , pale: true }, // forearms, up
    // two benches
    { x: -3.6, z: -11.6, y: 0.42, w: 0.7, h: 0.14, d: 2.2, iron: true }, { x: -3.6, z: -11.6, y: 0, w: 0.5, h: 0.42, d: 1.6, iron: true },
    { x: 4.4, z: -3.4, y: 0.42, w: 0.7, h: 0.14, d: 2.2, iron: true, rot: 0.5 }, { x: 4.4, z: -3.4, y: 0, w: 0.5, h: 0.42, d: 1.6, iron: true, rot: 0.5 },
  ],
  flats: [],
  barbells: [
    { x: -4.2, z: -1.6, len: 3.0, rot: 0.25, plates: 3, rack: true }, { x: 4.6, z: -9.6, len: 3.0, rot: -0.3, plates: 4, rack: true },
    { x: -5.2, z: -7.4, len: 2.6, rot: 1.1, plates: 2 }, { x: 3.2, z: 0.6, len: 2.4, rot: -0.9, plates: 2 }, { x: 5.8, z: -14.6, len: 2.6, rot: 0.4, plates: 3 },
    { x: -3.6, z: -11.6, len: 2.8, rot: 0, plates: 3, rack: true },
  ],
  braziers: [
    { x: -2.6, z: 3.6, h: 1.5 }, { x: 2.9, z: -6.2, h: 1.5 }, { x: -2.6, z: -17.6, h: 1.7 }, // these three light the floor (the last one, the statue)
    { x: 3.2, z: 3.9, h: 1.5 }, { x: -7.4, z: -3.2, h: 1.9 }, { x: 7.6, z: -3.6, h: 1.9 }, { x: 2.9, z: -18.6, h: 1.7 }, { x: -6.8, z: -13, h: 1.9 }, { x: 7.2, z: -13.6, h: 1.9 },
  ],
  floor: { y: -15, color: '#3a2c58' },
  clear: 2.2,
  cairn: { x: 2.2, z: -17.4 },
  tufts: { grass: [], reeds: [], grassEach: 0, reedEach: 0 },
  rocks: { count: 18, color: '#4a4048' },
  // night: a cold sky, the warm bounce of fire off the stone floor
  light: { sky: '#5a5890', ground: '#ff9a4a', hemi: 2.3, sun: '#8a84d0', sunPower: 0.7, sunFrom: [-40, 30, 40], fill: '#ffb070', fillPower: 0.9, athlete: '#ffe2c2' },
  wind: 0.6,
  fog: { color: '#1d1638', near: 22, far: 120 },
  rest: 'pushups', // it is a gym: he trains whenever he stops
  poster: '/quest/worlds/leanbulk.webp',
};
