// Owned by claude (Goal 4). Training: the set-by-set cockpit. The session, targets, logged sets and "last time" come from
// the API; a set is keyed by workout, exercise and set number, never by where the card happens to be.
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { finishWorkoutInput, isoDate, logSetInput, workoutType, type WorkoutDetail, type WorkoutResult } from '@stepzero/contracts';
import { z } from 'zod';
import { api } from '../api.js';
import { opens, safe, show, site } from './kit.js';
import type { TrainingCard } from './types.js';

const todayIs = async () => (await api<{ date: string }>('/plan/today')).date;
/** The clips are served by the website: the card needs the full address. */
const withMedia = (w: WorkoutDetail): WorkoutDetail => ({ ...w, exercises: w.exercises.map((e) => ({ ...e, videoUrl: e.videoUrl && e.videoUrl.startsWith('/') ? site() + e.videoUrl : e.videoUrl })) });

const target = (e: WorkoutDetail['exercises'][number]) => (e.workS !== null ? `${e.workS} s work, ${e.restS} s rest` : `${e.sets} x ${e.repsMin}-${e.repsMax}${e.loadKg ? ` @ ${e.loadKg} kg` : ''}, rest ${e.restS} s`);
export function trainingText(c: TrainingCard): string {
  const w = c.workout;
  if (!w) return `${c.date} is a rest day in the Stepzero plan: no workout to log. An optional no-excuse session exists (get_workout with type no_excuse).`;
  const rows = w.exercises.map((e) => {
    const logged = e.logged.map((s) => `set ${s.setNo}: ${s.repsDone ?? '?'}${e.workS !== null ? ' s' : ` reps${s.loadKg !== null ? ` @ ${s.loadKg} kg` : ''}`}`).join(', ');
    return `- ${e.name} [${e.exerciseId}]: ${target(e)}. Logged: ${logged || 'nothing yet'}.${e.cue ? ` Cue: ${e.cue}` : ''}`;
  }).join('\n');
  const next = c.result ? `\nFinished. Next time: ${c.result.next.map((n) => `${n.name}: ${n.reason}`).join(' ')}` : '';
  return [
    `${w.name} (${w.type === 'gym' ? 'gym' : 'no-excuse'}), ${w.date}, status ${w.status}${w.rounds ? `, ${w.rounds} rounds` : ''}.${w.id ? ` Workout id ${w.id}.` : ' Preview of a future day: it cannot be logged yet.'}`,
    rows + next,
    'Log a set only with reps and load the user states (log_set). A set is never done because time passed. Targets come from the Stepzero engine: use propose_changes to change them.',
  ].join('\n');
}

async function load(date: string | undefined, type: 'gym' | 'no_excuse' | undefined, result?: WorkoutResult): Promise<TrainingCard> {
  const today = await todayIs();
  const day = date ?? today;
  const w = await api<WorkoutDetail | null>(`/plan/workouts/day/${day}${type ? `?type=${type}` : ''}`);
  return { card: 'training', date: day, today, rest: !w, workout: w ? withMedia(w) : null, ...(result ? { result } : {}) };
}

export function registerTraining(server: McpServer) {
  registerAppTool(
    server,
    'get_workout',
    {
      title: 'Training',
      description:
        "Shows one training session as the Training card: exercises, target sets, reps and load, rest, the cue and demo clip, what is logged and what the user did last time. type gym is the program's session; no_excuse is the home session with no equipment (also available on a rest day). Use it for \"show me today's training\", \"start my workout\", \"show me the squat video\". It only reads.",
      inputSchema: { date: isoDate.optional().describe('YYYY-MM-DD. Default: today.'), type: workoutType.optional().describe('Default: the one the program planned for that day.') },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: opens,
    },
    ({ date, type }) => safe(async () => { const c = await load(date, type); return show(c, trainingText(c)); }),
  );

  registerAppTool(
    server,
    'log_set',
    {
      title: 'Log a set',
      description:
        'Saves one set as the user did it: reps (seconds of work for a no-excuse exercise) and load in kg (null for bodyweight). Use the workout id and exercise id from get_workout, and the set number the user means. Only with values the user stated. Logging the same set number again corrects it.',
      inputSchema: { workoutId: z.string().uuid(), ...logSetInput.shape },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
      _meta: opens,
    },
    ({ workoutId, ...set }) => safe(async () => {
      const w = await api<WorkoutDetail>(`/plan/workouts/${workoutId}/sets`, { method: 'POST', body: JSON.stringify(set) });
      const c: TrainingCard = { card: 'training', date: w.date, today: await todayIs(), rest: false, workout: withMedia(w) };
      return show(c, `Logged set ${set.setNo} of ${set.exerciseId}.\n${trainingText(c)}`);
    }),
  );

  registerAppTool(
    server,
    'finish_workout',
    {
      title: 'Finish the workout',
      description:
        'Finishes a workout and returns what changes next time for each exercise (the engine\'s double progression). Ask before finishing if sets are still unlogged: finishing is the user\'s decision. easy: the "felt easy?" answer of a no-excuse session.',
      inputSchema: { workoutId: z.string().uuid(), ...finishWorkoutInput.shape },
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
      _meta: opens,
    },
    ({ workoutId, ...opts }) => safe(async () => {
      const result = await api<WorkoutResult>(`/plan/workouts/${workoutId}/finish`, { method: 'POST', body: JSON.stringify(opts) });
      const w = await api<WorkoutDetail>(`/plan/workouts/${workoutId}`);
      const c: TrainingCard = { card: 'training', date: w.date, today: await todayIs(), rest: false, workout: withMedia(w), result };
      return show(c, trainingText(c));
    }),
  );
}
