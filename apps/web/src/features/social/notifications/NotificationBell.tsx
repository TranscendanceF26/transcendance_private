// Owned by crew. The bell with the unread count and its panel (the prototype's #bell and #npanel).
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Avatar } from '../Avatar';
import { timeAgo } from '../groups/groups-logic';
import { getNotificationPrefs, listNotifications, markAllNotificationsRead, markNotificationRead, type NotificationItem } from './notifications-api';
import { usePollingInterval } from '../realtime/realtime';
import { badgeText, bellLabel, emptyBellMessage, notificationTarget } from './notifications-logic';

export function NotificationBell() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  const poll = usePollingInterval(30_000);
  const list = useQuery({ queryKey: ['notifications'], queryFn: () => listNotifications(), refetchInterval: poll, retry: false });
  const prefs = useQuery({ queryKey: ['notif-prefs'], queryFn: getNotificationPrefs, enabled: open });
  const refresh = () => void qc.invalidateQueries({ queryKey: ['notifications'] });
  const readOne = useMutation({ mutationFn: markNotificationRead, onSettled: refresh });
  const readAll = useMutation({ mutationFn: markAllNotificationsRead, onSettled: refresh });

  // close on a click outside and on Escape (focus goes back to the bell)
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => { if (root.current && !root.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const unread = list.data?.unread ?? 0;
  const items = list.data?.items ?? [];

  function openItem(n: NotificationItem) {
    if (!n.read) readOne.mutate(n.id);
    setOpen(false);
    const t = notificationTarget(n);
    navigate(t.path, { state: t.groupId ? { groupId: t.groupId } : undefined });
  }

  return (
    <div ref={root} className="relative">
      <button ref={button} type="button" aria-expanded={open} aria-controls="notif-panel" aria-label={bellLabel(unread)} onClick={() => setOpen((o) => !o)}
        className="relative grid h-11 w-11 place-items-center border border-line">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
        {unread > 0 && <b aria-hidden className="absolute -right-2 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-amber-400 px-1 text-[11px] font-extrabold text-black">{badgeText(unread)}</b>}
      </button>

      {open && (
        <div id="notif-panel" role="region" aria-label="Notifications" className="absolute right-0 z-30 mt-2 w-[min(92vw,22rem)] border border-line bg-surface text-ink shadow-lg">
          <header className="flex items-center justify-between gap-3 border-b border-line p-3">
            <h2 className="display text-lg">Notifications</h2>
            <button type="button" className="text-sm underline disabled:opacity-40" disabled={unread === 0 || readAll.isPending} onClick={() => readAll.mutate()}>Mark all as read</button>
          </header>
          <div className="max-h-[60vh] overflow-auto">
            {list.isPending && <p className="p-4 text-sm text-ink/60">Loading…</p>}
            {list.isError && <p role="alert" className="p-4 text-sm text-red-400">Could not load your notifications.</p>}
            {list.data && items.length === 0 && <p className="p-4 text-sm text-ink/60">{emptyBellMessage(prefs.data)}</p>}
            <ul>
              {items.map((n) => (
                <li key={n.id}>
                  <button type="button" onClick={() => openItem(n)} className={`flex w-full items-start gap-3 border-b border-line p-3 text-left ${n.read ? '' : 'bg-ink/10'}`}>
                    {n.actor ? <Avatar name={n.actor.displayName} url={n.actor.avatarUrl} size={32} /> : <span aria-hidden className="display grid h-8 w-8 shrink-0 place-items-center border border-line text-sm">S</span>}
                    <span className="min-w-0 flex-1 text-sm">
                      {n.actor ? <><b>{n.actor.displayName}</b> {n.text}</> : n.text}
                      <span className="block text-xs text-ink/60">{timeAgo(n.at)}</span>
                    </span>
                    {!n.read && <><span aria-hidden className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-amber-400" /><span className="sr-only">Unread</span></>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
