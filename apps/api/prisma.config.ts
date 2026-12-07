// Owned by platform. Prisma reads every file in prisma/schema/ (one per pillar).
import { config } from 'dotenv';
import { defineConfig } from 'prisma/config';

config({ path: ['.env', '../../.env'], quiet: true }); // local runs; Docker passes the variables itself

export default defineConfig({
  schema: 'prisma/schema',
  migrations: { path: 'prisma/migrations', seed: 'tsx prisma/seed.ts' },
  // generate (Docker build) needs no database; migrate and seed do
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
