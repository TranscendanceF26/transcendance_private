// Seeds the dev user every pillar works as until real login lands (DEV_USER_ID in .env).
import { config } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';

config({ path: ['.env', '../../.env'], quiet: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const id = process.env.DEV_USER_ID ?? '00000000-0000-4000-8000-000000000001';

prisma.user
  .upsert({ where: { id }, update: {}, create: { id, email: 'dev@stepzero.local', displayName: 'Hugo' } })
  .then((u) => console.log(`seeded dev user ${u.id}`))
  .finally(() => prisma.$disconnect());
