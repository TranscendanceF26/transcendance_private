// Owned by plan. What the service worker keeps for offline use: the pages a user needs in the gym or the kitchen (today's
// workout, the week's workouts and meals, one recipe, the shopping list). Only GET requests, and only these paths: never
// the account, auth, coach, progress or anything that writes.
export const OFFLINE_API: RegExp[] = [
  /^\/api\/plan\/status$/,
  /^\/api\/plan\/today$/,
  /^\/api\/plan\/workouts(\/.*)?$/,
  /^\/api\/plan\/meals(\/[^/]+\/[^/]+)?$/,
  /^\/api\/plan\/shopping-list$/,
];

export const isOfflineApi = (method: string, pathname: string) => method === 'GET' && OFFLINE_API.some((r) => r.test(pathname));

/** Name of the cache holding the user's plan pages. Removed on sign-out (clearOfflineData). */
export const PLAN_CACHE = 'stepzero-plan';
