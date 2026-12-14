// Owned by platform. The worlds that have a live scene, by id (the plan pillar's WorldId). A world without a config keeps
// its 2D scene.
import type { WorldConfig } from './config';
import { DISNEY } from './disney';
import { GRIND } from './grind';
import { LEANBULK } from './leanbulk';
import { PREPREP } from './preprep';
import { RESET } from './reset';
import { REVERSE } from './reverse';
import { STEPZERO } from './stepzero';

export const WORLD_CONFIGS: Partial<Record<string, WorldConfig>> = { preprep: PREPREP, grind: GRIND, reverse: REVERSE, stepzero: STEPZERO, leanbulk: LEANBULK, reset: RESET, disney: DISNEY };
