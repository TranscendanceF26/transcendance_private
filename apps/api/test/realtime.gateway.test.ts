import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RealtimeGateway } from '../src/social/realtime/realtime.gateway';
import { RealtimeHub } from '../src/social/realtime/realtime.hub';
import { acceptedFriends, createFakeDb, id, mkUser } from './helpers/fake-db';
import { FakeSocket } from './helpers/fake-socket';

const [ALEX, NORA, SAM] = [id(1), id(2), id(3)]; // Alex and Nora are friends; Sam is nobody's friend

function setup() {
  const db = createFakeDb({ users: [mkUser(1, 'Alex'), mkUser(2, 'Nora'), mkUser(3, 'Sam')], friendships: [acceptedFriends(ALEX, NORA)] });
  const hub = new RealtimeHub();
  const presence = { touch: vi.fn(async () => undefined), clear: vi.fn(async () => undefined) };
  const sessions = { validate: vi.fn(async () => ({ id: 'x', displayName: '', avatarUrl: null, locale: 'en' })) as ReturnType<typeof vi.fn> };
  const gw = new RealtimeGateway({} as never, sessions as never, hub, presence as never, db as never);
  const connect = async (userId: string, token = 'tok') => { const ws = new FakeSocket(); await gw.accept(ws as never, userId, token); return ws; };
  return { hub, presence, sessions, gw, connect };
}
const friendsHints = (ws: FakeSocket) => ws.messages().filter((m) => m.t === 'friends').length;

describe('RealtimeGateway presence', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => { s = setup(); });

  it('the first connection puts the user online and tells their friends, only their friends', async () => {
    const nora = await s.connect(NORA);
    const sam = await s.connect(SAM);
    await s.connect(ALEX);
    expect(s.presence.touch).toHaveBeenCalledWith(ALEX);
    expect(friendsHints(nora)).toBe(1);
    expect(friendsHints(sam)).toBe(0);
  });
  it('a second tab of the same user changes nothing', async () => {
    const nora = await s.connect(NORA);
    await s.connect(ALEX);
    await s.connect(ALEX);
    expect(friendsHints(nora)).toBe(1);
    expect(s.presence.touch.mock.calls.filter(([u]) => u === ALEX)).toHaveLength(1);
  });
  it('closing one of two tabs keeps the user online; closing the last one puts them offline and tells friends', async () => {
    const nora = await s.connect(NORA);
    const a1 = await s.connect(ALEX), a2 = await s.connect(ALEX);
    nora.sent.length = 0;
    a1.emit('close'); await new Promise((r) => setTimeout(r, 0));
    expect(s.presence.clear).not.toHaveBeenCalled();
    a2.emit('close'); await new Promise((r) => setTimeout(r, 0));
    expect(s.presence.clear).toHaveBeenCalledWith(ALEX);
    expect(s.hub.isOnline(ALEX)).toBe(false);
    expect(friendsHints(nora)).toBe(1);
  });
  it('a presence failure does not break the connection', async () => {
    s.presence.touch.mockRejectedValueOnce(new Error('db down'));
    await expect(s.connect(ALEX)).resolves.toBeDefined();
    expect(s.hub.isOnline(ALEX)).toBe(true);
  });
});

describe('RealtimeGateway connection rules', () => {
  it('ignores what a client sends and terminates a socket that errors', async () => {
    const s = setup();
    const ws = await s.connect(ALEX);
    ws.emit('message', Buffer.from('{"t":"hello"}'));
    expect(ws.sent.filter((m) => !m.includes('friends'))).toEqual([]);
    ws.emit('error', new Error('bad frame'));
    expect(ws.terminated).toBe(true);
  });
});

describe('RealtimeGateway.cycle', () => {
  it('pings everyone and drops a socket that did not answer the previous ping', async () => {
    const s = setup();
    const alive = await s.connect(ALEX), dead = await s.connect(NORA);
    await s.gw.cycle();
    expect([alive.pings, dead.pings]).toEqual([1, 1]);
    alive.emit('pong'); // Nora's browser stays silent
    await s.gw.cycle();
    expect(dead.terminated).toBe(true);
    expect(alive.terminated).toBe(false);
    expect(alive.pings).toBe(2);
  });
  it('every second round it re-checks the session and closes a socket whose session is gone', async () => {
    const s = setup();
    const ws = await s.connect(ALEX, 'revoked-token');
    await s.gw.cycle(); // round 1: no re-check
    expect(s.sessions.validate).not.toHaveBeenCalled();
    ws.emit('pong');
    s.sessions.validate.mockResolvedValue(null); // the user logged out or changed their password
    await s.gw.cycle(); // round 2
    expect(s.sessions.validate).toHaveBeenCalledWith('revoked-token');
    expect(ws.closed).toEqual({ code: 4401, reason: 'Signed out' });
  });
  it('does not try to re-check a dev connection (empty token): it has no session to expire', async () => {
    const s = setup();
    await s.connect(ALEX, '');
    await s.gw.cycle();
    await s.gw.cycle();
    expect(s.sessions.validate).not.toHaveBeenCalled();
  });
  it('keeps the connected users shown as online', async () => {
    const s = setup();
    await s.connect(ALEX);
    s.presence.touch.mockClear();
    await s.gw.cycle();
    expect(s.presence.touch).toHaveBeenCalledWith(ALEX);
  });
});
