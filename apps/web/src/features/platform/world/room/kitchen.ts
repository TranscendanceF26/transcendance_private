// Owned by platform. The kitchen of My meals: the approved picture (public/quest/rooms/room-kitchen.webp, 1440 × 810)
// and where things move on it. Every number is a position in that picture, in px.
import type { RoomConfig } from './room';

export const KITCHEN: RoomConfig = {
  id: 'kitchen', picture: '/quest/rooms/room-kitchen.webp', size: [1440, 810], px: 3,
  fires: [
    { mask: '/world-lab/kitchen/stove-fire-mask.png', at: [752, 474], power: 1 }, // the stove's big door: two slanted panes
    { mask: '/world-lab/kitchen/stove-fire-small-mask.png', at: [699, 454], power: 0.75 }, // the small door on its left
  ],
  fireGlow: [[776, 530, 150], [730, 690, 170], [708, 470, 60]], // the door, the floor in front of it, the small door
  steam: { x0: 868, x1: 962, y: 326, rise: 150, count: 16 },
  lamps: [
    { at: [165, 132], r: 150, phase: 0.3 }, // the hanging lantern by the window
    { at: [1312, 152], r: 240, phase: 1.9, main: true }, // the big brass lamp over the counter
    { at: [18, 430], r: 110, phase: 3.1 }, // the lantern on the table
    { at: [455, 318], r: 100, phase: 4.4, main: true }, // the lantern on the sideboard
  ],
  glass: { mask: '/world-lab/kitchen/window-glass-mask.png', at: [133, 154], flakes: 46 },
  motes: [{ zone: [1140, 150, 290, 300], count: 12 }, { zone: [90, 110, 190, 240], count: 7 }, { zone: [400, 250, 150, 170], count: 5 }],
  glints: [[1048, 256], [1098, 266], [1150, 258], [1214, 244], [1300, 250], [1262, 100], [760, 78], [1096, 46], [834, 344], [1336, 388]], // copper pans, jars, the pot's rim, the bottle
  // push-ups on the open floor between the rug and the stove: the pack's 8-cel cycle, near palm at (23, 44)
  athlete: { file: '/world-lab/athlete/athlete-pushup-profile-right.png', frame: [32, 48], pivot: [23, 44], at: [566, 694], scale: 7, ms: [125, 100, 100, 100, 125, 90, 80, 80], restMs: 2600, reps: 6, tint: 'rgba(150,70,24,.14)' },
  narrowFocus: 0.26,
};
