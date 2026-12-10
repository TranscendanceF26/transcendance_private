import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MIN_WRITE_GAP_MS, PresenceService } from '../src/social/friends/presence.service';

describe('PresenceService.touch', () => {
  let update: ReturnType<typeof vi.fn>;
  let svc: PresenceService;
  let t: number;
  beforeEach(() => {
    update = vi.fn(async () => undefined);
    svc = new PresenceService({ user: { update } } as never);
    t = 1_000_000;
    svc.now = () => t;
  });

  it('writes lastSeenAt on the first ping', async () => {
    await svc.touch('u1');
    expect(update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { lastSeenAt: new Date(t) } });
  });
  it('does not write again within 30 seconds', async () => {
    await svc.touch('u1');
    t += MIN_WRITE_GAP_MS - 1;
    await svc.touch('u1');
    expect(update).toHaveBeenCalledTimes(1);
  });
  it('writes again after 30 seconds', async () => {
    await svc.touch('u1');
    t += MIN_WRITE_GAP_MS;
    await svc.touch('u1');
    expect(update).toHaveBeenCalledTimes(2);
  });
  it('counts each user separately', async () => {
    await svc.touch('u1');
    await svc.touch('u2');
    expect(update).toHaveBeenCalledTimes(2);
  });
});
