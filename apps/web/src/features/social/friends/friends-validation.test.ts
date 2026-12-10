import { describe, expect, it } from 'vitest';
import { onlineSummary, parseFriendQuery, requestMessage } from './friends-validation';

describe('parseFriendQuery', () => {
  it('asks for 3 characters, with the prototype wording', () => {
    expect(parseFriendQuery('ab')).toEqual({ kind: 'error', message: 'Enter at least 3 characters.' });
    expect(parseFriendQuery('   ')).toEqual({ kind: 'error', message: 'Enter at least 3 characters.' });
  });
  it('treats text without @ as a name search, trimmed', () => {
    expect(parseFriendQuery('  Nora ')).toEqual({ kind: 'name', value: 'Nora' });
  });
  it('treats a valid address as an email, lowercased', () => {
    expect(parseFriendQuery(' Nora@Example.com ')).toEqual({ kind: 'email', value: 'nora@example.com' });
  });
  it('rejects a malformed address', () => {
    expect(parseFriendQuery('nora@')).toEqual({ kind: 'error', message: 'Enter a valid email address.' });
    expect(parseFriendQuery('@example.com')).toEqual({ kind: 'error', message: 'Enter a valid email address.' });
  });
  it('rejects a name over 60 characters', () => {
    expect(parseFriendQuery('a'.repeat(61)).kind).toBe('error');
  });
});

describe('requestMessage', () => {
  it('has one message per outcome', () => {
    expect(requestMessage('sent')).toBe('Request sent.');
    expect(requestMessage('accepted')).toBe('You are now friends.');
    expect(requestMessage('already_sent')).toBe('You already sent a request to this person.');
  });
});

describe('onlineSummary', () => {
  it('counts online friends and pluralises', () => {
    expect(onlineSummary([{ online: true }, { online: false }, { online: true }])).toBe('2 online · 3 friends');
    expect(onlineSummary([{ online: false }])).toBe('0 online · 1 friend');
    expect(onlineSummary([])).toBe('0 online · 0 friends');
  });
});
