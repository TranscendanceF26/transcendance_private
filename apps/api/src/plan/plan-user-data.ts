// Owned by plan. GDPR (UserDataProvider): everything plan stores about a user, for the export, and its deletion.
// Every plan table hangs off `profiles` with a cascade, so deleting the profile erases them all. Shared rows (shop
// products, recipes and templates) hold no personal data and stay.
import { Injectable } from '@nestjs/common';
import type { UserDataProvider } from '@stepzero/contracts';
import { PrismaService } from '../platform/prisma.service';

@Injectable()
export class PlanUserData implements UserDataProvider {
  readonly pillar = 'plan' as const;
  constructor(private readonly db: PrismaService) {}

  async exportUserData(userId: string): Promise<Record<string, unknown>> {
    const where = { userId };
    const [profile, dailyLogs, phases, targets, decisions, notes, ratings, meals, workouts, chatMessages] = await Promise.all([
      this.db.profile.findUnique({ where }),
      this.db.dailyLog.findMany({ where, orderBy: { date: 'asc' } }),
      this.db.phase.findMany({ where, orderBy: { startedAt: 'asc' } }),
      this.db.nutritionTarget.findMany({ where, orderBy: { validFrom: 'asc' } }),
      this.db.engineDecision.findMany({ where, orderBy: { at: 'asc' } }),
      this.db.contextNote.findMany({ where, orderBy: { createdAt: 'asc' } }),
      this.db.recipeRating.findMany({ where, include: { recipe: { select: { name: true } } } }),
      this.db.meal.findMany({ where, orderBy: [{ date: 'asc' }, { slot: 'asc' }], include: { recipe: { select: { name: true } }, ingredients: { include: { ingredient: { select: { name: true, ean: true } } } } } }),
      this.db.workout.findMany({ where, orderBy: { date: 'asc' }, include: { exercises: { orderBy: { order: 'asc' } }, sets: { orderBy: [{ exerciseId: 'asc' }, { setNo: 'asc' }] } } }),
      this.db.chatMessage.findMany({ where, orderBy: { createdAt: 'asc' } }),
    ]);
    return { profile, dailyLogs, phases, nutritionTargets: targets, engineDecisions: decisions, contextNotes: notes, recipeRatings: ratings, meals, workouts, chatMessages };
  }

  async deleteUserData(userId: string): Promise<void> {
    await this.db.profile.deleteMany({ where: { userId } });
  }
}
