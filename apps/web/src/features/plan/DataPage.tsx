// Owned by plan. My data (Quest Mode, as in Fable's reference): the world of the open phase, Today's quests (the two daily logs
// live there, once), then the world map, which is the last thing on the page.
import { useCallback, useMemo, useRef } from 'react';
import { useOnline } from '../../pwa/OfflineBanner';
import { errorText } from './api';
import { useProgress } from './data/api';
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
import { isoDay, mondayOf } from './trainings/format';
import { useTrainingWeek } from './trainings/api';

export function DataPage() {
  const today = isoDay(), monday = mondayOf(today);
  const dayQ = useProgress({ from: today, to: today });
  const meals = useMealsWeek(monday), week = useTrainingWeek(monday);
  const online = useOnline();
  const p = dayQ.data;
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
      {!p && dayQ.isPending && !online && <p role="status" className="q-sub mt-4">My data needs a connection: your weight and calories are never saved on this device. Reconnect to see them.</p>}
    </WorldHero>
  );
}
