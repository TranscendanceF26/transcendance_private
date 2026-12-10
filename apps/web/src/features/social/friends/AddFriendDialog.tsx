// Owned by crew. "Add a friend": type a name (live search) or an email address. Uses the native <dialog>:
// focus stays inside, Escape closes it, the page behind is inert.
import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '../../../ui/Button';
import { Avatar } from './Avatar';
import { searchUsers, sendRequest, type Relation } from './friends-api';
import { parseFriendQuery, requestMessage } from './friends-validation';

const field = 'w-full border border-line bg-ground px-3 py-3 text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none';

const ACTION: Record<Relation, string> = { none: 'Add', friend: 'Friends', request_sent: 'Request sent', request_received: 'Accept' };

export function AddFriendDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const qc = useQueryClient();
  const [text, setText] = useState('');
  const [term, setTerm] = useState(''); // debounced
  const [touched, setTouched] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    if (!open) { setText(''); setTerm(''); setTouched(false); setMsg({}); }
  }, [open]);

  useEffect(() => { const t = setTimeout(() => setTerm(text), 300); return () => clearTimeout(t); }, [text]);

  const parsed = parseFriendQuery(text);
  const searchTerm = parseFriendQuery(term);
  const results = useQuery({
    queryKey: ['friend-search', searchTerm.kind === 'name' ? searchTerm.value : ''],
    queryFn: () => searchUsers((searchTerm as { value: string }).value),
    enabled: open && searchTerm.kind === 'name',
  });

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['friends'] }); void qc.invalidateQueries({ queryKey: ['friend-search'] }); };
  const send = useMutation({
    mutationFn: sendRequest,
    onSuccess: (r) => { setMsg({ ok: requestMessage(r.status) }); refresh(); },
    onError: (e) => setMsg({ error: e instanceof Error ? e.message : 'Something went wrong. Try again.' }),
  });
  function submitEmail() {
    setTouched(true);
    setMsg({});
    if (parsed.kind === 'error') return;
    if (parsed.kind === 'email') send.mutate({ email: parsed.value });
  }

  const inputError = touched && parsed.kind === 'error' ? parsed.message : '';
  const busy = send.isPending;

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="af-title" className="m-auto w-[min(92vw,28rem)] border border-line bg-surface p-5 text-ink backdrop:bg-black/60">
      <div className="flex items-center justify-between">
        <h2 id="af-title" className="display text-xl">Add a friend</h2>
        <Button onClick={onClose}>Close</Button>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); submitEmail(); }} noValidate className="mt-4">
        <label htmlFor="af-q" className="mb-1 block text-xs uppercase tracking-wider text-ink/60">Name or email</label>
        <input id="af-q" autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); setMsg({}); }} onBlur={() => setTouched(true)} aria-invalid={!!inputError} className={field} />
        <div role={inputError || msg.error ? 'alert' : 'status'} className={`mt-2 min-h-5 text-sm ${inputError || msg.error ? 'text-red-400' : 'text-ink/60'}`}>{inputError || msg.error || msg.ok}</div>

        {parsed.kind === 'email' && <Button primary type="submit" disabled={busy} className="mt-2">Send request</Button>}
      </form>

      {parsed.kind === 'name' && (
        <ul className="mt-2 divide-y divide-line border border-line">
          {results.isFetching && <li className="p-3 text-sm text-ink/60">Searching…</li>}
          {results.isError && <li role="alert" className="p-3 text-sm text-red-400">Search failed. Try again.</li>}
          {results.data?.length === 0 && !results.isFetching && <li className="p-3 text-sm text-ink/60">Nobody found with that name.</li>}
          {results.data?.map((u) => (
            <li key={u.id} className="flex items-center gap-3 p-3">
              <Avatar name={u.displayName} url={u.avatarUrl} />
              <span className="min-w-0 flex-1 truncate">{u.displayName}</span>
              <Button
                primary={u.relation === 'none' || u.relation === 'request_received'}
                disabled={busy || u.relation === 'friend' || u.relation === 'request_sent'}
                aria-label={`${ACTION[u.relation]}: ${u.displayName}`}
                onClick={() => { setMsg({}); send.mutate({ userId: u.id }); }} // for a received request the server accepts it (you both want it)
              >{ACTION[u.relation]}</Button>
            </li>
          ))}
        </ul>
      )}
    </dialog>
  );
}
