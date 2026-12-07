// Owned by plan: engine, onboarding, trainings, meals, data, coach chat.
// ENGINE_PORT is bound to platform's FakeEngine until the real engine lands: swap useClass then.
import { Module } from '@nestjs/common';
import { ENGINE_PORT } from '@stepzero/contracts';
import { FakeEngine } from '../platform/fake-engine';
import { TodayController } from './today.controller';

@Module({
  controllers: [TodayController],
  providers: [{ provide: ENGINE_PORT, useClass: FakeEngine }],
  exports: [ENGINE_PORT],
})
export class PlanModule {}
