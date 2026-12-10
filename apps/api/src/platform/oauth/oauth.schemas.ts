// Owned by platform. What the OAuth endpoints accept (OAuth 2.1, RFC 7591 registration, RFC 7636 PKCE).
import { z } from 'zod';

/** https anywhere, or http on this machine (native apps such as Claude Code listen on localhost, RFC 8252). */
export function isAllowedRedirect(uri: string): boolean {
  let u: URL;
  try {
    u = new URL(uri);
  } catch {
    return false;
  }
  if (u.hash || u.username || u.password) return false;
  if (u.protocol === 'https:') return true;
  return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
}

export const registerInput = z.object({
  redirect_uris: z.array(z.string().max(500).refine(isAllowedRedirect, 'Redirect URIs must be https, or http on localhost.')).min(1).max(5),
  client_name: z.string().trim().min(1).max(80).optional(),
  // Any requested auth method is accepted and answered with "none": every client is public (PKCE, no secret), as
  // RFC 7591 lets the server decide; a client asking for client_secret_post then knows it has no secret to send.
  token_endpoint_auth_method: z.string().max(50).optional(),
});

const verifier = z.string().regex(/^[A-Za-z0-9._~-]{43,128}$/, 'code_verifier must be 43 to 128 unreserved characters.');

/** The authorization request, as a query (GET) or the consent form (POST). */
export const authorizeInput = z.object({
  response_type: z.literal('code', 'response_type must be "code".'),
  client_id: z.string().min(1).max(100),
  redirect_uri: z.string().min(1).max(500),
  code_challenge: z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'code_challenge must be a S256 PKCE challenge.'),
  code_challenge_method: z.literal('S256', 'code_challenge_method must be S256.'),
  state: z.string().max(500).optional(),
  scope: z.string().max(200).optional(),
  resource: z.string().max(500).optional(),
});
export type AuthorizeInput = z.infer<typeof authorizeInput>;

export const tokenInput = z.discriminatedUnion('grant_type', [
  z.object({ grant_type: z.literal('authorization_code'), code: z.string().min(1).max(200), redirect_uri: z.string().min(1).max(500), client_id: z.string().min(1).max(100), code_verifier: verifier }),
  z.object({ grant_type: z.literal('refresh_token'), refresh_token: z.string().min(1).max(200), client_id: z.string().min(1).max(100) }),
]);
