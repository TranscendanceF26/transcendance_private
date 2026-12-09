import { BadRequestException, HttpException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../src/auth/auth.service';

function setup(passwordOk = true) {
  const user = { id: 'u1', passwordHash: 'old-hash' };
  const prisma = { user: { findUnique: vi.fn(async () => user), update: vi.fn(async () => user) } };
  const passwords = { verify: vi.fn(async () => passwordOk), hash: vi.fn(async () => 'new-hash'), verifyDummy: vi.fn() };
  const sessions = { revokeOthers: vi.fn(async () => undefined), create: vi.fn() };
  return { prisma, passwords, sessions, svc: new AuthService(prisma as never, passwords as never, sessions as never) };
}
const input = { currentPassword: 'old-password-1', newPassword: 'new-password-1' };

describe('AuthService.changePassword', () => {
  it('stores the new hash and signs out the other sessions, keeping the current one', async () => {
    const { svc, prisma, sessions } = setup();
    await svc.changePassword('u1', input, 'cookie-token');
    expect(prisma.user.update).toHaveBeenCalledWith({ where: { id: 'u1' }, data: { passwordHash: 'new-hash' } });
    expect(sessions.revokeOthers).toHaveBeenCalledWith('u1', 'cookie-token');
  });
  it('refuses a wrong current password with a 400 pointing at that field, and changes nothing', async () => {
    const { svc, prisma, sessions } = setup(false);
    const err = await svc.changePassword('u1', input, 't').catch((e) => e);
    expect(err).toBeInstanceOf(BadRequestException);
    expect(err.getResponse().errors).toEqual({ currentPassword: 'Current password is wrong.' });
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(sessions.revokeOthers).not.toHaveBeenCalled();
  });
  it('locks after 5 wrong attempts, even if the 6th is right', async () => {
    const { svc, passwords } = setup(false);
    for (let i = 0; i < 5; i++) await svc.changePassword('u1', input, 't').catch(() => undefined);
    passwords.verify.mockResolvedValue(true);
    const err = await svc.changePassword('u1', input, 't').catch((e) => e);
    expect(err).toBeInstanceOf(HttpException);
    expect(err.getStatus()).toBe(429);
  });
  it('refuses an account without a password (OAuth only) the same way', async () => {
    const { svc, prisma } = setup();
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', passwordHash: null } as never);
    await expect(svc.changePassword('u1', input, 't')).rejects.toBeInstanceOf(BadRequestException);
  });
});
