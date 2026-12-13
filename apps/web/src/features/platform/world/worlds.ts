// Owned by platform. The worlds that have a live scene, by id (the plan pillar's WorldId). A world without a config keeps
// its 2D scene.
import type { WorldConfig } from './config';
import { GRIND } from './grind';
import { PREPREP } from './preprep';

export const WORLD_CONFIGS: Partial<Record<string, WorldConfig>> = { preprep: PREPREP, grind: GRIND };
