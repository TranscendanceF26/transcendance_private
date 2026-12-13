// Owned by platform. Settings, API keys: keys for the public API (/api/v1, docs at /api/docs). A new key is shown once.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { createApiKeyInput, type CreatedApiKey } from '@stepzero/contracts';
import { Button } from '../../../ui/Button';
import { Field, Input } from '../../../ui/Field';
import { createApiKey, day, listApiKeys, messageOf, revokeApiKey } from './api';

const KEYS = ['platform', 'api-keys'];

function NewKey({ created, onDone }: { created: CreatedApiKey; onDone: () => void }) {
  const [copied, setCopied] = useState('');
  const copy = () =>
    navigator.clipboard.writeText(created.key).then(
      () => setCopied('Copied.'),
      () => setCopied('Copy it by hand: select the key above.'),
    );
  return (
    <div className="mt-4 border border-ink/35 p-4">
      <p className="text-sm">Your new key &quot;{created.name}&quot;. Copy it now: you won&apos;t see it again.</p>
      <code className="mt-2 block break-all border border-line bg-ground p-3 text-sm">{created.key}</code>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button primary onClick={() => void copy()}>Copy</Button>
        <Button onClick={onDone}>Done</Button>
        <span role="status" className="text-sm text-muted">{copied}</span>
      </div>
    </div>
  );
}

export function ApiKeys() {
  const qc = useQueryClient();
  const keys = useQuery({ queryKey: KEYS, queryFn: listApiKeys });
  const [name, setName] = useState(''), [nameError, setNameError] = useState<string>();
  const [created, setCreated] = useState<CreatedApiKey | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: KEYS });
  const create = useMutation({ mutationFn: createApiKey, onSuccess: (k) => { setCreated(k); setName(''); void refresh(); } });
  const revoke = useMutation({ mutationFn: revokeApiKey, onSuccess: () => void refresh() });

  function onCreate(e: FormEvent) {
    e.preventDefault();
    // const check = createApiKeyInput.safeParse({ name });
    // if (!check.success) return setNameError(check.error.issues[0]?.message);
    const trimmed = name.trim();
    if (!trimmed) return setNameError('Give the key a name.');
    if (trimmed.length > 40) return setNameError('At most 40 characters.');
    setNameError(undefined);
    create.mutate(trimmed);
  }

  const error = create.error ?? revoke.error;
  return (
    <div>
      <p className="text-sm text-muted">
        Use your plan and logs from your own scripts and apps. Send a key as <code>Authorization: Bearer &lt;key&gt;</code>, 60 requests a minute.{' '}
        <a href="/api/docs" className="underline hover:text-ink">API documentation</a>
      </p>

      {keys.isPending && <p className="mt-4 text-muted">Loading…</p>}
      {keys.isError && <p role="alert" className="mt-4 text-warn">{messageOf(keys.error)}</p>}
      {keys.data && (keys.data.length === 0 ? <p className="mt-4 text-sm text-muted">No keys yet.</p> : (
        <ul className="mt-4 divide-y divide-line border border-line">
          {keys.data.map((k) => (
            <li key={k.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-3 text-sm">
              <b className="min-w-32 flex-1 break-words">{k.name}</b>
              <code className="text-muted">{k.prefix}…</code>
              <span className="text-muted">Created {day(k.createdAt)}, last used {day(k.lastUsedAt)}</span>
              <Button disabled={revoke.isPending} className="border-warn text-warn" aria-label={`Revoke the key ${k.name}`} onClick={() => revoke.mutate(k.id)}>Revoke</Button>
            </li>
          ))}
        </ul>
      ))}

      {created ? <NewKey created={created} onDone={() => setCreated(null)} /> : (
        <form onSubmit={onCreate} noValidate className="mt-4 flex flex-wrap items-end gap-2">
          <Field className="min-w-48 flex-1" label="Name of a new key" error={nameError}>
            {(a) => <Input {...a} value={name} maxLength={40} placeholder="My spreadsheet" onChange={(e) => setName(e.target.value)} />}
          </Field>
          <Button primary type="submit" disabled={create.isPending}>Create a key</Button>
        </form>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-warn">{messageOf(error)}</p>}
    </div>
  );
}
