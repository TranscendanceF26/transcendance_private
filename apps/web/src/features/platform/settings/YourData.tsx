// Owned by platform. Settings, Your data (prototype #v-settings): download everything, delete the account (type
// DELETE), redo the onboarding. Both actions send a confirmation email.
import { useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { deleteAccountInput } from '@stepzero/contracts';
import { clearOfflineData } from '../../../pwa/register';
import { Button } from '../../../ui/Button';
import { Field, Input } from '../../../ui/Field';
import { deleteMyAccount, downloadMyData, messageOf } from './api';

export function YourData() {
  const qc = useQueryClient(), navigate = useNavigate();
  const [busy, setBusy] = useState(false), [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState(''), [typedError, setTypedError] = useState<string>();
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});

  async function download() {
    setBusy(true);
    setMsg({});
    try {
      const emailed = await downloadMyData();
      setMsg({ ok: emailed ? 'Downloaded. We emailed you a confirmation.' : 'Downloaded.' });
    } catch (e) {
      setMsg({ error: messageOf(e) });
    } finally {
      setBusy(false);
    }
  }

  async function remove(e: FormEvent) {
    e.preventDefault();
    // const check = deleteAccountInput.safeParse({ confirm: typed.trim() });
    // if (!check.success) return setTypedError(check.error.issues[0]?.message);
    if (typed.trim() !== 'DELETE') return setTypedError('Type DELETE to confirm.');
    setTypedError(undefined);
    setBusy(true);
    try {
      await deleteMyAccount();
      qc.clear();
      await clearOfflineData();
      navigate('/welcome', { replace: true });
    } catch (err) {
      setMsg({ error: messageOf(err) });
      setBusy(false);
    }
  }

  return (
    <div>
      <p className="text-sm text-muted">Health data is only used to build your plan. Download it or delete everything at any time.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={busy} onClick={() => void download()}>Download my data</Button>
        <Button disabled={busy} className="border-warn text-warn" aria-expanded={confirming} onClick={() => setConfirming(true)}>Delete my account</Button>
        <Link to="/onboarding" className="inline-flex min-h-12 items-center justify-center px-5 text-sm font-bold uppercase tracking-wide underline">Redo onboarding</Link>
      </div>

      {confirming && (
        <form onSubmit={(e) => void remove(e)} noValidate className="mt-4 border border-warn p-4">
          <h3 className="display text-lg">Delete your account?</h3>
          <p className="mt-2 text-sm">All your logs, plans, chats, friends, posts and profile are erased now, and backups within 30 days. This can&apos;t be undone. We&apos;ll email you a confirmation.</p>
          <Field className="mt-3" label="Type DELETE to confirm" error={typedError}>
            {(a) => <Input {...a} autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />}
          </Field>
          <div className="mt-3 flex justify-end gap-2">
            <Button disabled={busy} onClick={() => { setConfirming(false); setTyped(''); setTypedError(undefined); }}>Cancel</Button>
            <Button type="submit" disabled={busy} className="border-warn text-warn">Delete</Button>
          </div>
        </form>
      )}
      <p role={msg.error ? 'alert' : 'status'} className={`mt-3 min-h-5 text-sm ${msg.error ? 'text-warn' : 'text-muted'}`}>{msg.error ?? msg.ok}</p>
    </div>
  );
}
