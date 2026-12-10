// Owned by platform. The two pages a person sees while connecting an app (Claude) to Stepzero: sign in, then allow.
// Served by the API, same origin as the app, in the app's colours; nothing loaded from elsewhere.
import type { AuthorizeInput } from './oauth.schemas';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function page(title: string, body: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#0b0b0b;color:#f3f3f1;font:16px/1.55 system-ui,sans-serif}
main{width:min(440px,100% - 32px);border:1px solid rgb(243 243 241/.14);background:#151515;padding:28px}
h1{margin:0 0 12px;font-size:1.6rem;line-height:1.15}p{margin:0 0 12px}.mute{color:#9a9a96;font-size:.9rem}
label{display:block;margin-top:12px;font-size:.75rem;text-transform:uppercase;letter-spacing:.08em;color:#9a9a96}
input{box-sizing:border-box;width:100%;min-height:44px;margin-top:4px;border:1px solid rgb(243 243 241/.3);background:#0b0b0b;color:#f3f3f1;padding:0 10px;font:inherit}
.row{display:flex;gap:8px;margin-top:18px;flex-wrap:wrap}
button{min-height:48px;padding:0 20px;border:1px solid rgb(243 243 241/.35);background:none;color:#f3f3f1;font:700 .85rem system-ui;text-transform:uppercase;letter-spacing:.05em;cursor:pointer}
button.main{background:#f3f3f1;color:#0b0b0b;border-color:#f3f3f1}a{color:#f3f3f1}[role=alert]{color:#ff6b5b;min-height:1.5em}
</style></head><body><main>${body}</main></body></html>`;
}

const hidden = (req: AuthorizeInput) =>
  Object.entries(req)
    .filter(([, v]) => v !== undefined)
    .map(([k, v]) => `<input type="hidden" name="${esc(k)}" value="${esc(String(v))}">`)
    .join('');

export function consentPage(appName: string, userName: string, redirectHost: string, req: AuthorizeInput): string {
  return page(`Connect ${appName} to Stepzero`, `
<h1>Connect ${esc(appName)}</h1>
<p>${esc(appName)} wants to use your Stepzero account${userName ? `, ${esc(userName)}` : ''}.</p>
<p>It will read your plan, workouts, meals, progress and shopping list, log your steps, weight and meals, and propose changes that the Stepzero engine checks.</p>
<p class="mute">It goes back to ${esc(redirectHost)}. Disconnect it at any time in Settings.</p>
<form method="post" action="/api/oauth/authorize">${hidden(req)}
<div class="row"><button class="main" name="decision" value="allow">Allow</button><button name="decision" value="deny">Cancel</button></div>
</form>`);
}

export function signInPage(appName: string): string {
  return page(`Sign in to connect ${appName}`, `
<h1>Sign in to connect ${esc(appName)}</h1>
<form id="sign-in" novalidate>
<label for="email">Email</label><input id="email" name="email" type="email" autocomplete="username" required>
<label for="password">Password</label><input id="password" name="password" type="password" autocomplete="current-password" required>
<p id="error" role="alert"></p>
<div class="row"><button class="main" type="submit">Sign in</button></div>
</form>
<p class="mute">No account yet? <a href="/welcome" target="_blank" rel="noopener">Create one</a>, then come back here and sign in.</p>
<script>
document.getElementById('sign-in').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.currentTarget, error = document.getElementById('error');
  error.textContent = '';
  const res = await fetch('/api/auth/login', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: f.email.value, password: f.password.value }) }).catch(() => null);
  if (res && res.ok) return location.reload();
  let message = res ? 'Wrong email or password.' : 'No connection. Try again.';
  try { const m = res && (await res.json()).message; if (typeof m === 'string') message = m; } catch {}
  error.textContent = message;
});
</script>`);
}

export function errorPage(message: string): string {
  return page('Stepzero: cannot connect', `<h1>Cannot connect</h1><p>${esc(message)}</p><p class="mute">Go back to the app you came from and try to connect again.</p>`);
}
