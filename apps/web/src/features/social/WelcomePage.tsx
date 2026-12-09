// Owned by crew. Welcome / auth screen: the prototype's #v-welcome, same words.
import { useRef, useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import { useCurrentUser } from '../../app/session';
import { Button } from '../../ui/Button';
import logoUrl from './assets/stepzero-zero.svg'; // copy of the file in docs/brand/ (see the PR notes)
import { submitAuth } from './welcome/auth-client';
import { validateAuth, type AuthMode } from './welcome/auth-validation';

const HOME = '/data'; // where a signed-in user lands
const AFTER_SIGNUP = '/onboarding'; // the prototype sends a new account to the onboarding first

const field = 'w-full border border-line bg-ground px-3 py-3 text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none';
const label = 'mb-1 block text-xs uppercase tracking-wider text-ink/60';

export default function WelcomePage() {
  const [mode, setMode] = useState<AuthMode>('up');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const justAuthed = useRef(false); // stops the "already signed in" redirect from racing the post-signup navigation
  const navigate = useNavigate();
  const qc = useQueryClient();
  const me = useCurrentUser();

  if (me.data && !justAuthed.current) return <Navigate to={HOME} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    const values = { email, password, acceptTerms };
    const invalid = validateAuth(mode, values);
    setError(invalid);
    if (invalid) return;
    setBusy(true);
    try {
      const user = await submitAuth(mode, values);
      justAuthed.current = true;
      qc.setQueryData(['me'], user); // the app shell's useCurrentUser() sees the new user at once
      navigate(mode === 'up' ? AFTER_SIGNUP : HOME, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <main className="mx-auto grid min-h-screen max-w-6xl content-center gap-20 px-5 py-10 md:grid-cols-2 md:items-center">
        <div>
          <img src={logoUrl} alt="Stepzero" className="h-48 w-auto" /> {/*TODO: put the logo in white*/}
          <h1 className="display mt-8 text-4xl leading-tight md:text-5xl">Eat right. Train right. Stop thinking about it.</h1>
          <p className="mt-5 max-w-[34em] text-lg text-ink/60">
            Every day: your workout, your meals weighed to the gram, your step target. Tell the coach what went wrong and tomorrow adapts. Order the week&apos;s groceries from Claude.
          </p>
        </div>

        <form onSubmit={onSubmit} noValidate aria-busy={busy} className="border border-line bg-surface p-5">
          <div role="group" aria-label="Account" className="mb-4 grid grid-cols-2 gap-2">
            {(['up', 'in'] as const).map((m) => (
              <Button key={m} primary={mode === m} aria-pressed={mode === m} onClick={() => { setMode(m); setError(''); }}>
                {m === 'up' ? 'Create account' : 'Log in'}
              </Button>
            ))}
          </div>

          <div className="mb-3">
            <label htmlFor="a-mail" className={label}>Email</label>
            <input id="a-mail" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </div>
          <div className="mb-3">
            <label htmlFor="a-pw" className={label}>Password</label>
            <input id="a-pw" type="password" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} placeholder="At least 10 characters" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
          </div>

          {mode === 'up' && (
            <label className="mb-3 flex items-start gap-2 text-sm">
              <input type="checkbox" checked={acceptTerms} onChange={(e) => setAcceptTerms(e.target.checked)} className="mt-1" />
              <span>
                I&apos;m 18+ and accept the <Link to="/terms" className="underline">Terms</Link> and <Link to="/privacy" className="underline">Privacy Policy</Link>
              </span>
            </label>
          )}

          {/* TODO: swap text-red-400 for the design system's error colour if it has one */}
          <div role="alert" className="mb-3 min-h-5 text-sm text-red-400">{error}</div>

          <Button primary type="submit" disabled={busy} className="w-full">{busy ? 'Please wait…' : 'Continue'}</Button>
          {/* OAuth 2.0 with 42 is a stretch task: shown as in the prototype, enabled later. */}
          <Button disabled title="Coming soon" className="mt-2 w-full">Continue with 42</Button>
        </form>
      </main>
      <footer className="flex gap-4 border-t border-line px-4 py-4 text-xs text-muted md:pb-4">
        <span>Stepzero</span>
        <Link to="/privacy" className="hover:text-ink">Privacy Policy</Link>
        <Link to="/terms" className="hover:text-ink">Terms of Service</Link>
      </footer>
    </div>
  );
}
