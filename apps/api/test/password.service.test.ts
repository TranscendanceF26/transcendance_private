// Owned by crew
import { describe, expect, it, vi } from 'vitest';
import { PasswordService } from '../src/auth/password.service';

vi.setConfig({ testTimeout: 20_000 }); // argon2 is deliberately slow

describe('PasswordService', () => {
  describe('hash', () => {
    it('uses argon2id', async () => {
      expect(await new PasswordService().hash('correct horse')).toMatch(/^\$argon2id\$/);
    });
    it('salts: the same password never gives the same hash', async () => {
      const s = new PasswordService();
      const [a, b] = await Promise.all([s.hash('correct horse'), s.hash('correct horse')]);
      expect(a).not.toBe(b);
    });
    it('never contains the password', async () => {
      expect(await new PasswordService().hash('correct horse')).not.toContain('correct horse');
    });
  });

  describe('verify', () => {
    const s = new PasswordService();
    it('accepts the right password and refuses a wrong one', async () => {
      const h = await s.hash('correct horse');
      expect(await s.verify(h, 'correct horse')).toBe(true);
      expect(await s.verify(h, 'wrong horse')).toBe(false);
    });
    it('is case sensitive and whitespace sensitive', async () => {
      const h = await s.hash('Correct Horse');
      expect(await s.verify(h, 'correct horse')).toBe(false);
      expect(await s.verify(h, 'Correct Horse ')).toBe(false);
    });
    it('handles non-ASCII passwords', async () => {
      const h = await s.hash('pässwörd-日本語-🔑');
      expect(await s.verify(h, 'pässwörd-日本語-🔑')).toBe(true);
      expect(await s.verify(h, 'passwoerd-日本語-🔑')).toBe(false);
    });
    it('returns false (does not throw) on a malformed hash', async () => {
      expect(await s.verify('garbage', 'x')).toBe(false);
      expect(await s.verify('', 'x')).toBe(false);
    });
  });

  describe('verifyDummy', () => {
    it('resolves without throwing, whatever the password', async () => {
      const s = new PasswordService();
      await expect(s.verifyDummy('anything')).resolves.toBeUndefined();
      await expect(s.verifyDummy('')).resolves.toBeUndefined();
    });
    it('computes its reference hash only once', async () => {
      const s = new PasswordService();
      const spy = vi.spyOn(s, 'hash');
      await s.verifyDummy('a');
      await s.verifyDummy('b');
      expect(spy).toHaveBeenCalledTimes(1);
    });
  });
});
