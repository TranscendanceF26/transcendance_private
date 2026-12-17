import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

// Every query's refetchInterval, by the first part of its key.
const polling = vi.hoisted(() => new Map<unknown, unknown>());

vi.mock('@tanstack/react-query', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@tanstack/react-query')>();
  const record = (o: { queryKey: unknown[]; refetchInterval?: unknown }) => {
    polling.set(o.queryKey[0], o.refetchInterval);
    return { isPending: true, isError: false, data: undefined, hasNextPage: false, refetch: () => undefined };
  };
  return { ...actual, useQuery: record, useInfiniteQuery: record };
});
// Rendered on the server, React would read the server snapshot (never connected): read the live state instead.
vi.mock('react', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react')>();
  return { ...actual, useSyncExternalStore: (_subscribe: unknown, getSnapshot: () => unknown) => getSnapshot() };
});

class OpenWebSocket {
  readyState = 0;
  onopen: ((e: object) => void) | null = null;
  onmessage = null;
  onerror = null;
  onclose = null;
  constructor() { queueMicrotask(() => { this.readyState = 1; this.onopen?.({}); }); }
  close() { this.readyState = 3; }
}
vi.stubGlobal('WebSocket', OpenWebSocket);
vi.stubGlobal('window', { location: { protocol: 'https:', host: 'localhost:8443' }, matchMedia: () => ({ matches: false }) });
vi.stubGlobal('document', { visibilityState: 'visible', addEventListener: () => {}, removeEventListener: () => {} });

const { acquireRealtime } = await import('./realtime');
const { default: FriendsPage } = await import('../FriendsPage');
const { GroupFeed } = await import('../groups/GroupFeed');
const { useBoard } = await import('../groups/activities/board-hooks');
const { NotificationBell } = await import('../notifications/NotificationBell');

function Board() { useBoard('g1'); return null; }

describe('polling while the live connection is up', () => {
  it('keeps main\'s intervals: the socket only makes updates faster, never slower', async () => {
    acquireRealtime(() => {});
    await Promise.resolve(); // the socket opens
    const noop = () => {};
    renderToString(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter>
          <FriendsPage />
          <GroupFeed groupId="g1" groupName="Crew" meId="u1" canModerate={false} filter="all" onFilter={noop} author={null} authorName="" onAuthor={noop} />
          <Board />
          <NotificationBell />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(Object.fromEntries(['friends', 'feed', 'board', 'notifications'].map((k) => [k, polling.get(k)])))
      .toEqual({ friends: 30_000, feed: 30_000, board: 60_000, notifications: 30_000 });
  });
});
