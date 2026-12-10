// Owned by platform. Calls the Stepzero API as the person signed in to the connector: their OAuth access token is a
// Stepzero session, sent as the session cookie the API's guard reads (crew's `sz_session`).
import { currentToken } from './auth.js';

export const API = process.env.API_INTERNAL_URL ?? 'http://localhost:3000';
const SESSION_COOKIE = 'sz_session';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = currentToken();
  const res = await fetch(`${API}/api${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(token ? { Cookie: `${SESSION_COOKIE}=${encodeURIComponent(token)}` } : {}), ...init?.headers },
  });
  if (!res.ok) throw new Error(`Stepzero API ${res.status}: ${await res.text()}`);
  const text = await res.text(); // an empty answer is a null result (a rest day has no workout)
  return (text ? JSON.parse(text) : null) as T;
}
