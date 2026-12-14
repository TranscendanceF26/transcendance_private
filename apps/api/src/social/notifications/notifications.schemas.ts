import { z } from 'zod';

export const NOTIFICATION_KINDS = ['done', 'miss', 'social', 'rank'] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const prefsSchema = z
  .object({ done: z.boolean(), miss: z.boolean(), social: z.boolean(), rank: z.boolean() })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update.' });

export const listQuerySchema = z.object({ limit: z.coerce.number().int().min(1).max(100).default(30) });

// The server calls this address when it sends a push: only the known push services are accepted, never an internal host.
const DEFAULT_HOSTS = ['fcm.googleapis.com', 'updates.push.services.mozilla.com', 'push.services.mozilla.com', 'web.push.apple.com', 'push.apple.com', 'notify.windows.com'];

export function isAllowedPushEndpoint(raw: string, extraHosts: string = process.env.PUSH_ENDPOINT_HOSTS ?? ''): boolean {
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  if (u.protocol !== 'https:' || u.username || u.password || (u.port && u.port !== '443')) return false;
  const host = u.hostname.toLowerCase();
  const allowed = [...DEFAULT_HOSTS, ...extraHosts.split(',').map((h) => h.trim().toLowerCase()).filter(Boolean)];
  return allowed.some((h) => host === h || host.endsWith(`.${h}`));
}

export const subscribeSchema = z.object({
  endpoint: z.string().max(2000).refine((e) => isAllowedPushEndpoint(e), { message: 'This push service is not supported.' }),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});
export const unsubscribeSchema = z.object({ endpoint: z.string().min(1).max(2000) });
