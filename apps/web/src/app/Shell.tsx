// Owned by platform. Header (logo, tabs), page, footer. Matches the prototype's frame.
import { Link, NavLink, Outlet } from 'react-router';
import { OfflineBanner, useOnline } from '../pwa/OfflineBanner';
import { Logo } from './Logo';
import { routes } from './routes';
import { useCurrentUser } from './session';

const tabs = routes.filter((r) => r.tab).sort((a, b) => a.tab!.order - b.tab!.order);

export function Shell() {
  const me = useCurrentUser(), online = useOnline();
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-10 flex items-center gap-6 border-b border-line bg-ground px-4 py-3">
        <Link to="/" aria-label="Stepzero, home"><Logo /></Link>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 flex border-t border-line bg-ground md:static md:border-0 md:bg-transparent">
          {tabs.map((t) => (
            <NavLink key={t.path} to={t.path} className={({ isActive }) => `flex-1 whitespace-nowrap px-1 py-3 text-center text-xs md:flex-none md:px-3 md:text-sm md:py-1 ${isActive ? 'text-ink' : 'text-muted hover:text-ink'}`}>
              {t.tab!.label}
            </NavLink>
          ))}
        </nav>
        {me.data
          ? <NavLink to="/settings" aria-label={`${me.data.displayName}, settings`} className={({ isActive }) => `ml-auto text-sm hover:text-ink ${isActive ? 'text-ink' : 'text-muted'}`}>{me.data.displayName}</NavLink>
          : <span className="ml-auto text-sm text-muted">{me.isError && online ? 'Signed out' : ''}</span>}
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
