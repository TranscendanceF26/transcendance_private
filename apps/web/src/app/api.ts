// Owned by platform. fetch wrapper for /api: same origin, cookies included, errors thrown.
export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`/api${path}`, {
    credentials: 'include',
    ...init,
    headers: { 'Content-Type': 'application/json', ...init?.headers },
  });
  if (!res.ok) throw new ApiError(res.status, (await res.text()) || res.statusText);
  const text = await res.text(); // an empty answer is a null result (a rest day has no workout)
  return (text ? JSON.parse(text) : null) as T;
}
