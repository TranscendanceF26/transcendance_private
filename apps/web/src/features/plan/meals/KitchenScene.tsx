// Owned by plan. The living kitchen behind My meals (platform's room engine, features/platform/world/room). It adds no
// control: the room follows the day's meals. A cooked meal (saved) puts its plate on the table and brightens the lamp;
// when every meal is cooked the fire is banked. A skipped meal or a failed save changes nothing.
import { useEffect, useMemo, useRef, useState } from 'react';
import { KITCHEN } from '../../platform/world/room/kitchen';
import { RoomStage } from '../../platform/world/room/RoomStage';
import type { RoomState } from '../../platform/world/room/room';
import { mondayOf } from '../trainings/format';
import { useMealsWeek } from './api';

/** `station`: chop on My meals, stir on a recipe. `date` is the day whose meals the room shows. */
export function KitchenScene({ date, station }: { date: string; station: 'chop' | 'stir' }) {
  const week = useMealsWeek(mondayOf(date));
  const meals = week.data?.days.find((d) => d.date === date)?.meals;
  const state = useMemo<RoomState>(() => {
    const cooked = (meals ?? []).filter((m) => m.eaten === true).map((m) => m.slot), total = meals?.length ?? 0;
    return { station, plates: cooked, lamp: total ? cooked.length / total : 0.5, done: total > 0 && cooked.length === total };
  }, [meals, station]);
  // The reaction plays for a meal that turns cooked while the page is open (the refreshed, saved state), never on load.
  const before = useRef<number | null>(null), [react, setReact] = useState(0);
  useEffect(() => {
    if (!meals) return;
    const n = state.plates.length;
    if (before.current !== null && n > before.current) setReact((x) => x + 1);
    before.current = n;
  }, [meals, state.plates.length]);
  return <RoomStage config={KITCHEN} state={state} react={react} />;
}
