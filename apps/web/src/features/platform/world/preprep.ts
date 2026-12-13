// Owned by platform. The Pre-prep world as DATA: units, route, anchors, ruins, weather. The stage (stage.ts) reads only
// this, so another world (The Grind…) is another config, not another engine. Version it like the brief's scene.json.
//
// Coordinate system: metres, +Y up, the athlete walks towards −Z (into the valley). Ground height comes from heightAt()
// below and nowhere else: the terrain mesh, the athlete's feet, the props and the debug view all sample the same function.

export interface Ruin { name: string; x: number; z: number; w: number; h: number; d: number; moss?: boolean; rot?: number }
export interface WorldConfig {
  id: string; version: number;
  /** Route centreline control points [x, z], near → far. The stage smooths them and measures arc length. */
  route: [number, number][];
  /** Half width of the walkable ribbon around the centreline. */
  halfWidth: number;
  /** Named stops along the route, as a fraction of its length. The last one is where the athlete settles. */
  anchors: { name: string; at: number }[];
  ruins: Ruin[];
  arch: { x: number; z: number; gap: number; h: number; rot: number };
  banner: { x: number; y: number; z: number };
  cairn: { x: number; z: number };
  wind: { x: number; z: number; base: number };
  fog: { color: string; near: number; far: number };
  poster: string;
}

export const PREPREP: WorldConfig = {
  id: 'preprep', version: 1,
  route: [[0.6, 12], [0.2, 8], [-1.0, 4.5], [-2.0, 1], [-1.4, -2.5], [0.4, -5.5], [2.0, -8.5], [2.5, -11.5], [2.45, -14], [2.2, -16.3]],
  halfWidth: 0.95,
  anchors: [{ name: 'trailhead', at: 0 }, { name: 'banner tower', at: 0.3 }, { name: 'old arch', at: 0.82 }, { name: 'lookout cairn', at: 1 }],
  ruins: [
    { name: 'banner tower', x: -5.4, z: 4.2, w: 1.7, h: 6.4, d: 1.7, moss: true },
    { name: 'tower stub', x: -7.2, z: 5.0, w: 1.3, h: 2.6, d: 1.4, moss: true },
    { name: 'mid pillar', x: 4.6, z: 1.6, w: 1.3, h: 3.0, d: 1.3, moss: true },
    { name: 'broken column', x: -3.9, z: -0.4, w: 0.55, h: 2.1, d: 0.55 },
    { name: 'broken column 2', x: -4.6, z: -3.2, w: 0.5, h: 1.3, d: 0.5 },
    { name: 'low wall', x: 4.6, z: 6.4, w: 3.4, h: 1.0, d: 0.8, moss: true, rot: 0.25 },
    { name: 'low wall 2', x: -3.4, z: 9.2, w: 2.6, h: 0.8, d: 0.8, moss: true, rot: -0.3 },
    { name: 'far block', x: 5.6, z: -6.0, w: 1.6, h: 1.5, d: 1.2, moss: true, rot: 0.4 },
  ],
  arch: { x: 2.5, z: -11.4, gap: 2.6, h: 3.7, rot: 0.02 },
  banner: { x: -4.35, y: 5.3, z: 4.2 },
  cairn: { x: 3.7, z: -17.0 },
  wind: { x: 1, z: 0.15, base: 1 },
  fog: { color: '#93a4c6', near: 24, far: 110 },
  poster: '/world-lab/preprep/still.webp',
};

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The one ground function of the world. `d` is the distance to the route centreline (the ribbon is kept smooth). */
export function heightAt(x: number, z: number, d: number) {
  const roll = 0.45 * Math.sin(z * 0.17 + 0.4); // the trail itself rises and falls
  const bumps = (Math.sin(x * 0.36 + 1.3) * Math.cos(z * 0.29) * 0.42 + Math.sin(x * 0.93 + z * 0.71) * 0.13) * smooth(0.9, 3.2, d);
  const side = smooth(9, 26, Math.abs(x)) * 2.2; // low shoulders left and right
  const cliff = smooth(-18.5, -27, z) * 8.5; // the ledge drops into the valley
  return roll + bumps + side - cliff;
}
