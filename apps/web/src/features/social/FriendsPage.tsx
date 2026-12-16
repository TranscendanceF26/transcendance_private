// Owned by crew. "My friends", in Quest Mode (Fable's reference: the campfire of the current world): your groups (tabs,
// the group board with the composer, the feed "Around the fire") on the left; the Today board, week ranking, sharing,
// requests and friends on the right. (The notification preferences panel from the prototype is a later backlog task.)
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../ui/Button';
import { QuestRoom } from '../../ui/QuestRoom';
import { AddFriendDialog } from './friends/AddFriendDialog';
import { Avatar } from './Avatar';
import { ConfirmButton } from './ConfirmButton';
import { acceptRequest, cancelRequest, declineRequest, listFriends, removeFriend } from './friends/friends-api';
import { onlineSummary } from './friends/friends-validation';
import { GroupsSection } from './groups/GroupsSection';
import { PresenceBeacon } from './friends/PresenceBeacon';
import { RealtimeBeacon } from './realtime/RealtimeBeacon';
import { usePollingInterval } from './realtime/realtime';

function FriendsColumn({ onAdd }: { onAdd: () => void }) {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const poll = usePollingInterval(30_000);
  const data = useQuery({ queryKey: ['friends'], queryFn: listFriends, refetchInterval: poll }); // paused while the live connection is up
  const act = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => setError(''),
    onError: (e) => setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'),
    onSettled: () => void qc.invalidateQueries({ queryKey: ['friends'] }),
  });
  const busy = act.isPending;
  const d = data.data;
  const hasRequests = !!d && (d.incoming.length > 0 || d.outgoing.length > 0);

  return (
    <div className="space-y-3">
      <div role="alert" className="min-h-5 text-sm text-red-400">{error}</div>
      {data.isPending && <p className="text-ink/60">Loading…</p>}
      {data.isError && <div><p role="alert" className="text-red-400">Could not load your friends.</p><Button className="mt-2" onClick={() => void data.refetch()}>Try again</Button></div>}

      {d && hasRequests && (
        <section className="q-board" aria-labelledby="fr-req">
          <span className="q-kicker">Waiting at the fire</span>
          <h2 id="fr-req">Requests</h2>
          <ul className="mt-3 divide-y divide-line">
            {d.incoming.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <Avatar name={r.from.displayName} url={r.from.avatarUrl} />
                <span className="min-w-0 flex-1 truncate">{r.from.displayName} <span className="text-sm text-ink/60">wants to be your friend</span></span>
                <Button primary disabled={busy} aria-label={`Accept ${r.from.displayName}`} onClick={() => act.mutate(() => acceptRequest(r.id))}>Accept</Button>
                <Button disabled={busy} aria-label={`Decline ${r.from.displayName}`} onClick={() => act.mutate(() => declineRequest(r.id))}>Decline</Button>
              </li>
            ))}
            {d.outgoing.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 py-3">
                <Avatar name={r.to.displayName} url={r.to.avatarUrl} />
                <span className="min-w-0 flex-1 truncate">{r.to.displayName} <span className="text-sm text-ink/60">has not answered yet</span></span>
                <Button disabled={busy} aria-label={`Cancel the request to ${r.to.displayName}`} onClick={() => act.mutate(() => cancelRequest(r.id))}>Cancel</Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {d && (
        <section className="q-board" aria-labelledby="fr-list">
          <span className="q-kicker">Your crew · {onlineSummary(d.friends)}</span>
          <h2 id="fr-list">Friends</h2>
          <Button primary className="mb-2" onClick={onAdd}>+ Add a friend</Button>
          {d.friends.length === 0 ? (
            <p className="mt-4 text-ink/60">No friends yet. Add someone to follow each other&apos;s week.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {d.friends.map((f) => (
                <li key={f.id} className="flex items-center gap-3 py-3">
                  <Avatar name={f.displayName} url={f.avatarUrl} />
                  <span className="min-w-0 flex-1 truncate">{f.displayName}</span>
                  <span className="flex items-center gap-2 text-sm text-ink/60">
                    <span aria-hidden className={`inline-block h-2.5 w-2.5 rounded-full ${f.online ? 'bg-green-400' : 'border border-ink/40'}`} />
                    {f.online ? 'Online' : 'Offline'}
                  </span>
                  <ConfirmButton label="Remove" ariaLabel={`Remove ${f.displayName}`} disabled={busy} onConfirm={() => act.mutate(() => removeFriend(f.id))} />
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm">Nobody sees your weight or calories.</p>
        </section>
      )}
    </div>
  );
}

export default function FriendsPage() {
  const [adding, setAdding] = useState(false);
  return (
    <QuestRoom place="Campfire" title="My Friends" tag="Small groups of friends who follow each other's week. Names and quests only." className="q-friends">
      <PresenceBeacon />
      <RealtimeBeacon />
      <GroupsSection sidebar={<FriendsColumn onAdd={() => setAdding(true)} />} />
      <AddFriendDialog open={adding} onClose={() => setAdding(false)} />
    </QuestRoom>
  );
}
