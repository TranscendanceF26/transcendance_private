// Owned by crew. "My friends": group tabs, then the selected group's composer and feed (left) with the Today board,
// the week ranking, privacy and `sidebar` (friends and requests) on the right.
import { useEffect, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { useCurrentUser } from '../../../app/session';
import { useBoard } from '../activities/board-hooks';
import { Composer } from './Composer';
import { GroupFeed } from './GroupFeed';
import { GroupInfoDialog } from './GroupInfoDialog';
import { listGroups } from './groups-api';
import type { FeedFilter } from './groups-logic';
import { NewGroupDialog } from './NewGroupDialog';
import { NotificationPrefsBox } from '../notifications/NotificationPrefsBox';
import { SharingBox } from '../activities/SharingBox';
import { TodayBoard } from '../activities/TodayBoard';
import { WeekRanking } from '../activities/WeekRanking';

const KEY = 'sz.group';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* private mode: not remembered, still works */ } };

export function GroupsSection({ sidebar }: { sidebar: ReactNode }) {
  const me = useCurrentUser().data;
  const groups = useQuery({ queryKey: ['groups'], queryFn: listGroups });
  const [chosen, setChosen] = useState<string | null>(read);
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [author, setAuthor] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [info, setInfo] = useState(false);

  const list = groups.data ?? [];
  const current = list.find((g) => g.id === chosen) ?? list[0];
  const select = (id: string) => { setChosen(id); write(id); setAuthor(null); setFilter('all'); };
  // a tap on a notification arrives with the group to open
  const asked = (useLocation().state as { groupId?: string } | null)?.groupId;
  useEffect(() => { if (asked) select(asked); }, [asked]); // eslint-disable-line react-hooks/exhaustive-deps
  const authorName = useBoard(current?.id).data?.members.find((m) => m.id === author)?.displayName ?? '';

  return (
    <div>
      <div role="tablist" aria-label="Groups" className="flex flex-wrap gap-2">
        {list.map((g) => (
          <Button key={g.id} role="tab" aria-selected={g.id === current?.id} primary={g.id === current?.id} className="min-h-10 px-3" onClick={() => select(g.id)}>{g.name} · {g.memberCount}</Button>
        ))}
        <Button className="min-h-10 border-dashed px-3" onClick={() => setCreating(true)}>+ New group</Button>
      </div>

      <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          {groups.isPending && <p className="text-ink/60">Loading…</p>}
          {groups.isError && <div><p role="alert" className="text-red-400">Could not load your groups.</p><Button className="mt-2" onClick={() => void groups.refetch()}>Try again</Button></div>}
          {groups.data && list.length === 0 && (
            <section className="q-board"><span className="q-kicker">No group yet</span><h2>Light the fire</h2><p>Create a group with your friends to share posts and follow each other&apos;s week.</p></section>
          )}
          {current && me && (
            <>
              <section className="q-board" aria-labelledby="gr-name">
                <span className="q-kicker">Group · {current.memberCount} {current.memberCount === 1 ? 'member' : 'members'}</span>
                <h2 id="gr-name">{current.name}</h2>
                <Button className="mb-4 min-h-10 px-3 text-xs" onClick={() => setInfo(true)}>Members and settings</Button>
                <Composer groupId={current.id} />
              </section>
              <GroupFeed
                groupId={current.id} groupName={current.name} meId={me.id} canModerate={current.role === 'OWNER'}
                filter={filter} onFilter={setFilter} author={author} authorName={authorName} onAuthor={setAuthor}
              />
              <GroupInfoDialog groupId={current.id} open={info} onClose={() => setInfo(false)} onGone={() => { setChosen(null); setInfo(false); }} />
            </>
          )}
        </div>

        <div className="space-y-3">
          {current && (
            <>
              <TodayBoard groupId={current.id} selected={author} onSelect={setAuthor} />
              <WeekRanking groupId={current.id} />
            </>
          )}
          <NotificationPrefsBox />
          <SharingBox />
          {sidebar}
        </div>
      </div>

      <NewGroupDialog open={creating} onClose={() => setCreating(false)} onCreated={select} />
    </div>
  );
}
