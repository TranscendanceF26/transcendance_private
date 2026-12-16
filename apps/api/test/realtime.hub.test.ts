import { describe, expect, it } from 'vitest';
import { MAX_BUFFERED_BYTES, MAX_CONNECTIONS_PER_USER, RealtimeHub } from '../src/social/realtime/realtime.hub';
import { FakeSocket } from './helpers/fake-socket';

const sock = () => new FakeSocket() as never as FakeSocket & { readyState: number };

describe('RealtimeHub', () => {
  it('says when a user came online and when the last connection left', () => {
    const hub = new RealtimeHub();
    const a = sock(), b = sock();
    expect(hub.add('u1', a as never)).toEqual({ first: true });
    expect(hub.add('u1', b as never)).toEqual({ first: false });
    expect(hub.isOnline('u1')).toBe(true);
    expect(hub.remove('u1', a as never)).toEqual({ last: false });
    expect(hub.remove('u1', b as never)).toEqual({ last: true });
    expect(hub.isOnline('u1')).toBe(false);
  });
  it('removing twice, or an unknown socket, is harmless and never reports "last" again', () => {
    const hub = new RealtimeHub();
    const a = sock();
    hub.add('u1', a as never);
    expect(hub.remove('u1', a as never)).toEqual({ last: true });
    expect(hub.remove('u1', a as never)).toEqual({ last: false });
    expect(hub.remove('nobody', sock() as never)).toEqual({ last: false });
  });
  it('counts connections and lists who is online', () => {
    const hub = new RealtimeHub();
    hub.add('u1', sock() as never); hub.add('u1', sock() as never); hub.add('u2', sock() as never);
    expect(hub.connectionCount()).toBe(3);
    expect(hub.onlineUserIds().sort()).toEqual(['u1', 'u2']);
  });
  it(`closes the oldest connection when a user opens more than ${MAX_CONNECTIONS_PER_USER}`, () => {
    const hub = new RealtimeHub();
    const all = Array.from({ length: MAX_CONNECTIONS_PER_USER + 1 }, sock);
    all.forEach((s) => hub.add('u1', s as never));
    expect(all[0]!.closed).toEqual({ code: 4429, reason: 'Too many connections' });
    expect(all.slice(1).every((s) => s.closed === null)).toBe(true);
    expect(hub.connectionCount()).toBe(MAX_CONNECTIONS_PER_USER);
    // the closed one disconnecting afterwards must not make the user look offline
    expect(hub.remove('u1', all[0] as never)).toEqual({ last: false });
    expect(hub.isOnline('u1')).toBe(true);
  });

  describe('sendToUsers', () => {
    it('sends the same small JSON to every connection of the chosen users, and to nobody else', () => {
      const hub = new RealtimeHub();
      const a1 = sock(), a2 = sock(), b = sock(), c = sock();
      hub.add('a', a1 as never); hub.add('a', a2 as never); hub.add('b', b as never); hub.add('c', c as never);
      expect(hub.sendToUsers(['a', 'b', 'nobody'], { t: 'feed', g: 'g1' })).toBe(3);
      expect(a1.messages()).toEqual([{ t: 'feed', g: 'g1' }]);
      expect(a2.sent).toHaveLength(1);
      expect(b.sent).toHaveLength(1);
      expect(c.sent).toHaveLength(0);
    });
    it('sends once even if a user is listed twice', () => {
      const hub = new RealtimeHub();
      const a = sock();
      hub.add('a', a as never);
      hub.sendToUsers(['a', 'a'], { t: 'notifications' });
      expect(a.sent).toHaveLength(1);
    });
    it('skips closed sockets and sockets with a full buffer', () => {
      const hub = new RealtimeHub();
      const closed = sock(), slow = sock(), ok = sock();
      closed.readyState = 3; slow.bufferedAmount = MAX_BUFFERED_BYTES + 1;
      hub.add('a', closed as never); hub.add('b', slow as never); hub.add('c', ok as never);
      expect(hub.sendToUsers(['a', 'b', 'c'], { t: 'friends' })).toBe(1);
      expect(closed.sent.length + slow.sent.length).toBe(0);
    });
    it('a socket that throws does not stop the others', () => {
      const hub = new RealtimeHub();
      const bad = sock(), ok = sock();
      bad.send = () => { throw new Error('boom'); };
      hub.add('a', bad as never); hub.add('b', ok as never);
      expect(hub.sendToUsers(['a', 'b'], { t: 'friends' })).toBe(1);
    });
    it('sends only ids: the message holds nothing else', () => {
      const hub = new RealtimeHub();
      const a = sock();
      hub.add('a', a as never);
      hub.sendToUsers(['a'], { t: 'comments', g: 'g1', p: 'p1' });
      expect(Object.keys(a.messages()[0]).sort()).toEqual(['g', 'p', 't']);
    });
  });
});
