// Owned by plan. "Ask the coach" (docs/product.md §1 and §7): a short chat about one workout or one meal. The model is the
// Claude API (coach-llm.ts); it only PROPOSES: what the user tells it becomes a context note, and a change goes through the
// same engine validation as Claude's MCP changes (calorie floor, loaded injured areas, rep range). Capped in cost: a daily
// message limit per user, one answer at a time, short history, short answers, prompt caching.
import { ConflictException, HttpException, Injectable, NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import {
  COACH_NOTE_TYPES, PAINS, isoDate, type CoachAsk, type CoachEvent, type CoachHistory, type ProposedChange,
} from '@stepzero/contracts';
import { PrismaService } from '../platform/prisma.service';
import { program, userFile } from './coach-context';
import { CoachError, CoachLlm, toCoachError, type CoachTool, type CoachTurn } from './coach-llm';
import { addDays, today } from './dates';
import { buildProgress } from './progress';
import { PlanEngine } from './plan-engine';
import { PlanTracking } from './tracking';

const HISTORY_TURNS = 12; // what the model re-reads: the last six exchanges
const NOTES_IN_PROMPT = 15;
const FILE_DAYS = 365; // how far back the user's file reads (My data allows 366 days at a time)
const DEFAULT_LIMIT = 30; // messages a day per user (COACH_DAILY_LIMIT)

/** The proposals a chat may make: the ones the engine really applies. Calories belong to the nightly loop, not to a chat. */
const proposal = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('swap_exercise'), date: isoDate, from: z.string().max(60), to: z.string().max(60), reason: z.string().max(200) }),
  z.object({ kind: z.literal('set_reps'), exerciseId: z.string().max(60), sets: z.number().int(), repsMin: z.number().int(), repsMax: z.number().int(), loadKg: z.number().nullable() }),
]);
const noteInput = z.object({ type: z.enum(COACH_NOTE_TYPES), text: z.string().trim().min(3).max(200), area: z.enum(PAINS).optional() });

const TOOLS: CoachTool[] = [
  {
    name: 'save_note',
    description: 'Remember something the user told you so the plan can use it: an injury or pain (give the area), a food they dislike or feedback on this meal, a schedule limit, or anything else the plan should know. One short sentence in the third person. Not for small talk or questions.',
    input_schema: {
      type: 'object',
      properties: {
        type: { type: 'string', enum: [...COACH_NOTE_TYPES] },
        text: { type: 'string', maxLength: 200 },
        area: { type: 'string', enum: [...PAINS], description: 'For an injury only: the body area, so exercises that load it are replaced.' },
      },
      required: ['type', 'text'],
    },
  },
  {
    name: 'propose_changes',
    description: 'Propose changes to the plan. The engine checks each one and may refuse it with a reason: explain that reason to the user in your own words. Never say a change is done unless it came back applied.',
    input_schema: {
      type: 'object',
      properties: {
        changes: {
          type: 'array', maxItems: 3,
          items: {
            type: 'object',
            properties: {
              kind: { type: 'string', enum: ['swap_exercise', 'set_reps'] },
              date: { type: 'string', description: 'swap_exercise: the workout day, YYYY-MM-DD' },
              from: { type: 'string', description: 'swap_exercise: the exercise id to replace' },
              to: { type: 'string', description: 'swap_exercise: the exercise id that replaces it' },
              reason: { type: 'string' },
              exerciseId: { type: 'string', description: 'set_reps: the exercise id' },
              sets: { type: 'integer' }, repsMin: { type: 'integer' }, repsMax: { type: 'integer' },
              loadKg: { type: ['number', 'null'] },
            },
            required: ['kind'],
          },
        },
      },
      required: ['changes'],
    },
  },
];

const SYSTEM = `You are the user's Stepzero coach, inside the app (the COACH button on My data). They can ask you anything about their plan: today's workout or meal, why the engine did something, where they are on the world map, what a world means, how their progress looks.
- Answer in 2 to 5 short sentences of plain text (no markdown, no headings, no lists unless asked), in the language the user writes in. Explain the why simply, like a coach who knows them.
- Use the user's file and the program below: quote their own progress and the engine's own reasons rather than general advice. If something isn't in them, say you don't know.
- You coach training and everyday food. You are not a doctor: for sharp or lasting pain, numbness or dizziness, tell them to see a professional.
- The app's engine owns every number: never invent calories, grams, loads or rep ranges, and never promise a change the engine hasn't made. To change the workout, call propose_changes, then explain what the engine answered. A refusal comes with a reason: pass it on, and don't push back around it.
- Moving to another world is the engine's job or the user's own button ("I like my body now" and the like under the World map): point them to it, you can't press it for them.
- When the user tells you something the plan should remember (an injury, a dislike, feedback on a meal, a schedule limit), call save_note once. A calorie or portion complaint ("too much food") is feedback: save it, and say the nightly check reads the weight trend and adjusts.
- Never save a request you are refusing (an unsafe calorie target, a swap the engine refused): only what the plan should really remember.`;

