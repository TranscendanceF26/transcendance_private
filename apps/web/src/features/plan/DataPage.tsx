// Owned by plan. My data (Quest Mode; docs/prototype/index.html, rData; docs/product.md "My data"): the world of the open phase
// with Today's quests (the two daily logs live there, once), the world map, then the journey (tap a phase for its goal, rules and exit),
// weight, calories and steps over a date range with the phase bands behind, the engine's decision log, a table view and CSV export.
import { useCallback, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useOnline } from '../../pwa/OfflineBanner';
import { Button } from '../../ui/controls';
import { errorText } from './api';
import { Charts, Decisions, RangePicker } from './data/Charts';
import { Journey } from './data/Journey';
import { downloadCsv, useProgress, type Range } from './data/api';
import { RANGES } from './data/format';
import { useMealsWeek } from './meals/api';
import { subjectsOf } from './coach/format';
import { CoachFab } from './quest/CoachFab';
import { PhaseChange } from './quest/PhaseChange';
import { QuestPanel } from './quest/QuestPanel';
import { QuestRoute } from './quest/QuestRoute';
import { WorldHero, type WorldHeroHandle } from './quest/WorldHero';
import { heroOf, questsOf } from './quest/quests';
import { useRewards } from './quest/useRewards';
import { WORLDS } from './quest/worlds';
import { addDays, isoDay, mondayOf } from './trainings/format';
import { useTrainingWeek } from './trainings/api';

const ISO = /^\d{4}-\d{2}-\d{2}$/;

export function DataPage() {
  const today = isoDay(), monday = mondayOf(today);
  const [params, setParams] = useSearchParams();
  const from = params.get('from') ?? '', to = params.get('to') ?? '';
  const custom = ISO.test(from) && ISO.test(to) && from <= to;
  const days = RANGES.some((r) => r.value === Number(params.get('days'))) ? Number(params.get('days')) : 30;
  const range: Range = custom ? { from, to } : { from: addDays(today, -(days - 1)), to: today };
  const q = useProgress(range);
  const dayQ = useProgress({ from: today, to: today }); // today's row, independent of the chart range
  const meals = useMealsWeek(monday), week = useTrainingWeek(monday);
  const online = useOnline();
  const p = dayQ.data, c = q.data;
  const hero = heroOf(p ?? { path: [], journey: [], now: null });
  const heroRef = useRef<WorldHeroHandle>(null);
  const todayMeals = meals.data?.days.find((d) => d.date === today), todayTraining = week.data?.days.find((d) => d.date === today);
  // Only once the meals and the week have answered: a partial list (3 of 5 quests) would look complete and celebrate too early.
  const settled = !meals.isPending && !week.isPending;
  const quests = useMemo(() => (p && settled ? questsOf(today, p, todayMeals, todayTraining) : null), [today, p, settled, todayMeals, todayTraining]);
  const onLogged = useRewards(heroRef, quests, today);
  const onPhaseChange = useCallback(() => {
    heroRef.current?.cheer();
    heroRef.current?.light(true);
    setTimeout(() => heroRef.current?.light(false), 2600);
  }, []);

  return (
    <WorldHero ref={heroRef} {...hero}>
      <PhaseChange phase={p?.now?.phase} onShow={onPhaseChange} />
      <QuestPanel today={today} progress={p} meals={todayMeals} training={todayTraining} onLogged={onLogged}
        loading={dayQ.isPending && !p} error={dayQ.isError && !p ? errorText(dayQ.error) : null} onRetry={() => void dayQ.refetch()} />
      {p && <QuestRoute p={p} today={today} />}
      <CoachFab subjects={subjectsOf(todayTraining, todayMeals)} context={p?.now ? `${WORLDS[hero.world].n} · week ${p.now.week}` : null} />
      {!c && q.isPending && !online && <p role="status" className="q-sub mt-4">My data needs a connection: your weight and calories are never saved on this device. Reconnect to see them.</p>}
      {q.isError && !c && <p role="alert" className="q-error mt-4">Your data couldn't be loaded: {errorText(q.error)} Reload the page to try again.</p>}
      {c && (
        <>
          <ExportBar range={range} />
          <Journey p={c} today={today} />
          <RangePicker key={`${range.from}${range.to}`} days={custom ? null : days} range={range} today={today} loading={q.isFetching}
            onPreset={(d) => setParams({ days: String(d) }, { replace: true })}
            onCustom={(f, t) => setParams({ from: f, to: t }, { replace: true })} />
          {q.isError && <p role="alert" className="mt-3 text-warn">{errorText(q.error)}</p>}
          <Charts p={c} />
          <Decisions p={c} />
        </>
      )}
    </WorldHero>
  );
}

function ExportBar({ range }: { range: Range }) {
  const [err, setErr] = useState('');
  return (
    <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
      {err && <p role="alert" className="text-sm text-warn">{err}</p>}
      <Button onClick={() => { setErr(''); downloadCsv(range).catch((e) => setErr(errorText(e))); }}>Export CSV</Button>
    </div>
  );
}
