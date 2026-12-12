// Owned by crew. Settings: the prototype's #v-settings. Crew's sections (profile, avatar, language, password) first,
// then every other pillar's registered SettingsSection.
import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { CurrentUser } from '@stepzero/contracts';
import { useCurrentUser } from '../../app/session';
import { Button } from '../../ui/Button';
import { PageTitle } from '../../ui/PageTitle';
import { changePassword, logout, removeAvatar, updateProfile, uploadAvatar } from './settings/settings-api';
import { useSettingsSections } from './settings/settings-sections';
import { validateAvatarFile, validateDisplayName, validatePasswordChange } from './settings/settings-validation';
import { clearOfflineData } from '../../pwa/register';

const field = 'w-full border border-line bg-ground px-3 py-3 text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none';
const label = 'mb-1 block text-xs uppercase tracking-wider text-ink/60';
const LANGS: { code: CurrentUser['locale']; name: string }[] = [{ code: 'en', name: 'English' }, { code: 'fr', name: 'Français' }, { code: 'es', name: 'Español' }];

function Box({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-3 border border-line bg-surface p-5">
      <h2 className="display text-xl">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

/** One live line for success or error, announced to screen readers. */
function Status({ ok, error }: { ok?: string; error?: string }) {
  return <div role={error ? 'alert' : 'status'} className={`mt-3 min-h-5 text-sm ${error ? 'text-red-400' : 'text-ink/60'}`}>{error || ok}</div>;
}

function ProfileBox({ me }: { me: CurrentUser }) {
  const qc = useQueryClient();
  const [name, setName] = useState(me.displayName);
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const apply = (u: CurrentUser) => qc.setQueryData(['me'], u);
  async function run(fn: () => Promise<CurrentUser>, ok: string) {
    setBusy(true);
    try { apply(await fn()); setMsg({ ok }); } catch (e) { setMsg({ error: e instanceof Error ? e.message : 'Something went wrong. Try again.' }); } finally { setBusy(false); }
  }

  function saveName(e: FormEvent) {
    e.preventDefault();
    const err = validateDisplayName(name);
    if (err) return setMsg({ error: err });
    void run(() => updateProfile({ displayName: name.trim() }), 'Saved.');
  }
  function pickFile(file: File | undefined) {
    if (!file) return;
    const err = validateAvatarFile(file);
    if (err) return setMsg({ error: err });
    void run(() => uploadAvatar(file), 'Photo updated.');
    if (fileRef.current) fileRef.current.value = '';
  }

  return (
    <Box title="Profile">
      <div className="mb-5 flex items-center gap-4">
        {me.avatarUrl ? (
          <img src={me.avatarUrl} alt="Your photo" className="h-20 w-20 border border-line object-cover" />
        ) : (
          <div aria-hidden className="display grid h-20 w-20 place-items-center border border-line text-3xl">{(me.displayName || '?').slice(0, 1).toUpperCase()}</div>
        )}
        <div className="flex flex-wrap gap-2">
          <input ref={fileRef} id="s-photo" type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0])} />
          <Button disabled={busy} onClick={() => fileRef.current?.click()}>{me.avatarUrl ? 'Change photo' : 'Add a photo'}</Button>
          {me.avatarUrl && <Button disabled={busy} onClick={() => void run(removeAvatar, 'Photo removed.')}>Remove</Button>}
        </div>
      </div>

      <form onSubmit={saveName} noValidate>
        <label htmlFor="s-name" className={label}>First name</label>
        <div className="flex gap-2">
          <input id="s-name" autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} className={field} />
          <Button primary type="submit" disabled={busy}>Save</Button>
        </div>
      </form>

      <div className="mt-4">
        <label htmlFor="s-lang" className={label}>Language</label>
        <select id="s-lang" value={me.locale} disabled={busy} className={field}
          onChange={(e) => void run(() => updateProfile({ locale: e.target.value as CurrentUser['locale'] }), 'Language saved.')}>
          {LANGS.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
        </select>
      </div>
      <Status {...msg} />
    </Box>
  );
}

function PasswordBox() {
  const [v, setV] = useState({ current: '', next: '', confirm: '' });
  const [msg, setMsg] = useState<{ ok?: string; error?: string }>({});
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof v) => (e: { target: { value: string } }) => setV((s) => ({ ...s, [k]: e.target.value }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const err = validatePasswordChange(v);
    if (err) return setMsg({ error: err });
    setBusy(true);
    try {
      await changePassword(v.current, v.next);
      setV({ current: '', next: '', confirm: '' });
      setMsg({ ok: 'Password changed. Your other devices were signed out.' });
    } catch (e2) {
      setMsg({ error: e2 instanceof Error ? e2.message : 'Something went wrong. Try again.' });
    } finally { setBusy(false); }
  }

  return (
    <Box title="Password">
      <form onSubmit={submit} noValidate aria-busy={busy}>
        <div className="grid gap-3 md:grid-cols-3">
          <div><label htmlFor="s-pw0" className={label}>Current password</label><input id="s-pw0" type="password" autoComplete="current-password" value={v.current} onChange={set('current')} className={field} /></div>
          <div><label htmlFor="s-pw1" className={label}>New password</label><input id="s-pw1" type="password" autoComplete="new-password" placeholder="At least 10 characters" value={v.next} onChange={set('next')} className={field} /></div>
          <div><label htmlFor="s-pw2" className={label}>Repeat new password</label><input id="s-pw2" type="password" autoComplete="new-password" value={v.confirm} onChange={set('confirm')} className={field} /></div>
        </div>
        <Status {...msg} />
        <Button primary type="submit" disabled={busy} className="mt-2">Change password</Button>
      </form>
    </Box>
  );
}

export default function SettingsPage() {
  const me = useCurrentUser();
  const sections = useSettingsSections();
  const qc = useQueryClient();
  const navigate = useNavigate();

  async function onLogout() {
    try { await logout(); } finally {
      qc.clear();
      clearOfflineData();
      navigate('/welcome', { replace: true });
    }
  }

  return (
    <div className="mx-auto max-w-[860px] px-5 py-6">
      <PageTitle title="Settings" word="Profile" />
      <div className="flex justify-end"><Button onClick={() => void onLogout()}>Log out</Button></div>
      {me.isPending && <p className="mt-4 text-ink/60">Loading…</p>}
      {me.isError && <p role="alert" className="mt-4 text-red-400">Could not load your profile. Reload the page.</p>}
      {me.data && (
        <>
          <ProfileBox key={me.data.id} me={me.data} />
          <PasswordBox />
        </>
      )}
      {[...sections].sort((a, b) => a.order - b.order).map((s) => (
        <Box key={s.id} title={s.title}><s.element /></Box>
      ))}
    </div>
  );
}
