// Owned by plan. "Building your plan" when the engine can't answer: a signed-out user gets a way back in, not a dead end.
import { renderToString } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { BuildingPlan, SignedOut } from './Results';

vi.stubGlobal('window', { matchMedia: () => ({ matches: false }) }); // rendered on the server: no browser

const noop = () => undefined;
const view = (signedOut: boolean, error: string | null = 'Unauthorized') =>
  renderToString(<BuildingPlan name={null} ready={false} error={error} signedOut={signedOut} onShown={noop} onRetry={noop} onBack={noop} onSignIn={noop} />);

describe('building your plan', () => {
  it('offers to sign in again when the session ended, and keeps the answers', () => {
    const h = view(true);
    expect(h).toContain('SIGNED OUT');
    expect(h).toContain('Sign in again');
    expect(h).toContain('your answers are kept on this device');
    expect(h).toContain('blocking cookies');
    expect(h).not.toContain('Try again');
    expect(h).not.toContain('Unauthorized');
  });
  it('keeps "Try again" for any other failure', () => {
    const h = view(false, 'Stepzero is unavailable.');
    expect(h).toContain('Try again');
    expect(h).toContain('Stepzero is unavailable.');
    expect(h).not.toContain('Sign in again');
  });
  it('on the questions, offers only to sign in (no "Back to the questions")', () => {
    const h = renderToString(<SignedOut onSignIn={noop} />);
    expect(h).toContain('Sign in again');
    expect(h).not.toContain('Back to the questions');
  });
  it('shows no error while the plan is being built', () => {
    expect(view(false, null)).not.toContain('COULDN');
  });
});
