// Owned by plan. The plan API: onboarding, today, logs, meals (planned by Claude, or by the generator), groceries, review, changes.
// Every route goes through PlanEngine (the real EnginePort), so the web app, the coach chat and the MCP server agree.
import { Body, Controller, Delete, Get, Header, HttpCode, Param, ParseUUIDPipe, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { z } from 'zod';
import {
  addNoteInput, coachAsk, coachThread, proposeChangesInput, finishWorkoutInput, fatigueInput, isoDate, logSetInput, logStepsInput, markMealInput, phaseGoalInput, planSettingsInput, type PlanSettings, progressQuery, skipWorkoutInput, logWeightInput, onboardingInput, pickWeekInput, rateDishInput, swapDishInput, weekMealPlanInput, workoutDayQuery, type CoachEvent, type CurrentUser, type OnboardingResult, type PlanStatus, type ProposedChange,
} from '@stepzero/contracts';
import { CurrentUserParam } from '../auth/current-user.decorator';
import { Coach } from './coach';
import { today } from './dates';
import { PlanEngine } from './plan-engine';
import { progressCsv, progressRange } from './progress';
import { PlanTracking } from './tracking';
import { parse } from './validate';

const week = z.object({ week: isoDate.optional() });
const mealSlot = z.enum(['breakfast', 'lunch', 'dinner']);
const recipesQuery = z.object({ maxMinutes: z.coerce.number().int().min(5).max(180).optional(), exclude: z.string().max(400).optional() });

@Controller('plan')
export class PlanController {
  constructor(private readonly engine: PlanEngine, private readonly tracking: PlanTracking, private readonly coach: Coach) {}

  @Post('onboarding')
  @HttpCode(200)
  async onboarding(@CurrentUserParam() u: CurrentUser, @Body() body: unknown): Promise<OnboardingResult> {
    const r = await this.engine.onboard(u.id, parse(onboardingInput, body));
    return { ...r, trainingWeek: await this.tracking.trainingWeek(u.id, today()) };
  }

  /** Whether the user has a plan yet (the app sends them to onboarding if not), and whether to show numbers. */
  @Get('status')
  async status(@CurrentUserParam() u: CurrentUser): Promise<PlanStatus> {
    const p = await this.engine.findProfile(u.id);
    return { onboarded: p !== null, showNumbers: !(p?.noNumbers ?? false) };
  }

  @Get('profile')
  profile(@CurrentUserParam() u: CurrentUser) {
    return this.engine.profile(u.id);
  }

  /** Settings > "Your plan": weight, meals per day, budget and what the coach remembers. */
  @Get('settings')
  settings(@CurrentUserParam() u: CurrentUser): Promise<PlanSettings> {
    return this.engine.getSettings(u.id);
  }

  @Post('settings')
  @HttpCode(200)
  updateSettings(@CurrentUserParam() u: CurrentUser, @Body() body: unknown): Promise<PlanSettings> {
    return this.engine.updateSettings(u.id, parse(planSettingsInput, body));
  }

  @Delete('notes/:id')
  @HttpCode(200)
  async forget(@CurrentUserParam() u: CurrentUser, @Param('id', ParseUUIDPipe) id: string) {
    await this.engine.forgetNote(u.id, id);
    return { ok: true };
  }

  @Get('today')
  today(@CurrentUserParam() u: CurrentUser) {
    return this.engine.getTodayPlan(u.id, today());
  }

  @Post('steps')
  @HttpCode(200)
  async steps(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    const i = parse(logStepsInput, body);
    await this.engine.logSteps(u.id, i.date, i.steps);
    return { ok: true };
  }

  @Post('weight')
  @HttpCode(200)
  async weight(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    const i = parse(logWeightInput, body);
    await this.engine.logWeight(u.id, i.date, i.kg);
    return { ok: true };
  }

  @Post('fatigue')
  @HttpCode(200)
  async fatigue(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    const i = parse(fatigueInput, body);
    await this.engine.logFatigue(u.id, i.date, i.signals);
    return { ok: true };
  }

  /** "I like my body now" (fat loss, reset) or "that's enough fat" (lean bulk): the next night moves to the next phase. */
  @Post('phase/goal')
  @HttpCode(200)
  phaseGoal(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    return this.engine.setPhaseGoal(u.id, parse(phaseGoalInput, body).reached);
  }

  /** Runs tonight's decision now for this user (the nightly job does it for everyone). */
  @Post('decide')
  @HttpCode(200)
  decide(@CurrentUserParam() u: CurrentUser) {
    return this.engine.runDailyDecision(u.id);
  }

  // ---------- trainings ----------

  @Get('workouts')
  trainingWeek(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.tracking.trainingWeek(u.id, parse(week, q).week ?? today());
  }

  /** The workout of a day (created with its progression the first time); ?type=no_excuse for the home session. null on a rest day. */
  @Get('workouts/day/:date')
  workoutOn(@CurrentUserParam() u: CurrentUser, @Param('date') date: string, @Query() q: unknown) {
    return this.tracking.workoutOn(u.id, parse(isoDate, date), parse(workoutDayQuery, q).type);
  }

  @Get('workouts/:id')
  workout(@CurrentUserParam() u: CurrentUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tracking.detail(u.id, id);
  }

  @Post('workouts/:id/sets')
  @HttpCode(200)
  logSet(@CurrentUserParam() u: CurrentUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    return this.tracking.logSet(u.id, id, parse(logSetInput, body));
  }

  @Post('workouts/:id/finish')
  @HttpCode(200)
  finish(@CurrentUserParam() u: CurrentUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    return this.tracking.finish(u.id, id, parse(finishWorkoutInput, body ?? {}));
  }

  @Post('workouts/:id/skip')
  @HttpCode(200)
  skip(@CurrentUserParam() u: CurrentUser, @Param('id', ParseUUIDPipe) id: string, @Body() body: unknown) {
    return this.tracking.skip(u.id, id, parse(skipWorkoutInput, body ?? {}).reason);
  }

  // ---------- meals ----------

  /** Eaten or skipped (with why). */
  @Post('meals/mark')
  @HttpCode(200)
  markMeal(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    const i = parse(markMealInput, body);
    return this.tracking.markMeal(u.id, i.date, i.slot, i.eaten, i.reason, i.kcal);
  }

  /** My meals: the week (this week is filled on first open; another week stays empty until planned). */
  @Get('meals')
  mealsWeek(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getMealsWeek(u.id, parse(week, q).week ?? today());
  }

  /** One meal: recipe, grams, nutrition, swaps. */
  @Get('meals/:date/:slot')
  meal(@CurrentUserParam() u: CurrentUser, @Param('date') date: string, @Param('slot') slot: string) {
    return this.engine.getMealDetail(u.id, parse(isoDate, date), parse(mealSlot, slot));
  }

  /** Clears a week that hasn't started (to plan it another way). */
  @Post('week/clear')
  @HttpCode(200)
  clearWeek(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    return this.engine.clearWeek(u.id, parse(z.object({ week: isoDate }), body).week);
  }

  // ---------- Ask the coach ----------

  /** The messages of a thread (a workout or a meal) and how many the user has left today. */
  @Get('coach')
  coachHistory(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    const i = parse(z.object({ thread: coachThread, ref: z.string().min(1).max(80) }), q);
    return this.coach.history(u.id, i.thread, i.ref);
  }

  /** One question, answered as Server-Sent Events (CoachEvent per `data:` line). Limits and unknown threads are plain 4xx errors. */
  @Post('coach')
  async coachAsk(@CurrentUserParam() u: CurrentUser, @Body() body: unknown, @Res() res: Response) {
    const ask = parse(coachAsk, body);
    const stop = new AbortController();
    res.on('close', () => stop.abort()); // the user closed the drawer: stop paying for the answer
    let open = false;
    const emit = (e: CoachEvent) => {
      if (!open) {
        open = true;
        res.status(200).set({ 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
        res.flushHeaders();
      }
      if (!res.writableEnded) res.write(`data: ${JSON.stringify(e)}\n\n`);
    };
    try {
      await this.coach.ask(u.id, ask, emit, stop.signal);
    } catch (e) {
      if (!open) throw e; // nothing sent yet: Nest answers with the right status
      emit({ type: 'error', code: 'failed', message: "The coach couldn't answer. Try again." });
    }
    if (open) res.end();
    else res.status(204).end();
  }

  // ---------- My data ----------

  @Get('progress')
  progress(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    const i = parse(progressQuery, q), r = progressRange(i.from, i.to);
    return this.engine.getProgress(u.id, r.from, r.to);
  }

  @Get('progress/export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="stepzero-data.csv"')
  async exportProgress(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    const i = parse(progressQuery, q), r = progressRange(i.from, i.to);
    return progressCsv(await this.engine.getProgress(u.id, r.from, r.to));
  }

  @Get('menu')
  menu(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getMenu(u.id, parse(week, q).week ?? today());
  }

  @Get('recipes')
  recipes(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    const i = parse(recipesQuery, q);
    return this.engine.listRecipes(u.id, { maxMinutes: i.maxMinutes, exclude: i.exclude?.split(',').filter(Boolean) });
  }

  @Post('week/generate')
  @HttpCode(200)
  generate(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    return this.engine.generateWeek(u.id, parse(week, body ?? {}).week ?? today());
  }

  /** What the user's Claude needs to plan the week's meals (the MCP's get_meal_brief). */
  @Get('meal-brief')
  mealBrief(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getMealBrief(u.id, parse(week, q).week ?? today());
  }

  /** The week Claude planned with Carrefour products: checked, sized, saved; answers with the cart. */
  @Post('week')
  @HttpCode(200)
  setWeek(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    return this.engine.setWeekMealPlan(u.id, parse(weekMealPlanInput, body));
  }

  /** Dinners the user picked from the menu in the app. */
  @Post('week/pick')
  @HttpCode(200)
  pickWeek(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    return this.engine.pickWeek(u.id, parse(pickWeekInput, body));
  }

  @Post('meals/swap')
  @HttpCode(200)
  swap(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    const i = parse(swapDishInput, body);
    return this.engine.swapDish(u.id, i.date, i.slot, i.swap, i.ingredientId);
  }

  @Post('recipes/rate')
  @HttpCode(200)
  rate(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    const i = parse(rateDishInput, body);
    return this.engine.rateDish(u.id, i.recipeId, i.stars);
  }

  @Get('shopping-list')
  shopping(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getShoppingList(u.id, parse(week, q).week ?? today());
  }

  @Get('week-review')
  review(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getWeekReview(u.id, parse(week, q).week ?? today());
  }

  @Post('changes')
  @HttpCode(200)
  changes(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    return this.engine.proposeChanges(u.id, parse(proposeChangesInput, body).changes as ProposedChange[]);
  }

  /** What the user told Claude that the plan should remember (the MCP tool add_context_note). */
  @Post('notes')
  @HttpCode(200)
  async note(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    await this.engine.addContextNote(u.id, parse(addNoteInput, body).text, 'mcp');
    return { ok: true };
  }
}
