// Owned by plan: engine, onboarding, trainings, meals, data, coach chat.
// ENGINE_PORT is the real engine (PlanEngine): other pillars inject ENGINE_PORT, plan's controller uses PlanEngine directly.
// ADHERENCE_PORT is PlanAdherence: how friends are doing (done vs planned), for crew's Today board and week ranking.
import { Module } from '@nestjs/common';
import { ADHERENCE_PORT, ENGINE_PORT } from '@stepzero/contracts';
import { PlanAdherence } from './adherence';
import { Activity } from './activity';
import { Coach } from './coach';
import { ClaudeCoachLlm, CoachLlm } from './coach-llm';
import { Nightly } from './nightly';
import { OpenFoodFacts } from './open-food-facts';
import { PlanController } from './plan.controller';
import { PlanEngine } from './plan-engine';
import { PlanUserData } from './plan-user-data';
import { ShopProducts } from './shop-products';
import { PlanTracking } from './tracking';

@Module({
  controllers: [PlanController],
  providers: [Coach, { provide: CoachLlm, useClass: ClaudeCoachLlm }, PlanEngine, PlanTracking, ShopProducts, OpenFoodFacts, Activity, PlanUserData, { provide: ENGINE_PORT, useExisting: PlanEngine }, Nightly,
    PlanAdherence, { provide: ADHERENCE_PORT, useExisting: PlanAdherence }],
  // PlanUserData: plan's GDPR provider, for platform's export and deletion. ADHERENCE_PORT: crew's Today board and ranking.
  exports: [ENGINE_PORT, PlanUserData, ADHERENCE_PORT],
})
export class PlanModule {}
