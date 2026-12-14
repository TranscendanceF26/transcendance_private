// Owned by crew. "Notifications": which of the four types you get, and phone (web push) notifications.
import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getNotificationPrefs, getPushKey, setNotificationPrefs, type NotificationKind } from './notifications-api';
import { PREF_ROWS } from './notifications-logic';
import { currentSubscription, disablePush, enablePush, isTouchFirstDevice, pushSupported } from './push';

export function NotificationPrefsBox() {
  const qc = useQueryClient();
  const prefs = useQuery({ queryKey: ['notif-prefs'], queryFn: getNotificationPrefs });
  const save = useMutation({
    mutationFn: (patch: Partial<Record<NotificationKind, boolean>>) => setNotificationPrefs(patch),
    onSuccess: (p) => { qc.setQueryData(['notif-prefs'], p); void qc.invalidateQueries({ queryKey: ['notifications'] }); },
  });

  // Device notifications: offered on phones and tablets only. On a computer the row is hidden, unless this browser is
  // already subscribed (then it stays, so that it can be turned off). Needs browser support and VAPID keys on the server (404 otherwise).
  const touch = isTouchFirstDevice();
  const [phoneOn, setPhoneOn] = useState(false);
  const [phoneMsg, setPhoneMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (pushSupported()) void currentSubscription().then((s) => setPhoneOn(!!s)).catch(() => undefined); }, []);
  const offered = pushSupported() && (touch || phoneOn);
  const key = useQuery({ queryKey: ['push-key'], queryFn: getPushKey, enabled: offered, retry: false, staleTime: Infinity });

  async function togglePhone(on: boolean) {
    setBusy(true); setPhoneMsg('');
    try {
      if (on) {
        const r = await enablePush();
        if (r === 'denied') setPhoneMsg('Notifications are blocked. Allow them in your browser settings, then try again.');
        setPhoneOn(r === 'enabled');
      } else { await disablePush(); setPhoneOn(false); }
    } catch (e) { setPhoneMsg(e instanceof Error ? e.message : 'Something went wrong. Try again.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="q-board" aria-labelledby="np-title">
      {touch && <h2 id="np-title" className="display text-xl">Notifications</h2>}
      {!touch && <h2 id="np-title" className="display text-xl">Notifica-tions</h2>}
      <p className="mt-1 text-sm text-ink/60">What your phone tells you about your groups.</p>
      {prefs.isError && <p role="alert" className="mt-3 text-sm text-red-400">Could not load your preferences.</p>}
      <ul className="mt-3 space-y-3">
        {PREF_ROWS.map((r) => (
          <li key={r.key}>
            <label className="flex cursor-pointer items-start justify-between gap-4">
              <span><span className="block">{r.label}</span>{r.sub && <span className="block text-sm text-ink/60">{r.sub}</span>}</span>
              <input type="checkbox" className="mt-1 h-5 w-5" checked={prefs.data?.[r.key] ?? true} disabled={prefs.isPending || save.isPending} onChange={(e) => save.mutate({ [r.key]: e.target.checked })} />
            </label>
          </li>
        ))}
        {offered && key.data && (
          <li className="border-t border-line pt-3">
            <label className="flex cursor-pointer items-start justify-between gap-4">
              <span><span className="block">Notifications on this device</span><span className="block text-sm text-ink/60">Get them even when Stepzero is closed.</span></span>
              <input type="checkbox" className="mt-1 h-5 w-5" checked={phoneOn} disabled={busy} onChange={(e) => void togglePhone(e.target.checked)} />
            </label>
            <div role="status" className="mt-1 min-h-4 text-xs text-red-400">{phoneMsg}</div>
          </li>
        )}
      </ul>
      {save.isError && <p role="alert" className="mt-2 text-sm text-red-400">Could not save. Try again.</p>}
    </section>
  );
}
