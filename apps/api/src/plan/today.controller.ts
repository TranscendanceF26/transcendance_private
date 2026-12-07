// Owned by plan. Today's plan and the daily step log, through the EnginePort.
import { BadRequestException, Body, Controller, Get, HttpCode, Inject, Post } from '@nestjs/common';
import { ENGINE_PORT, logStepsInput, type CurrentUser, type EnginePort } from '@stepzero/contracts';
import { CurrentUserParam } from '../auth/current-user.decorator';

@Controller('plan')
export class TodayController {
  constructor(@Inject(ENGINE_PORT) private readonly engine: EnginePort) {}

  @Get('today')
  today(@CurrentUserParam() user: CurrentUser) {
    return this.engine.getTodayPlan(user.id, new Date().toISOString().slice(0, 10));
  }

  @Post('steps')
  @HttpCode(200)
  async steps(@CurrentUserParam() user: CurrentUser, @Body() body: unknown) {
    const input = logStepsInput.safeParse(body);
    if (!input.success) throw new BadRequestException(input.error.issues.map((i) => i.message).join(', '));
    await this.engine.logSteps(user.id, input.data.date, input.data.steps);
    return { ok: true };
  }
}
