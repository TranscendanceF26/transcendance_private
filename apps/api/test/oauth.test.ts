// Owned by platform. OAuth inputs and PKCE, without a database.
import { describe, expect, it } from 'vitest';
import { authorizeInput, isAllowedRedirect, registerInput, tokenInput } from '../src/platform/oauth/oauth.schemas';
import { pkceChallenge } from '../src/platform/oauth/oauth.service';
import { consentPage, signInPage } from '../src/platform/oauth/pages';

const request = {
  response_type: 'code', client_id: 'szc_x', redirect_uri: 'https://claude.ai/api/mcp/auth_callback',
  code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM', code_challenge_method: 'S256', state: 's"<1>',
} as const;

describe('PKCE', () => {
  it('computes S256 as RFC 7636 appendix B does', () => {
    expect(pkceChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });
});

describe('redirect URIs', () => {
  it('allows https anywhere and http on this machine only', () => {
    for (const u of ['https://claude.ai/api/mcp/auth_callback', 'http://localhost:33418/callback', 'http://127.0.0.1:9000/cb']) expect(isAllowedRedirect(u)).toBe(true);
    for (const u of ['http://evil.example/cb', 'javascript:alert(1)', 'https://claude.ai/cb#frag', 'https://user:pw@claude.ai/cb', 'not a url']) expect(isAllowedRedirect(u)).toBe(false);
  });

  it('registers 1 to 5 redirect URIs, whatever auth method the client asks for (it becomes a public client)', () => {
    expect(registerInput.safeParse({ redirect_uris: ['https://claude.ai/api/mcp/auth_callback'], client_name: 'Claude' }).success).toBe(true);
    expect(registerInput.safeParse({ redirect_uris: ['https://claude.ai/api/mcp/auth_callback'], token_endpoint_auth_method: 'client_secret_post', grant_types: ['authorization_code', 'refresh_token'] }).success).toBe(true);
    expect(registerInput.safeParse({ redirect_uris: [] }).success).toBe(false);
    expect(registerInput.safeParse({ redirect_uris: ['http://evil.example/cb'] }).success).toBe(false);
  });
});

describe('authorize and token requests', () => {
  it('need the code flow with a S256 challenge', () => {
    expect(authorizeInput.safeParse(request).success).toBe(true);
    expect(authorizeInput.safeParse({ ...request, code_challenge_method: 'plain' }).success).toBe(false);
    expect(authorizeInput.safeParse({ ...request, response_type: 'token' }).success).toBe(false);
    expect(authorizeInput.safeParse({ ...request, code_challenge: undefined }).success).toBe(false);
  });

  it('take a code with its verifier, or a refresh token', () => {
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    expect(tokenInput.safeParse({ grant_type: 'authorization_code', code: 'c', redirect_uri: request.redirect_uri, client_id: 'szc_x', code_verifier: verifier }).success).toBe(true);
    expect(tokenInput.safeParse({ grant_type: 'authorization_code', code: 'c', redirect_uri: request.redirect_uri, client_id: 'szc_x', code_verifier: 'short' }).success).toBe(false);
    expect(tokenInput.safeParse({ grant_type: 'refresh_token', refresh_token: 'r', client_id: 'szc_x' }).success).toBe(true);
  });
});

describe('pages', () => {
  it('carry the request in the consent form, escaped', () => {
    const html = consentPage('Claude <script>', 'Alex', 'claude.ai', authorizeInput.parse(request));
    expect(html).toContain('<form method="post" action="/api/oauth/authorize">');
    expect(html).toContain('name="code_challenge" value="E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM"');
    expect(html).toContain('value="s&#34;&#60;1&#62;"');
    expect(html).toContain('Claude &#60;script&#62;');
    expect(html).not.toContain('Claude <script>');
  });

  it('sign in with the app login endpoint', () => {
    expect(signInPage('Claude')).toContain("fetch('/api/auth/login'");
  });
});
