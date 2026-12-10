// Owned by platform. What the "Use with Claude" page shows: the connector address, what to paste in each client, and
// the apps connected with OAuth (GET/DELETE /api/platform/connections).
import { api } from '../../../app/api';

export interface ConnectedApp {
  id: string;
  app: string;
  connectedAt: string;
  refreshedAt: string | null;
}

/** The MCP server sits behind the same nginx as the app, at /mcp. */
export const connectorUrl = (origin: string) => `${origin.replace(/\/+$/, '')}/mcp`;

export const claudeCodeCommand = (url: string) => `claude mcp add --transport http stepzero ${url}`;

export const clientConfig = (url: string) => JSON.stringify({ mcpServers: { stepzero: { type: 'http', url } } }, null, 2);

/** True for an address only this computer can open: the Claude app connects from the internet and can't reach it. */
export function isLocal(url: string): boolean {
  try {
    return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}

export const listConnections = () => api<ConnectedApp[]>('/platform/connections');
export const disconnect = (id: string) => api<null>(`/platform/connections/${encodeURIComponent(id)}`, { method: 'DELETE' });

/** "Connected · Claude, since 10 Dec" or "Not connected yet". */
export function status(apps: ConnectedApp[] | undefined): string {
  if (!apps?.length) return 'Not connected yet';
  const first = apps[apps.length - 1]!;
  const since = new Date(first.connectedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return `Connected · ${[...new Set(apps.map((a) => a.app))].join(', ')}, since ${since}`;
}
