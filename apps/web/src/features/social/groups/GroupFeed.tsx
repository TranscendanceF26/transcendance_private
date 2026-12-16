// Owned by crew. The group feed: All / Posts / Activity, optionally one person, "Load more".
import { useInfiniteQuery } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { ActivityCard } from './activities/ActivityCard';
import { getFeed } from './groups-api';
import type { FeedFilter } from './groups-logic';
import { PostCard } from './PostCard';
import { usePollingInterval } from '../realtime/realtime';

const FILTERS: { key: FeedFilter; label: string }[] = [{ key: 'all', label: 'All' }, { key: 'post', label: 'Posts' }, { key: 'event', label: 'Activity' }];

export function GroupFeed({ groupId, groupName, meId, canModerate, filter, onFilter, author, authorName, onAuthor }: {
  groupId: string; groupName: string; meId: string; canModerate: boolean;
  filter: FeedFilter; onFilter: (f: FeedFilter) => void;
  author: string | null; authorName: string; onAuthor: (id: string | null) => void;
}) {
  const poll = usePollingInterval(30_000);
  const feed = useInfiniteQuery({
    queryKey: ['feed', groupId, filter, author],
    queryFn: ({ pageParam }) => getFeed(groupId, { cursor: pageParam, author: author ?? undefined, kind: filter }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    refetchInterval: poll, // paused while the live connection is up
  });
  const items = feed.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <section className="q-board mt-5" aria-labelledby="gf-title">
      <span className="q-kicker">Activity · {groupName}</span>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 id="gf-title">{author ? (author === meId ? 'Your feed' : `${authorName || 'Their'} feed`) : 'Around the fire'}</h2>
        <div role="group" aria-label="Show" className="flex gap-1">
          {FILTERS.map((f) => <Button key={f.key} className="min-h-10 px-3 text-xs" primary={filter === f.key} aria-pressed={filter === f.key} onClick={() => onFilter(f.key)}>{f.label}</Button>)}
        </div>
      </div>
      {author && <Button className="mt-2 min-h-10 px-3 text-xs" onClick={() => onAuthor(null)}>Show everyone</Button>}

      {feed.isPending && <p className="mt-4 text-ink/60">Loading…</p>}
      {feed.isError && <div className="mt-4"><p role="alert" className="text-red-400">Could not load the feed.</p><Button className="mt-2" onClick={() => void feed.refetch()}>Try again</Button></div>}
      {feed.data && items.length === 0 && (
        <p className="mt-4 text-ink/60">{filter === 'event' ? 'Workouts and meals your friends complete show up here automatically. Nothing yet.' : 'Nothing here yet.'}</p>
      )}

      <ul className="mt-2">
        {items.map((it) => it.kind === 'post'
          ? <PostCard key={`p-${it.id}`} post={it} meId={meId} canModerate={canModerate} onFilterAuthor={onAuthor} />
          : <ActivityCard key={`e-${it.id}`} item={it} meId={meId} />)}
      </ul>
      {feed.hasNextPage && <Button className="mt-3" disabled={feed.isFetchingNextPage} onClick={() => void feed.fetchNextPage()}>{feed.isFetchingNextPage ? 'Loading…' : 'Load more'}</Button>}
    </section>
  );
}