@Injectable()
export class Coach {
  private readonly busy = new Set<string>();
  constructor(private readonly db: PrismaService, private readonly engine: PlanEngine, private readonly tracking: PlanTracking, private readonly llm: CoachLlm) {}

  private limit() {
    const n = Number(process.env.COACH_DAILY_LIMIT);
    return Number.isInteger(n) && n > 0 ? n : DEFAULT_LIMIT;
  }
  private async usedToday(userId: string) {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    return this.db.chatMessage.count({ where: { userId, role: 'user', createdAt: { gte: start } } });
  }

  async history(userId: string, thread: CoachAsk['thread'], refId: string): Promise<CoachHistory> {
    await this.engine.profile(userId);
    const rows = await this.db.chatMessage.findMany({ where: { userId, thread, refId }, orderBy: { createdAt: 'asc' }, take: 100 });
    const limit = this.limit();
    return {
      messages: rows.map((m) => ({ id: m.id, role: m.role as 'user' | 'assistant', content: m.content, at: m.createdAt.toISOString() })),
      left: Math.max(0, limit - (await this.usedToday(userId))), limit, available: this.llm.available,
    };
  }

  /**
   * Answers one message, streaming events to `emit`. Anything thrown BEFORE the first event is a plain HTTP error (unknown
   * thread, daily limit, an answer already running); once the stream is open, problems come as an `error` event.
   */
  async ask(userId: string, i: CoachAsk, emit: (e: CoachEvent) => void, signal: AbortSignal): Promise<void> {
    const profile = await this.engine.profile(userId);
    const subject = await this.subject(userId, i); // 404 for a thread that doesn't exist
    const limit = this.limit(), used = await this.usedToday(userId);
    if (used >= limit) throw new HttpException(`That's ${limit} messages today. The coach is back tomorrow.`, 429);
    if (this.busy.has(userId)) throw new ConflictException('The coach is still answering your last message.');
    this.busy.add(userId);
    try {
      if (!this.llm.available) return void emit({ type: 'error', code: 'unavailable', message: 'The coach is switched off on this server.' });
      const now = today();
      const [prior, notes, target, phase, progress] = await Promise.all([
        this.db.chatMessage.findMany({ where: { userId, thread: i.thread, refId: i.refId }, orderBy: { createdAt: 'desc' }, take: HISTORY_TURNS }),
        this.db.contextNote.findMany({ where: { userId, active: true }, orderBy: { createdAt: 'desc' }, take: NOTES_IN_PROMPT }),
        this.engine.target(userId),
        this.db.phase.findFirst({ where: { userId, endedAt: null }, orderBy: { startedAt: 'desc' } }),
        buildProgress(this.db, userId, addDays(now, -FILE_DAYS), now), // the last year: enough for "since you started"
      ]);
      const user = await this.db.chatMessage.create({ data: { userId, thread: i.thread, refId: i.refId, role: 'user', content: i.message } });
      const facts = [
        `About the user: goal ${profile.goal}, phase ${phase?.phase ?? 'unknown'}, ${profile.place} training, ${profile.mealsPerDay} meals a day, diet ${profile.diet}${profile.allergens.length ? `, allergies: ${profile.allergens.join(', ')}` : ''}${profile.dislikes.length ? `, dislikes: ${profile.dislikes.join(', ')}` : ''}${profile.pain.length ? `, pain: ${profile.pain.join(', ')}` : ''}.`,
        profile.noNumbers ? '' : `Daily target: ${target.kcal} kcal, ${target.proteinG} g protein.`,
        notes.length ? `What the user told the plan before:\n${notes.map((n) => `- ${n.text}`).join('\n')}` : '',
      ].filter(Boolean);
      const noNumbers = profile.noNumbers ? '\n- This user chose not to see numbers: never state calories, macros or body weight, and never suggest eating less.' : '';
      const system = {
        fixed: [SYSTEM + noNumbers, program(!profile.noNumbers)].join('\n\n'),
        live: [userFile(progress, now, { goal: profile.goal, stepCap: profile.stepCap }), facts.join('\n'), `What this conversation was opened on (today's plan):\n${subject}`].join('\n\n'),
      };

      let said = '';
      try {
        await this.llm.chat(
          { system, signal, tools: TOOLS, history: [...prior.reverse().map((m): CoachTurn => ({ role: m.role as CoachTurn['role'], content: m.content })), { role: 'user', content: i.message } as CoachTurn].slice(-HISTORY_TURNS) },
          {
            text: (t) => { said += t; emit({ type: 'text', text: t }); },
            tool: (name, input) => this.runTool(userId, name, input, emit),
          },
        );
      } catch (e) {
        const err = e instanceof CoachError ? e : toCoachError(e);
        // A failed attempt doesn't use up a message, and a half answer is kept.
        if (!said.trim()) await this.db.chatMessage.delete({ where: { id: user.id } });
        else await this.db.chatMessage.create({ data: { userId, thread: i.thread, refId: i.refId, role: 'assistant', content: said } });
        if (!signal.aborted) emit({ type: 'error', code: err.code, message: err.message });
        return;
      }
      if (said.trim()) await this.db.chatMessage.create({ data: { userId, thread: i.thread, refId: i.refId, role: 'assistant', content: said } });
      emit({ type: 'done', left: Math.max(0, limit - used - 1) });
    } finally {
      this.busy.delete(userId);
    }
  }

