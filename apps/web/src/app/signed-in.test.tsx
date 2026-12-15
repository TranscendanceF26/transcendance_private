import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ApiError } from './api';
import { isSignedOut } from './session';
import { Shell } from './Shell';
import { SignedIn } from './SignedIn';

// The render after `GET /api/me` answered: its result is in the cache, and an error is not fetched again on mount.
async function clientWith(me: { user: object } | { error: Error }) {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } });
  await client.prefetchQuery({
    queryKey: ['me'],
    queryFn: () => { if ('error' in me) throw me.error; return me.user; },
    retry: false,
  });
  return client;
}

const page = (client: QueryClient) => renderToString(
  <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={['/data']}>
      <Routes>
        <Route element={<Shell />}>
          <Route path="/data" element={<SignedIn><p>my plan</p></SignedIn>} />
        </Route>
      </Routes>
    </MemoryRouter>
  </QueryClientProvider>,
);

describe('a signed-out visitor', () => {
  it('is never shown a page that needs an account, and gets a way to sign in', async () => {
    const h = page(await clientWith({ error: new ApiError(401, 'Unauthorized') }));
    expect(h).not.toContain('my plan');
    expect(h).toContain('href="/welcome"');
    expect(h).toContain('>Sign in<');
    expect(h).not.toContain('Signed out');
  });

  it('is told apart from a failed read: a 500 or a dropped connection is not a sign-out', () => {
    expect(isSignedOut(new ApiError(401, ''))).toBe(true);
    expect(isSignedOut(new ApiError(500, ''))).toBe(false);
    expect(isSignedOut(new TypeError('Failed to fetch'))).toBe(false);
    expect(isSignedOut(null)).toBe(false);
  });

  it('keeps the page when the read failed for another reason', async () => {
    const h = page(await clientWith({ error: new ApiError(500, 'boom') }));
    expect(h).toContain('my plan');
    expect(h).not.toContain('>Sign in<');
  });
});

describe('a signed-in user', () => {
  it('reaches the page right after signing in, over the earlier 401 (the welcome screen sets the new user)', async () => {
    const client = await clientWith({ error: new ApiError(401, 'Unauthorized') });
    client.setQueryData(['me'], { id: 'u1', displayName: 'Adam', avatarUrl: null });
    expect(page(client)).toContain('my plan');
  });

  it('sees the page, and no sign-in link', async () => {
    const h = page(await clientWith({ user: { id: 'u1', displayName: 'Adam', avatarUrl: null } }));
    expect(h).toContain('my plan');
    expect(h).not.toContain('>Sign in<');
  });
});
