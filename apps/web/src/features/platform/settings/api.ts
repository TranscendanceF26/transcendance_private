// Owned by platform. Calls behind Settings, Your data and API keys (apps/api/src/platform/gdpr, public-api).
import type { ApiKeySummary, CreatedApiKey } from '@stepzero/contracts';
import { api } from '../../../app/api';

/** The `message` of an API error body, or a plain sentence. */
export function messageOf(e: unknown): string {
  if (!(e instanceof Error)) return 'Something went wrong. Try again.';
  try {
    const m = (JSON.parse(e.message) as { message?: unknown }).message;
    return Array.isArray(m) ? m.join(' ') : typeof m === 'string' ? m : e.message;
  } catch {
    return e.message || 'Something went wrong. Try again.';
  }
}

/** The file name from `Content-Disposition: attachment; filename="..."`, or a default. */
export function fileNameFrom(disposition: string | null, fallback = 'stepzero-data.json'): string {
  const name = /filename="([^"/\\]+)"/.exec(disposition ?? '')?.[1];
  return name ?? fallback;
}

/** Downloads the export as a file; true when the confirmation email went out. */
export async function downloadMyData(): Promise<boolean> {
  const res = await fetch('/api/platform/data/export', { credentials: 'include' });
  if (!res.ok) throw new Error((await res.text()) || res.statusText);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement('a');
  a.href = url;
  a.download = fileNameFrom(res.headers.get('Content-Disposition'));
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  return res.headers.get('X-Email-Sent') === 'true';
}

export const deleteMyAccount = () => api<{ deleted: boolean; emailed: boolean }>('/platform/data/delete', { method: 'POST', body: JSON.stringify({ confirm: 'DELETE' }) });

export const listApiKeys = () => api<ApiKeySummary[]>('/platform/api-keys');
export const createApiKey = (name: string) => api<CreatedApiKey>('/platform/api-keys', { method: 'POST', body: JSON.stringify({ name }) });
export const revokeApiKey = (id: string) => api<null>(`/platform/api-keys/${id}`, { method: 'DELETE' });

/** "10 Dec 2026", or "never". */
export const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'never');
