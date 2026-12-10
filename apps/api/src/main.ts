// Owned by platform.
import 'reflect-metadata';
import { config } from 'dotenv';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';

config({ path: ['.env', '../../.env'], quiet: true }); // local runs; Docker passes the variables itself

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // One proxy in front (nginx), which appends the address it saw to X-Forwarded-For: trusting exactly one hop makes
  // req.ip that address, so per-IP rate limits (login, the public API) count each person instead of nginx as one
  // client, and a client can't pick its own address by sending the header itself.
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.listen(Number(process.env.PORT ?? 3000), '0.0.0.0');
}
void bootstrap();
