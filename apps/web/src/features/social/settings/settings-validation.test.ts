import { describe, expect, it } from 'vitest';
import { validateAvatarFile, validateDisplayName, validatePasswordChange } from './settings-validation';

describe('validateAvatarFile', () => {
  it('accepts jpeg, png and webp up to 2 MB', () => {
    for (const type of ['image/jpeg', 'image/png', 'image/webp']) expect(validateAvatarFile({ type, size: 2 * 1024 * 1024 })).toBe('');
  });
  it('rejects other types', () => {
    for (const type of ['image/gif', 'image/svg+xml', 'application/pdf', '']) expect(validateAvatarFile({ type, size: 10 })).toBe('Use a JPEG, PNG or WebP image.');
  });
  it('rejects a file over 2 MB', () => {
    expect(validateAvatarFile({ type: 'image/png', size: 2 * 1024 * 1024 + 1 })).toBe('Image is too large (2 MB max).');
  });
});

describe('validatePasswordChange', () => {
  const ok = { current: 'old-password-1', next: 'new-password-1', confirm: 'new-password-1' };
  it('accepts a valid change', () => expect(validatePasswordChange(ok)).toBe(''));
  it('asks for the current password first', () => expect(validatePasswordChange({ ...ok, current: '' })).toBe('Enter your current password.'));
  it('enforces the 10-character rule on the new password', () => {
    expect(validatePasswordChange({ ...ok, next: 'short', confirm: 'short' })).toBe('Password must be at least 10 characters.');
  });
  it('refuses the same password', () => {
    expect(validatePasswordChange({ current: 'same-password-1', next: 'same-password-1', confirm: 'same-password-1' })).toBe('Choose a different password.');
  });
  it('refuses a mismatching confirmation', () => {
    expect(validatePasswordChange({ ...ok, confirm: 'new-password-2' })).toBe("The two passwords don't match.");
  });
});

describe('validateDisplayName', () => {
  it('accepts a name and trims before counting', () => {
    expect(validateDisplayName('  Alex ')).toBe('');
    expect(validateDisplayName('a'.repeat(40))).toBe('');
  });
  it('rejects blank and too long', () => {
    expect(validateDisplayName('   ')).toBe('Enter your first name.');
    expect(validateDisplayName('a'.repeat(41))).toBe('Name is too long (40 characters max).');
  });
});
