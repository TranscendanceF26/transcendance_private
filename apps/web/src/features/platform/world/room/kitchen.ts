// Owned by platform. The kitchen of My meals as DATA, from the art pack's kitchen-registration.json (public/world-lab/kitchen):
// every number below is a position in the pack's 480 × 270 composition grid (origin top left, y down). The room engine
// (room.ts) reads only this.
import type { RoomConfig } from './room';

export const KITCHEN: RoomConfig = {
  id: 'kitchen', art: '/world-lab/kitchen/', size: [480, 270],
  backdrop: 'kitchen-architecture-480x270.png',
  window: {
    mask: 'window-opening-mask.png', frame: 'window-frame.png', at: [34, 41], size: [120, 96],
    sky: { file: 'window-view-sky-256.png', local: [-50, 0], tile: 256, speed: 1.1 },
    hills: { file: 'window-view-mountains-256x64.png', local: [-50, 31], tile: 256, speed: 1.1 * 0.55 }, // the mountains slide less than the sky
    band: { file: 'snow-or-cloud-band-256x56.png', local: [-50, 6], tile: 256, speed: 3.2, alpha: 0.7 },
    light: { file: 'window-light-64.png', at: [40, 143], size: [102, 53] },
  },
  // back to front (z from the registration). `hang` is the pin a piece sways around.
  pieces: [
    { file: 'shelf-jars.png', x: 349, y: 24, w: 66, h: 51, z: 13 },
    { file: 'pan-rack.png', x: 346, y: 73, w: 120, h: 56, z: 14 },
    { file: 'herbs-01-16x32.png', x: 187, y: 80, w: 16, h: 32, z: 16, hang: [8, 1] },
    { file: 'herbs-02-16x32.png', x: 199, y: 93, w: 16, h: 32, z: 17, hang: [8, 1] },
    { file: 'sideboard.png', x: 112, y: 104, w: 82, h: 56, z: 18 },
    { file: 'herbs-03-16x32.png', x: 305, y: 53, w: 16, h: 32, z: 18, hang: [8, 1] },
    { file: 'herbs-04-16x32.png', x: 320, y: 67, w: 16, h: 32, z: 19, hang: [8, 1] },
    { file: 'rug-96x64.png', x: 36, y: 202, w: 96, h: 64, z: 22 },
    { file: 'stool.png', x: 154, y: 154, w: 22, h: 23, z: 34 },
    { file: 'stove-service-step.png', x: 183, y: 170, w: 39, h: 26, z: 34.5 }, // the step the athlete stands on at the stove
    { file: 'stove.png', x: 219, y: 123, w: 100, h: 83, z: 35 },
    { file: 'basket.png', x: 202, y: 185, w: 19, h: 19, z: 37 },
    { file: 'table-chairs.png', x: 3, y: 162, w: 144, h: 96, z: 44 },
    { file: 'prep-island.png', x: 351, y: 196, w: 119, h: 72, z: 50 },
  ],
  fire: { file: 'fire-stove.png', frames: 6, embers: 'embers-stove.png', emberFrames: 2, at: [232, 163], size: [8, 7], glow: [236, 166], z: 35.1 },
  steam: { file: 'steam-32x64.png', at: [226, 112], size: [18, 30], z: 35.2 },
  lamps: [
    { lit: 'lamp-hanging-lit.png', unlit: 'lamp-hanging-unlit.png', at: [388, 0], size: [16, 24], halo: { file: 'lamp-halo-48.png', at: [372, 0], size: [48, 48] }, main: true },
    { lit: 'lantern-table-lit.png', unlit: 'lantern-table-unlit.png', at: [29, 171], size: [8, 12] },
  ],
  plates: {
    breakfast: { file: 'plate-meal-breakfast-16x8.png', at: [52, 180] },
    lunch: { file: 'plate-meal-lunch-16x8.png', at: [76, 176] },
    dinner: { file: 'plate-meal-dinner-16x8.png', at: [100, 172] },
  },
  plateSize: [16, 8], plateZ: 60,
  // The athlete: 32 × 48 cels, pivot (16, 44), profile facing right. `pivot` is where the feet stand in the composition.
  athlete: {
    frame: [32, 48], foot: [16, 44],
    stations: {
      chop: { file: 'athlete-chop.png', ms: [95, 90, 95, 70, 90, 110, 100, 100], pivot: [329, 246], scale: 2.8, z: 50.5, focus: 371 },
      stir: { file: 'athlete-stir.png', ms: [110, 110, 110, 110, 110, 110, 110, 110], pivot: [202, 173], scale: 2.5, z: 34.8, focus: 240 },
    },
    react: { file: 'athlete-taste-serve.png', ms: [120, 165, 210, 130, 140, 240] },
  },
};
