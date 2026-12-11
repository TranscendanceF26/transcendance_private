// Owned by crew. "My friends": your groups (tabs, composer, feed) on the left; requests and friends on the right.
// (The Today board, the week ranking and the notification preferences from the prototype are later backlog tasks.)
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../ui/Button';
import { PageTitle } from '../../ui/PageTitle';
import { AddFriendDialog } from './friends/AddFriendDialog';
import { Avatar } from './friends/Avatar';
import { ConfirmButton } from './groups/ConfirmButton';
import { acceptRequest, cancelRequest, declineRequest, listFriends, removeFriend } from './friends/friends-api';
import { onlineSummary } from './friends/friends-validation';
import { GroupsSection } from './groups/GroupsSection';
import { PresenceBeacon } from './friends/PresenceBeacon';

const box = 'border border-line bg-surface p-5';

function FriendsColumn() {
  const qc = useQueryClient();
  const [error, setError] = useState('');
  const data = useQuery({ queryKey: ['friends'], queryFn: listFriends, refetchInterval: 30_000 }); // live updates arrive with the WebSocket stretch task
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
        <section className={box} aria-labelledby="fr-req">
          <h2 id="fr-req" className="display text-xl">Requests</h2>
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
        <section className={box} aria-labelledby="fr-list">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="fr-list" className="display text-xl">Friends</h2>
            <span className="text-sm text-ink/60">{onlineSummary(d.friends)}</span>
          </div>
          <p className="mt-1 text-sm text-ink/60">Nobody sees your weight or calories.</p>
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
        </section>
      )}
    </div>
  );
}

export default function FriendsPage() {
  const [adding, setAdding] = useState(false);
  return (
    <div className="mx-auto max-w-[1100px] px-5 py-6">
      <PresenceBeacon />
      <PageTitle title="My friends" word="Crew" />
      <div className="mb-3 flex justify-end"><Button primary onClick={() => setAdding(true)}>Add a friend</Button></div>
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <GroupsSection />
        <FriendsColumn />
      </div>
      <AddFriendDialog open={adding} onClose={() => setAdding(false)} />
    </div>
  );
}
