// Owned by crew. "New group": a name and at least one friend (the API accepts friends only).
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { Avatar } from './../friends/Avatar';
import { listFriends } from './../friends/friends-api';
import { createGroup } from './groups-api';
import { validateGroupMembers, validateGroupName } from './groups-logic';
import { Modal } from './Modal';

const field = 'w-full border border-line bg-ground px-3 py-3 text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none';

export function NewGroupDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  return <Modal open={open} onClose={onClose} title="New group"><Form onClose={onClose} onCreated={onCreated} /></Modal>;
}

function Form({ onClose, onCreated }: { onClose: () => void; onCreated: (id: string) => void }) {
  const qc = useQueryClient();
  const friends = useQuery({ queryKey: ['friends'], queryFn: listFriends });
  const [name, setName] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const [error, setError] = useState('');
  const create = useMutation({
    mutationFn: () => createGroup(name.trim(), picked),
    onSuccess: (g) => { void qc.invalidateQueries({ queryKey: ['groups'] }); onCreated(g.id); onClose(); },
    onError: (e) => setError(e instanceof Error ? e.message : 'Something went wrong. Try again.'),
  });

  function submit() {
    const err = validateGroupName(name) || validateGroupMembers(picked);
    setError(err);
    if (!err) create.mutate();
  }
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(); }} noValidate>
      <label htmlFor="ng-name" className="mb-1 block text-xs uppercase tracking-wider text-ink/60">Group name</label>
      <input id="ng-name" maxLength={30} placeholder="e.g. Family, Running club" value={name} onChange={(e) => setName(e.target.value)} className={field} />

      <fieldset className="mt-4">
        <legend className="mb-1 text-xs uppercase tracking-wider text-ink/60">Members</legend>
        {friends.isPending && <p className="text-sm text-ink/60">Loading…</p>}
        {friends.isError && <p role="alert" className="text-sm text-red-400">Could not load your friends.</p>}
        {friends.data?.friends.length === 0 && <p className="text-sm text-ink/60">Add a friend first: groups are made of friends.</p>}
        <ul className="divide-y divide-line border border-line empty:hidden">
          {friends.data?.friends.map((f) => (
            <li key={f.id}>
              <label className="flex cursor-pointer items-center gap-3 p-3">
                <Avatar name={f.displayName} url={f.avatarUrl} size={32} />
                <span className="flex-1 truncate">{f.displayName}</span>
                <input type="checkbox" checked={picked.includes(f.id)} onChange={() => toggle(f.id)} aria-label={`Add ${f.displayName}`} />
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      <div role="alert" className="mt-3 min-h-5 text-sm text-red-400">{error}</div>
      <Button primary type="submit" disabled={create.isPending} className="mt-2">Create the group</Button>
    </form>
  );
}
