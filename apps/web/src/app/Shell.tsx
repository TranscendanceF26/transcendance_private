// Owned by platform. Header (logo, tabs), page, footer. Quest Mode frame (the designer's pack, TOKENS.md "header").
import { Link, NavLink, Outlet } from 'react-router';
import { OfflineBanner, useOnline } from '../pwa/OfflineBanner';
import { routes } from './routes';
import { useCurrentUser } from './session';
import { NotificationBell } from '../features/social/notifications/NotificationBell';
import { isSignedOut, useCurrentUser } from './session';

const tabs = routes.filter((r) => r.tab).sort((a, b) => a.tab!.order - b.tab!.order);

export function Shell() {
  const me = useCurrentUser(), online = useOnline();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 flex h-16 items-center gap-6 border-b border-[#88402e] bg-[#1d1012] px-4">
        <Link to="/" aria-label="Stepzero, home" className="flex items-center gap-2.5">
          <img src="/quest/ui/logo-pixel.png" alt="" width={27} height={20} className="[image-rendering:pixelated]" />
          <span className="pixel hidden text-[12px] text-ink sm:inline">STEPZERO</span>
        </Link>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-[#88402e] bg-[#211521] pb-[env(safe-area-inset-bottom)] md:static md:h-full md:border-0 md:bg-transparent md:pb-0">
          {tabs.map((t) => (
            <NavLink key={t.path} to={t.path} className={({ isActive }) =>
              `flex flex-1 items-center justify-center whitespace-nowrap px-1 py-3 text-center text-[11px] font-semibold uppercase md:pixel md:flex-none md:border-b-2 md:px-3 md:py-0 md:text-[9px] md:font-normal ${
                isActive ? 'bg-[#ffc78e] text-[#2b1721] md:border-[#f6a16b] md:bg-transparent md:text-[#ffddab]' : 'text-[#dfc5b7] hover:text-ink md:border-transparent'}`}>
              {t.tab!.label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4">
          {me.data && <NotificationBell />}
          <Link to="/claude" className="pixel hidden text-[9px] uppercase text-[#dfc5b7] hover:text-ink lg:inline">Use with Claude</Link>
          {me.data
            ? <NavLink to="/settings" aria-label={`${me.data.displayName}, settings`} className="block size-[35px] border-2 border-[#a05e47] bg-surface-2">
                <img src={me.data.avatarUrl ?? '/quest/ui/avatar-default.svg'} alt="" width={31} height={31} className="size-full object-cover [image-rendering:pixelated]" />
              </NavLink>
            : isSignedOut(me.error) && online
              ? <Link to="/welcome" className="pixel text-[9px] uppercase text-[#ffddab] hover:text-ink">Sign in</Link>
              : null}
        </div>
      </header>
      <OfflineBanner />
      <main className="flex-1 px-4 pb-24 pt-6 md:pb-8"><Outlet /></main>
      <footer className="flex flex-wrap gap-4 border-t border-line px-4 py-4 pb-20 text-xs text-muted md:pb-4">
        <span>Stepzero</span>
        <Link to="/privacy" className="hover:text-ink">Privacy Policy</Link>
        <Link to="/terms" className="hover:text-ink">Terms of Service</Link>
        <Link to="/claude" className="hover:text-ink">Use with Claude</Link>
      </footer>
    </div>
  );
}
