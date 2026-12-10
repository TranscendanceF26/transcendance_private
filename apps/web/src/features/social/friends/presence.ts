export const HEARTBEAT_MS = 60_000;

/** Tell the server we are here, but only while the tab is visible and never let a failure surface. */
export async function pingIfVisible(visibility: string, send: () => Promise<unknown>): Promise<boolean> {
  if (visibility !== 'visible') return false;
  try { await send(); return true; } catch { return false; }
}
