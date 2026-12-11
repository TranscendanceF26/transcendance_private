// Owned by crew. Small fetch wrapper for the crew pages: JSON or FormData in, typed JSON out, readable errors.
export class ApiError extends Error {
  constructor(message: string, readonly status: number, readonly errors: Record<string, string> = {}) { super(message); }
}

export async function request<T = void>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', url: string, body?: FormData | Record<string, unknown>): Promise<T> {
  const isForm = body instanceof FormData;
  const res = await fetch(url, {
    method,
    credentials: 'same-origin',
    headers: body && !isForm ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  });
  if (!res.ok) {
    let message = 'Something went wrong. Try again.';
    let errors: Record<string, string> = {};
    if (res.status === 413) message = 'That file is too large.';
    else if (res.status === 429) message = 'Too many attempts. Try again in a few minutes.';
    else {
      try {
        const j = await res.json();
        if (typeof j.message === 'string') message = j.message;
        if (j.errors && typeof j.errors === 'object') errors = j.errors;
      } catch { /* keep the default */ }
    }
    throw new ApiError(message, res.status, errors);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
