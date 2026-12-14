import { describe, expect, it } from 'vitest';
import { isAllowedPushEndpoint, listQuerySchema, prefsSchema, subscribeSchema } from '../src/social/notifications/notifications.schemas';

describe('isAllowedPushEndpoint', () => {
  it('accepts the known push services', () => {
    for (const u of [
      'https://fcm.googleapis.com/fcm/send/abc',
      'https://updates.push.services.mozilla.com/wpush/v2/abc',
      'https://web.push.apple.com/abc',
      'https://wns2-par02p.notify.windows.com/w/?token=abc',
    ]) expect(isAllowedPushEndpoint(u, '')).toBe(true);
  });
  it('refuses anything that is not https or not a push service (the server would call it)', () => {
    for (const u of [
      'http://fcm.googleapis.com/x', 'https://localhost/x', 'https://127.0.0.1/x', 'https://169.254.169.254/latest', 'https://internal.example.com/x',
      'https://fcm.googleapis.com.evil.com/x', 'https://evilfcm.googleapis.com.attacker.io/x', 'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x',
      'ftp://fcm.googleapis.com/x', 'not a url', '',
    ]) expect(isAllowedPushEndpoint(u, '')).toBe(false);
  });
  it('accepts extra hosts from the environment, and their sub-domains', () => {
    expect(isAllowedPushEndpoint('https://push.example.org/x', 'push.example.org')).toBe(true);
    expect(isAllowedPushEndpoint('https://eu.push.example.org/x', ' other.net , push.example.org ')).toBe(true);
    expect(isAllowedPushEndpoint('https://example.org/x', 'push.example.org')).toBe(false);
  });
});

describe('subscribeSchema', () => {
  const ok = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'k', auth: 'a' } };
  it('accepts a real subscription', () => expect(subscribeSchema.safeParse(ok).success).toBe(true));
  it('refuses a foreign endpoint, missing keys, too-long values', () => {
    expect(subscribeSchema.safeParse({ ...ok, endpoint: 'https://internal.example.com/x' }).success).toBe(false);
    expect(subscribeSchema.safeParse({ endpoint: ok.endpoint }).success).toBe(false);
    expect(subscribeSchema.safeParse({ ...ok, keys: { p256dh: 'k'.repeat(201), auth: 'a' } }).success).toBe(false);
  });
});

describe('prefsSchema and listQuerySchema', () => {
  it('accepts one or more booleans, nothing else', () => {
    expect(prefsSchema.parse({ done: false })).toEqual({ done: false });
    expect(prefsSchema.safeParse({}).success).toBe(false);
    expect(prefsSchema.safeParse({ done: 'no' }).success).toBe(false);
    expect(prefsSchema.safeParse({ shareMiss: true }).success).toBe(false); // unknown keys leave nothing to update
  });
  it('limits the list size', () => {
    expect(listQuerySchema.parse({}).limit).toBe(30);
    expect(listQuerySchema.parse({ limit: '50' }).limit).toBe(50);
    expect(listQuerySchema.safeParse({ limit: '101' }).success).toBe(false);
    expect(listQuerySchema.safeParse({ limit: '0' }).success).toBe(false);
  });
});
