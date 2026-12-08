// Owned by plan: engine, onboarding, trainings, meals, data, coach chat.
// ENGINE_PORT is the real engine (PlanEngine): other pillars inject ENGINE_PORT, plan's controller uses PlanEngine directly.
import { Module } from '@nestjs/common';
import { ENGINE_PORT } from '@stepzero/contracts';
import { Nightly } from './nightly';
import { PlanController } from './plan.controller';
import { PlanEngine } from './plan-engine';

@Module({
  controllers: [PlanController],
  providers: [PlanEngine, { provide: ENGINE_PORT, useExisting: PlanEngine }, Nightly],
  exports: [ENGINE_PORT],
})
export class PlanModule {}
