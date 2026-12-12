import { renderToString } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import type { TrainingWeek, WorkoutDetail } from '@stepzero/contracts';
import { CardBody, RestCard } from '../TrainingsPage';
import { dayState, WeekList } from './WeekDialog';

const T = '2026-12-12';
const ex = (i: number) => ({ exerciseId: `e${i}`, name: `Exercise ${i}`, sets: 3, repsMin: 8, repsMax: 12, restS: 90, loadKg: 40, rirTarget: 2,
  workS: null, muscle: null, cue: null, videoUrl: null, logged: [], lastTime: null }) as unknown as WorkoutDetail['exercises'][number];
const workout: WorkoutDetail = { id: 'w', date: T, type: 'gym', name: 'Lower 2', status: 'planned', note: null, rounds: null, feltEasy: null, exercises: Array.from({ length: 7 }, (_, i) => ex(i)) };
const days = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13'];
const week: TrainingWeek = { weekStart: days[0]!, days: days.map((date, i) => ({ date, rest: i % 2 === 1, type: i % 2 ? null : 'gym', name: i % 2 ? 'Rest' : `Session ${i}`, workoutId: null, status: i === 0 ? 'done' : i === 2 ? 'missed' : 'planned' })) };
const html = (n: React.ReactNode) => renderToString(<MemoryRouter>{n}</MemoryRouter>);

describe('My trainings cards', () => {
  it('a rest day says so, as a done state', () => {
    expect(html(<RestCard />)).toMatch(/q-state good">Rest day/);
  });
  it('a session card lists five exercises then "+n more"', () => {
    const h = html(<CardBody w={workout} gym />);
    expect(h.match(/<li>/g)).toHaveLength(6);
    expect(h).toMatch(/\+(<!-- -->)?2(<!-- -->)? more/);
    expect(h).toContain('3×8–12');
  });
});

describe('the week', () => {
  it('has seven rows, today outlined, future sessions as previews', () => {
    const h = html(<WeekList week={week} today={T} />);
    expect(h.match(/class="sz-wk( today)?"/g)).toHaveLength(7);
    expect(h.match(/sz-wk today/g)).toHaveLength(1);
    expect(h).toContain('>Preview<');
    expect(h).toContain('href="/trainings/2026-12-11/gym"');
    expect(h).toContain('href="/trainings"'); // today's rest day: the page itself
  });
  it('names each day state', () => {
    const d = week.days;
    expect(dayState(d[0]!, T).text).toBe('Done');
    expect(dayState(d[2]!, T).text).toBe('Missed');
    expect(dayState(d[1]!, T)).toEqual({ text: 'Rest day', good: true });
    expect(dayState(d[4]!, T).text).toBe('Not logged');
    expect(dayState(d[6]!, '2026-12-08').text).toBe('Planned');
  });
});