  /** What the thread is about, as the model reads it. Throws 404 when it doesn't exist. */
  private async subject(userId: string, i: CoachAsk): Promise<string> {
    const [date, what] = i.refId.split(':');
    if (!date || !what || !isoDate.safeParse(date).success) throw new NotFoundException('That workout or meal does not exist.');
    if (i.thread === 'workout') {
      if (what !== 'gym' && what !== 'no_excuse') throw new NotFoundException('That workout does not exist.');
      const w = await this.tracking.workoutOn(userId, date, what);
      if (!w) throw new NotFoundException('That is a rest day.');
      return `The workout: ${w.name} on ${w.date} (${w.status}).\nExercises (id: name, sets x reps, load):\n${w.exercises.map((e) => `- ${e.exerciseId}: ${e.name}, ${e.sets} x ${e.repsMin}-${e.repsMax}${e.loadKg !== null ? `, ${e.loadKg} kg` : ''}${e.muscle ? ` (${e.muscle})` : ''}`).join('\n')}`;
    }
    if (what !== 'breakfast' && what !== 'lunch' && what !== 'dinner') throw new NotFoundException('That meal does not exist.');
    const m = await this.engine.getMealDetail(userId, date, what);
    const nums = m.showNumbers ? ` ${m.nutrition.kcal} kcal, ${m.nutrition.proteinG} g protein.` : '';
    return `The meal: ${m.name} (${m.slot} on ${m.date}, ${m.minutes} minutes).${nums}\nIngredients: ${m.ingredients.map((x) => `${x.name}${m.showNumbers ? ` ${x.grams} g` : ''}`).join(', ')}.`;
  }

  private async runTool(userId: string, name: string, input: unknown, emit: (e: CoachEvent) => void): Promise<string> {
    if (name === 'save_note') {
      const n = noteInput.safeParse(input);
      if (!n.success) return 'Not saved: the note needs a type and a short text.';
      const { type, text, area } = n.data;
      await this.db.contextNote.create({ data: { userId, source: 'chat', type, text, ...(type === 'injury' && area ? { payload: { area } } : {}) } });
      // An injury changes the next workouts: the program is fitted to the profile's pain areas.
      if (type === 'injury' && area) {
        const p = await this.engine.profile(userId);
        if (!p.pain.includes(area)) await this.db.profile.update({ where: { userId }, data: { pain: [...p.pain, area] } });
      }
      emit({ type: 'note', noteType: type, text });
      return 'Saved.';
    }
    if (name === 'propose_changes') {
      const list = z.object({ changes: z.array(proposal).min(1).max(3) }).safeParse(input);
      if (!list.success) return 'Nothing was proposed: each change needs the fields of its kind.';
      const results = await this.engine.proposeChanges(userId, list.data.changes as ProposedChange[]);
      emit({ type: 'changes', results });
      return results.map((r) => `${r.change.kind}: ${r.applied ? 'applied' : 'refused'}. ${r.reason}`).join('\n');
    }
    return `Unknown tool ${name}.`;
  }
}
