// Owned by claude (Goal 4). What the five Quest Kit cards share on the server: one view bundle (ui://stepzero/kit.html)
// that draws the card named in structuredContent.card, the text every tool also answers with, and honest errors.
import { readFile } from 'node:fs/promises';
import { registerAppResource, RESOURCE_MIME_TYPE } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { appUrl } from '../auth.js';
import type { KitCard } from './types.js';

export const KIT_URI = 'ui://stepzero/kit.html';
const html = new URL('../../dist/views/kit.html', import.meta.url); // built by `vite build`

/** Opens the card (the model can call it, and so can the card to refresh). */
export const opens = { ui: { resourceUri: KIT_URI } };
/** Only the card can call it: hidden from the model. Visibility is not authorization: the API checks every call. */
export const appOnly = { ui: { resourceUri: KIT_URI, visibility: ['app' as const] } };

export const fmt = (n: number) => n.toLocaleString('en-GB');
export const site = () => appUrl();

/** A card: text that answers on its own (Claude reads it; hosts without MCP Apps show it) and the data the view draws. */
export const show = (card: KitCard, text: string) => ({ content: [{ type: 'text' as const, text }], structuredContent: { ...card } });
export const say = (text: string) => ({ content: [{ type: 'text' as const, text }] });

/** The API's own message ("No dinner planned on …"), or a plain sentence with what to do next. Never a stack or a token. */
export function reason(e: unknown): string {
  const m = /^Stepzero API (\d+): (.*)$/s.exec(e instanceof Error ? e.message : '');
  if (!m) return 'Stepzero did not answer. Try again in a moment.';
  const status = Number(m[1]);
  let msg = '';
  try { const j = JSON.parse(m[2]!) as { message?: string | string[] }; msg = Array.isArray(j.message) ? j.message.join(' ') : (j.message ?? ''); } catch { /* not JSON */ }
  if (status === 401) return 'Your Stepzero sign-in expired: reconnect the Stepzero connector.';
  if (status === 403) return msg || "You don't have access to that.";
  if (status === 429) return 'Too many requests: wait a minute, then try again.';
  if (status >= 500) return 'Stepzero is unavailable right now. Nothing was saved: try again in a moment.';
  return msg || 'Stepzero refused that request.';
}
/** Runs a tool; a failure becomes an error result the card and Claude can both read. */
export async function safe<T extends { content: { type: 'text'; text: string }[] }>(run: () => Promise<T>) {
  try { return await run(); } catch (e) { return { isError: true as const, content: [{ type: 'text' as const, text: reason(e) }] }; }
}

export function registerKit(server: McpServer) {
  const origin = site();
  registerAppResource(server, 'Stepzero Quest Kit', KIT_URI, { mimeType: RESOURCE_MIME_TYPE }, async () => ({
    contents: [{
      uri: KIT_URI, mimeType: RESOURCE_MIME_TYPE, text: await readFile(html, 'utf8'),
      // the exercise clips are the only thing the card loads from outside its own file
      _meta: { ui: { csp: { resourceDomains: [origin] } } },
    }],
  }));
}
