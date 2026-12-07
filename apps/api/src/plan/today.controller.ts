// Owned by plan. GET /api/plan/today: example route through the EnginePort.
import { Controller, Get, Inject } from '@nestjs/common';
import { ENGINE_PORT, type CurrentUser, type EnginePort } from '@stepzero/contracts';
import { CurrentUserParam } from '../auth/current-user.decorator';

@Controller('plan')
export class TodayController {
  constructor(@Inject(ENGINE_PORT) private readonly engine: EnginePort) {}

  @Get('today')
  today(@CurrentUserParam() user: CurrentUser) {
    return this.engine.getTodayPlan(user.id, new Date().toISOString().slice(0, 10));
  }
}
