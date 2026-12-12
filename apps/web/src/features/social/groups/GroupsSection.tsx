// Owned by crew. Groups of "My friends": tabs, new group, composer and feed of the selected group.
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { useCurrentUser } from '../../../app/session';
import { Composer } from './Composer';
import { GroupFeed } from './GroupFeed';
import { GroupInfoDialog } from './GroupInfoDialog';
import { getGroup, listGroups } from './groups-api';
import type { FeedFilter } from './groups-logic';
import { NewGroupDialog } from './NewGroupDialog';

const KEY = 'sz.group';
const read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const write = (v: string) => { try { localStorage.setItem(KEY, v); } catch { /* private mode: not remembered, still works */ } };

export function GroupsSection() {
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

  // member names, only to title "<name>'s posts" when the feed is filtered on one person
  const details = useQuery({ queryKey: ['group', current?.id], queryFn: () => getGroup(current!.id), enabled: !!current && !!author });
  const authorName = details.data?.members.find((m) => m.id === author)?.displayName ?? '';

  return (
    <div>
      <div role="tablist" aria-label="Groups" className="flex flex-wrap gap-2">
        {list.map((g) => (
          <Button key={g.id} role="tab" aria-selected={g.id === current?.id} primary={g.id === current?.id} className="min-h-10 px-3" onClick={() => select(g.id)}>{g.name} · {g.memberCount}</Button>
        ))}
        <Button className="min-h-10 border-dashed px-3" onClick={() => setCreating(true)}>+ New group</Button>
      </div>

      {groups.isPending && <p className="mt-4 text-ink/60">Loading…</p>}
      {groups.isError && <div className="mt-4"><p role="alert" className="text-red-400">Could not load your groups.</p><Button className="mt-2" onClick={() => void groups.refetch()}>Try again</Button></div>}
      {groups.data && list.length === 0 && (
        <section className="q-board mt-4"><span className="q-kicker">No group yet</span><h2>Light the fire</h2><p>Create a group with your friends to share posts and follow each other&apos;s week.</p></section>
      )}

      {current && me && (
        <div className="mt-4">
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
        </div>
      )}

      <NewGroupDialog open={creating} onClose={() => setCreating(false)} onCreated={select} />
    </div>
  );
}
