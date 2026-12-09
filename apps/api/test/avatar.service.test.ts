import { BadRequestException } from '@nestjs/common';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AVATAR_FILE_RE, AvatarService, processAvatar } from '../src/social/settings/avatar.service';

const UID = '00000000-0000-4000-8000-000000000001';

const solid = (w = 600, h = 400) => ({ create: { width: w, height: h, channels: 3 as const, background: '#2a2a2a' } });
const jpegWithGps = () => sharp(solid()).jpeg().withExif({ IFD0: { Copyright: 'secret-owner', ImageDescription: 'gps-here' } }).toBuffer();

describe('processAvatar', () => {
  it('outputs a 256x256 WebP', async () => {
    const meta = await sharp(await processAvatar(await sharp(solid()).png().toBuffer())).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['webp', 256, 256]);
  });
  it('accepts jpeg, png and webp', async () => {
    for (const fmt of ['jpeg', 'png', 'webp'] as const) {
      await expect(processAvatar(await sharp(solid())[fmt]().toBuffer())).resolves.toBeInstanceOf(Buffer);
    }
  });
  it('strips EXIF metadata', async () => {
    const input = await jpegWithGps();
    expect((await sharp(input).metadata()).exif).toBeDefined(); // the test input really has EXIF
    const out = await processAvatar(input);
    expect((await sharp(out).metadata()).exif).toBeUndefined();
    expect(out.includes(Buffer.from('secret-owner'))).toBe(false);
  });
  it('rejects a GIF', async () => {
    await expect(processAvatar(await sharp(solid()).gif().toBuffer())).rejects.toThrow('Use a JPEG, PNG or WebP image.');
  });
  it('rejects non-image bytes, whatever the file would be called', async () => {
    await expect(processAvatar(Buffer.from('<?php echo 1; ?>'))).rejects.toBeInstanceOf(BadRequestException);
    await expect(processAvatar(Buffer.from('%PDF-1.7 fake'))).rejects.toBeInstanceOf(BadRequestException);
    await expect(processAvatar(Buffer.alloc(0))).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rejects an SVG', async () => {
    await expect(processAvatar(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('AvatarService', () => {
  let dir: string;
  let users: Record<string, { avatarUrl: string | null }>;
  let svc: AvatarService;

  beforeEach(async () => {
    dir = await mkdtemp(path.join(tmpdir(), 'avatars-'));
    process.env.AVATAR_DIR = dir;
    users = { [UID]: { avatarUrl: null } };
    const prisma = {
      user: {
        findUnique: async ({ where }: { where: { id: string } }) => ({ ...users[where.id]! }), // a copy, like Prisma: the service compares old and new values
        update: async ({ where, data }: { where: { id: string }; data: { avatarUrl: string | null } }) => {
          Object.assign(users[where.id]!, data);
          return { id: where.id, displayName: 'Alex', locale: 'en', ...users[where.id] };
        },
      },
    };
    svc = new AvatarService(prisma as never);
  });
  afterEach(async () => {
    delete process.env.AVATAR_DIR;
    await rm(dir, { recursive: true, force: true });
  });

  const png = () => sharp(solid()).png().toBuffer();

  it('stores the processed file and points avatarUrl at it', async () => {
    const user = await svc.set(UID, await png());
    const files = await readdir(dir);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(AVATAR_FILE_RE);
    expect(user.avatarUrl).toBe(`/api/avatars/${files[0]}`);
  });
  it('replaces the previous avatar and deletes the old file', async () => {
    await svc.set(UID, await png());
    const [first] = await readdir(dir);
    await svc.set(UID, await png());
    const files = await readdir(dir);
    expect(files).toHaveLength(1);
    expect(files[0]).not.toBe(first);
  });
  it('stores nothing when the upload is invalid', async () => {
    await expect(svc.set(UID, Buffer.from('nope'))).rejects.toBeInstanceOf(BadRequestException);
    expect(await readdir(dir)).toHaveLength(0);
    expect(users[UID]!.avatarUrl).toBeNull();
  });
  it('clear removes the file and the url', async () => {
    await svc.set(UID, await png());
    const user = await svc.clear(UID);
    expect(user.avatarUrl).toBeNull();
    expect(await readdir(dir)).toHaveLength(0);
  });
  it('read returns the bytes of a stored avatar', async () => {
    const user = await svc.set(UID, await png());
    const bytes = await svc.read(user.avatarUrl!.replace('/api/avatars/', ''));
    expect((await sharp(bytes!).metadata()).format).toBe('webp');
  });
  it('read refuses path traversal and unknown names', async () => {
    for (const name of ['../etc/passwd', '..%2f..%2fsecret', `${UID}-0123456789abcdef.png`, 'x.webp', `/${UID}-0123456789abcdef.webp`]) {
      expect(await svc.read(name)).toBeNull();
    }
    expect(await svc.read(`${UID}-0123456789abcdef.webp`)).toBeNull(); // valid name, no such file
  });
});
