// Owned by platform. GET /api/health: used by Docker and CI. Public (no user needed).
import { Controller, Get } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { Public } from '../auth/public.decorator';

@Controller('health')
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  async health() {
    await this.prisma.$queryRaw`SELECT 1`;
    return { ok: true };
  }
}
