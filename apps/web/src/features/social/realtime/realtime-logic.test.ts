import { describe, expect, it } from 'vitest';
import { MAX_FAILURES, backoffDelay, parseMessage, queryKeysFor, serverMessageSchema, shouldReconnect, shouldRetry, socketUrl } from './realtime-logic';

describe('parseMessage', () => {
  it('understands the four server hints', () => {
    expect(parseMessage('{"t":"feed","g":"g-1"}')).toEqual({ t: 'feed', g: 'g-1' });
    expect(parseMessage('{"t":"comments","g":"g1","p":"p1"}')).toEqual({ t: 'comments', g: 'g1', p: 'p1' });
    expect(parseMessage('{"t":"notifications"}')).toEqual({ t: 'notifications' });
    expect(parseMessage('{"t":"friends"}')).toEqual({ t: 'friends' });
  });
  it('keeps only the known fields', () => {
    expect(parseMessage('{"t":"feed","g":"g1","text":"<script>"}')).toEqual({ t: 'feed', g: 'g1' });
  });
  it('ignores anything else: unknown types, missing or odd ids, not JSON, not text, too long', () => {
    for (const raw of ['{"t":"hack"}', '{"t":"feed"}', '{"t":"feed","g":""}', '{"t":"feed","g":"a b"}', '{"t":"comments","g":"g1"}', '{"t":"feed","g":123}', 'nope', '[]', 'null', '"x"', 42, null, new ArrayBuffer(2), '{"t":"feed","g":"' + 'a'.repeat(600) + '"}']) {
      expect(parseMessage(raw)).toBeNull();
    }
  });
  it('never accepts a "resync" from the network (that one is ours)', () => {
    expect(parseMessage('{"t":"resync"}')).toBeNull();
  });
  it('checks with the zod schema of what the server sends: ids of 1 to 64 letters, digits or dashes', () => {
    expect(serverMessageSchema.safeParse({ t: 'feed', g: 'a'.repeat(64) }).success).toBe(true);
    expect(serverMessageSchema.safeParse({ t: 'feed', g: 'a'.repeat(65) }).success).toBe(false);
    expect(serverMessageSchema.safeParse({ t: 'comments', g: 'g1', p: 'p_1' }).success).toBe(false);
    expect(serverMessageSchema.safeParse({ t: 'resync' }).success).toBe(false);
  });
});

describe('queryKeysFor', () => {
  it('a feed hint refreshes that group\'s feed and board', () => {
    expect(queryKeysFor({ t: 'feed', g: 'g1' })).toEqual([['feed', 'g1'], ['board', 'g1']]);
  });
  it('a comments hint refreshes the comments and the counter in the feed', () => {
    expect(queryKeysFor({ t: 'comments', g: 'g1', p: 'p1' })).toEqual([['comments', 'p1'], ['feed', 'g1']]);
  });
  it('notifications and friends refresh the bell and the list', () => {
    expect(queryKeysFor({ t: 'notifications' })).toEqual([['notifications']]);
    expect(queryKeysFor({ t: 'friends' })).toEqual([['friends']]);
  });
  it('a resync refreshes everything live', () => {
    expect(queryKeysFor({ t: 'resync' }).map((k) => k[0]).sort()).toEqual(['board', 'comments', 'feed', 'friends', 'notifications']);
  });
});

describe('backoffDelay', () => {
  it('doubles up to 30 seconds (without randomness: middle of the range)', () => {
    const mid = () => 0.5;
    expect([0, 1, 2, 3, 4, 5, 6, 10].map((n) => backoffDelay(n, mid))).toEqual([1000, 2000, 4000, 8000, 16000, 30000, 30000, 30000]);
  });
  it('stays within 20 % of the base, and never below zero for a bad attempt number', () => {
    expect(backoffDelay(2, () => 0)).toBe(3200);
    expect(backoffDelay(2, () => 1)).toBe(4800);
    expect(backoffDelay(-5, () => 0.5)).toBe(1000);
  });
});

describe('shouldReconnect and socketUrl', () => {
  it('does not reconnect after being signed out or evicted for too many connections, but does after anything else', () => {
    expect(shouldReconnect(4401)).toBe(false);
    expect(shouldReconnect(4429)).toBe(false);
    for (const code of [1000, 1001, 1006, 1011]) expect(shouldReconnect(code)).toBe(true);
  });
  it('uses wss on https and ws on http, same host, the /api/ws path', () => {
    expect(socketUrl({ protocol: 'https:', host: 'localhost:8443' })).toBe('wss://localhost:8443/api/ws');
    expect(socketUrl({ protocol: 'http:', host: 'localhost:5173' })).toBe('ws://localhost:5173/api/ws');
  });
});

describe('shouldRetry', () => {
  it(`gives up after ${MAX_FAILURES} failures in a row`, () => {
    expect([0, 1, MAX_FAILURES - 1].every(shouldRetry)).toBe(true);
    expect(shouldRetry(MAX_FAILURES)).toBe(false);
    expect(shouldRetry(MAX_FAILURES + 10)).toBe(false);
  });
});
