// Owned by platform. The small rules behind Settings, Your data and API keys.
import { createApiKeyInput, deleteAccountInput } from '@stepzero/contracts';
import { describe, expect, it } from 'vitest';
import { day, fileNameFrom, messageOf } from './api';

describe('messageOf', () => {
  it("shows the API's message, else a plain sentence", () => {
    expect(messageOf(new Error('{"statusCode":400,"message":"name: Give the key a name."}'))).toBe('name: Give the key a name.');
    expect(messageOf(new Error('{"message":["a","b"]}'))).toBe('a b');
    expect(messageOf(new Error('Bad Gateway'))).toBe('Bad Gateway');
    expect(messageOf('nope')).toBe('Something went wrong. Try again.');
  });
});

describe('fileNameFrom', () => {
  it('reads the attachment name, and never a path', () => {
    expect(fileNameFrom('attachment; filename="stepzero-data-2026-12-10.json"')).toBe('stepzero-data-2026-12-10.json');
    expect(fileNameFrom('attachment; filename="../../etc/passwd"')).toBe('stepzero-data.json');
    expect(fileNameFrom(null)).toBe('stepzero-data.json');
  });
});

describe('day', () => {
  it('writes a date for people, or never', () => {
    expect(day('2026-12-10T09:00:00.000Z')).toBe('10 Dec 2026');
    expect(day(null)).toBe('never');
  });
});

describe('the shared schemas, as the forms use them', () => {
  it('a key needs a name of 1 to 40 characters', () => {
    expect(createApiKeyInput.safeParse({ name: '  ' }).error?.issues[0]?.message).toBe('Give the key a name.');
    expect(createApiKeyInput.safeParse({ name: 'x'.repeat(41) }).success).toBe(false);
    expect(createApiKeyInput.parse({ name: ' My sheet ' }).name).toBe('My sheet');
  });

  it('deleting needs DELETE typed exactly', () => {
    expect(deleteAccountInput.safeParse({ confirm: 'DELETE' }).success).toBe(true);
    for (const confirm of ['delete', 'DELETE!', '']) expect(deleteAccountInput.safeParse({ confirm }).error?.issues[0]?.message).toBe('Type DELETE to confirm.');
  });
});
