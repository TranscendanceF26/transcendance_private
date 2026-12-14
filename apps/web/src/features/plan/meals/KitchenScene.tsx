// Owned by plan. The living kitchen behind My meals (platform's room engine, features/platform/world/room): the approved
// kitchen picture, with what moves in it. It adds no control. The lamps burn brighter as the day's meals get cooked
// (saved state); when every meal is cooked the fire burns low and the pot stops steaming.
import { useMemo } from 'react';
import { KITCHEN } from '../../platform/world/room/kitchen';
import { RoomStage } from '../../platform/world/room/RoomStage';
import type { RoomState } from '../../platform/world/room/room';
import { mondayOf } from '../trainings/format';
import { useMealsWeek } from './api';

/** `date` is the day whose meals the room follows. */
export function KitchenScene({ date }: { date: string }) {
  const week = useMealsWeek(mondayOf(date));
  const meals = week.data?.days.find((d) => d.date === date)?.meals;
  const state = useMemo<RoomState>(() => {
    const cooked = (meals ?? []).filter((m) => m.eaten === true).length, total = meals?.length ?? 0;
    return { lamp: total ? cooked / total : 0.5, done: total > 0 && cooked === total };
  }, [meals]);
  return <RoomStage config={KITCHEN} state={state} />;
}
