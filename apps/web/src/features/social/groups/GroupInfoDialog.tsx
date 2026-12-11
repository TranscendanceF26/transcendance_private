// Owned by crew. A group's members and settings. Owner: rename, add friends, remove members, delete. Everyone: leave.
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { Avatar } from './../friends/Avatar';
import { ConfirmButton } from './ConfirmButton';
import { listFriends } from './../friends/friends-api';
import { addMembers, deleteGroup, getGroup, leaveGroup, removeMember, renameGroup } from './groups-api';
import { validateGroupName } from './groups-logic';
import { Modal } from './Modal';

const field = 'w-full border border-line bg-ground px-3 py-3 text-ink focus:border-ink focus:outline-none';

export function GroupInfoDialog({ groupId, open, onClose, onGone }: { groupId: string; open: boolean; onClose: () => void; onGone: () => void }) {
  return <Modal open={open} onClose={onClose} title="Group"><Body groupId={groupId} onClose={onClose} onGone={onGone} /></Modal>;
}

function Body({ groupId, onClose, onGone }: { groupId: string; onClose: () => void; onGone: () => void }) {
  const qc = useQueryClient();
  const group = useQuery({ queryKey: ['group', groupId], queryFn: () => getGroup(groupId) });
  const friends = useQuery({ queryKey: ['friends'], queryFn: listFriends });
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState<string[]>([]);

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['group', groupId] }); void qc.invalidateQueries({ queryKey: ['groups'] }); };
  const run = useMutation({
    mutationFn: (fn: () => Promise<unknown>) => fn(),
    onSuccess: () => { setError(''); refresh(); },
    onError: (e) => setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'),
  });
  const leave = useMutation({ mutationFn: () => leaveGroup(groupId), onSuccess: () => { refresh(); onClose(); onGone(); }, onError: (e) => setError(e instanceof Error ? e.message : 'Something went wrong.') });
  const del = useMutation({ mutationFn: () => deleteGroup(groupId), onSuccess: () => { refresh(); onClose(); onGone(); }, onError: (e) => setError(e instanceof Error ? e.message : 'Something went wrong.') });

  if (group.isPending) return <p className="text-ink/60">Loading…</p>;
  if (group.isError) return <p role="alert" className="text-red-400">Could not load this group.</p>;
  const g = group.data;
  const owner = g.role === 'OWNER';
  const inGroup = new Set(g.members.map((m) => m.id));
  const candidates = (friends.data?.friends ?? []).filter((f) => !inGroup.has(f.id));
  const current = name ?? g.name;

  return (
    <div>
      {owner ? (
        <form onSubmit={(e) => { e.preventDefault(); const err = validateGroupName(current); setError(err); if (!err) run.mutate(() => renameGroup(groupId, current.trim())); }} noValidate>
          <label htmlFor="gi-name" className="mb-1 block text-xs uppercase tracking-wider text-ink/60">Group name</label>
          <div className="flex gap-2">
            <input id="gi-name" maxLength={30} value={current} onChange={(e) => setName(e.target.value)} className={field} />
            <Button primary type="submit" disabled={run.isPending}>Save</Button>
          </div>
        </form>
      ) : <p className="display text-lg">{g.name}</p>}

      <h3 className="mt-5 text-xs uppercase tracking-wider text-ink/60">{g.memberCount} members</h3>
      <ul className="mt-2 divide-y divide-line border border-line">
        {g.members.map((m) => (
          <li key={m.id} className="flex items-center gap-3 p-3">
            <Avatar name={m.displayName} url={m.avatarUrl} size={32} />
            <span className="flex-1 truncate">{m.displayName}{m.role === 'OWNER' && <span className="ml-2 text-xs text-ink/60">owner</span>}</span>
            {owner && m.role !== 'OWNER' && <ConfirmButton label="Remove" confirmLabel="Confirm" ariaLabel={`Remove ${m.displayName}`} disabled={run.isPending} onConfirm={() => run.mutate(() => removeMember(groupId, m.id))} />}
          </li>
        ))}
      </ul>

      {owner && candidates.length > 0 && (
        <div className="mt-5">
          <h3 className="text-xs uppercase tracking-wider text-ink/60">Add friends</h3>
          <ul className="mt-2 divide-y divide-line border border-line">
            {candidates.map((f) => (
              <li key={f.id}>
                <label className="flex cursor-pointer items-center gap-3 p-3">
                  <Avatar name={f.displayName} url={f.avatarUrl} size={32} />
                  <span className="flex-1 truncate">{f.displayName}</span>
                  <input type="checkbox" aria-label={`Add ${f.displayName}`} checked={adding.includes(f.id)} onChange={() => setAdding((a) => (a.includes(f.id) ? a.filter((x) => x !== f.id) : [...a, f.id]))} />
                </label>
              </li>
            ))}
          </ul>
          <Button className="mt-2" disabled={run.isPending || adding.length === 0} onClick={() => run.mutate(async () => { await addMembers(groupId, adding); setAdding([]); })}>Add to the group</Button>
        </div>
      )}

      <div role="alert" className="mt-3 min-h-5 text-sm text-red-400">{error}</div>
      <div className="mt-2 flex flex-wrap gap-2">
        <ConfirmButton label="Leave group" confirmLabel="Confirm leave" disabled={leave.isPending} onConfirm={() => leave.mutate()} />
        {owner && <ConfirmButton label="Delete group" confirmLabel="Confirm delete" disabled={del.isPending} onConfirm={() => del.mutate()} />}
      </div>
    </div>
  );
}
