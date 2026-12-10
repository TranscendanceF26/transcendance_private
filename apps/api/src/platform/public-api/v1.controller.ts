// Owned by platform. The public API, /api/v1: a user's plan and logs for their own scripts and apps, with an API key.
// Every answer comes from the plan engine (EnginePort), so the numbers are the app's. Documented in openapi.ts (/api/docs).
import { Body, Controller, Delete, Get, HttpCode, Inject, Param, Post, Put, Query, Req, UseGuards } from '@nestjs/common';
import { addNoteInput, ENGINE_PORT, isoDate, logStepsInput, logWeightInput, progressQuery, type CurrentUser, type EnginePort } from '@stepzero/contracts';
import { z } from 'zod';
import { CurrentUserParam } from '../../auth/current-user.decorator';
import { Public } from '../../auth/public.decorator';
import { today } from '../../plan/dates';
import { progressRange } from '../../plan/progress';
import { parseInput } from '../validate';
import { ApiKeyGuard, type ApiRequest } from './api-key.guard';
import { ApiKeys } from './api-keys.service';

const dateQuery = z.object({ date: isoDate.optional() });
const weekQuery = z.object({ week: isoDate.optional() });
const recipesQuery = z.object({ maxMinutes: z.coerce.number().int().min(5).max(180).optional(), exclude: z.string().max(400).optional() });
const stepsBody = logStepsInput.pick({ steps: true });
const weightBody = logWeightInput.pick({ kg: true });

@Public() // not the app's session cookie: ApiKeyGuard checks the key
@UseGuards(ApiKeyGuard)
@Controller('v1')
export class PublicApiController {
  constructor(@Inject(ENGINE_PORT) private readonly engine: EnginePort, private readonly keys: ApiKeys) {}

  @Get('today')
  todayPlan(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getTodayPlan(u.id, parseInput(dateQuery, q).date ?? today());
  }

  @Get('progress')
  progress(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    const i = parseInput(progressQuery, q), r = progressRange(i.from, i.to);
    return this.engine.getProgress(u.id, r.from, r.to);
  }

  @Get('week-review')
  weekReview(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getWeekReview(u.id, parseInput(weekQuery, q).week ?? today());
  }

  @Get('shopping-list')
  shoppingList(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getShoppingList(u.id, parseInput(weekQuery, q).week ?? today());
  }

  @Get('meals')
  mealsWeek(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getMealsWeek(u.id, parseInput(weekQuery, q).week ?? today());
  }

  @Get('meal-brief')
  mealBrief(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    return this.engine.getMealBrief(u.id, parseInput(weekQuery, q).week ?? today());
  }

  @Get('recipes')
  recipes(@CurrentUserParam() u: CurrentUser, @Query() q: unknown) {
    const i = parseInput(recipesQuery, q);
    return this.engine.listRecipes(u.id, { maxMinutes: i.maxMinutes, exclude: i.exclude?.split(',').map((s) => s.trim()).filter(Boolean) });
  }

  @Put('steps/:date')
  async logSteps(@CurrentUserParam() u: CurrentUser, @Param('date') date: string, @Body() body: unknown) {
    const d = parseInput(isoDate, date), { steps } = parseInput(stepsBody, body);
    await this.engine.logSteps(u.id, d, steps);
    return { date: d, steps };
  }

  @Put('weight/:date')
  async logWeight(@CurrentUserParam() u: CurrentUser, @Param('date') date: string, @Body() body: unknown) {
    const d = parseInput(isoDate, date), { kg } = parseInput(weightBody, body);
    await this.engine.logWeight(u.id, d, kg);
    return { date: d, kg };
  }

  @Post('notes')
  @HttpCode(201)
  async addNote(@CurrentUserParam() u: CurrentUser, @Body() body: unknown) {
    const { text } = parseInput(addNoteInput, body);
    await this.engine.addContextNote(u.id, text, 'mcp');
    return { text };
  }

  /** Revokes the key that makes this call (a leaked key can be killed with itself). */
  @Delete('key')
  @HttpCode(204)
  async revokeKey(@CurrentUserParam() u: CurrentUser, @Req() req: ApiRequest): Promise<void> {
    await this.keys.revoke(u.id, req.apiKeyId!);
  }
}
