// Owned by platform. Calls the Stepzero API. Until OAuth lands, the API answers as the seeded dev user (DEV_AUTH=true).
const API = process.env.API_INTERNAL_URL ?? 'http://localhost:3000';

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}/api${path}`, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } });
  if (!res.ok) throw new Error(`Stepzero API ${res.status}: ${await res.text()}`);
  const text = await res.text(); // an empty answer is a null result (a rest day has no workout)
  return (text ? JSON.parse(text) : null) as T;
}
