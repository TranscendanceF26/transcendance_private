// Owned by plan. The "Your plan" section of crew's Settings page (docs/contracts.md > SettingsSection): the morning weight,
// meals per day, the weekly budget, and what the coach remembers (each note can be forgotten).
// Crew's Settings page imports `planSettingsSections` and sorts every pillar's sections by `order`.
import { useState, type FormEvent } from 'react';
import type { SettingsSection } from '../../app/registry';
import { Button } from '../../ui/controls';
import { errorText } from './api';
import { useLogWeight } from './data/api';
import { parseKg } from './data/format';
import { parseBudget } from './settings/format';
import { useForgetNote, usePlanSettings, useSaveSettings } from './settings/api';
import { isoDay } from './trainings/format';

const input = 'min-h-12 w-32 border border-line bg-ground px-3 text-ink focus:border-ink';

function YourPlan() {
  const s = usePlanSettings(), save = useSaveSettings(), weigh = useLogWeight(), forget = useForgetNote();
  const [kg, setKg] = useState(''), [budget, setBudget] = useState<string | null>(null), [bad, setBad] = useState('');
  if (s.isPending) return <p className="text-muted">Loading…</p>;
  if (s.isError) return <p role="alert" className="text-warn">{errorText(s.error)}</p>;
  const d = s.data, shown = budget ?? String(d.weeklyBudgetEur);

  const onWeight = (e: FormEvent) => {
    e.preventDefault();
    const v = parseKg(kg);
    if (v === null) return setBad('Enter a weight between 30 and 300 kg.');
    setBad('');
    weigh.mutate({ date: isoDay(), kg: v }, { onSuccess: () => setKg('') });
  };
  const onBudget = (e: FormEvent) => {
    e.preventDefault();
    const v = parseBudget(shown);
    if (v === null) return setBad('Enter a weekly budget between 10 and 500 euros.');
    setBad('');
    save.mutate({ weeklyBudgetEur: v }, { onSuccess: () => setBudget(null) });
  };
  const err = bad || (weigh.isError ? errorText(weigh.error) : save.isError ? errorText(save.error) : forget.isError ? errorText(forget.error) : '');

  return (
    <div className="grid gap-6">
      <form onSubmit={onWeight} className="grid gap-2">
        <label htmlFor="yp-kg" className="label">Today's weight{d.weightKg !== null ? ` · last: ${d.weightKg} kg` : ''}</label>
        <div className="flex flex-wrap gap-2"><input id="yp-kg" className={input} inputMode="decimal" placeholder="kg" value={kg} onChange={(e) => setKg(e.target.value)} /><Button type="submit" disabled={weigh.isPending}>Save weight</Button></div>
      </form>

      <fieldset className="grid gap-2">
        <legend className="label">Meals a day</legend>
        <div className="flex gap-1.5">
          {([1, 2, 3] as const).map((n) => (
            <button key={n} type="button" aria-pressed={d.mealsPerDay === n} disabled={save.isPending} onClick={() => d.mealsPerDay !== n && save.mutate({ mealsPerDay: n })}
              className={`min-h-12 min-w-14 border px-4 font-semibold ${d.mealsPerDay === n ? 'border-ink bg-ink text-ground' : 'border-line hover:border-ink'}`}>{n}</button>
          ))}
        </div>
        <p className="text-sm text-muted">Applies to the weeks you plan from now on. A week already planned keeps its meals.</p>
      </fieldset>

      <form onSubmit={onBudget} className="grid gap-2">
        <label htmlFor="yp-budget" className="label">Weekly food budget (€)</label>
        <div className="flex flex-wrap gap-2"><input id="yp-budget" className={input} inputMode="decimal" value={shown} onChange={(e) => setBudget(e.target.value)} /><Button type="submit" disabled={save.isPending || budget === null}>Save budget</Button></div>
      </form>

      <div className="grid gap-2">
        <span className="label">What the coach remembers</span>
        {d.notes.length === 0 ? <p className="text-sm text-muted">Nothing yet. Tell Claude about an injury, a dislike or your schedule and it shows up here.</p> : (
          <ul className="grid gap-1.5">
            {d.notes.map((n) => (
              <li key={n.id} className="flex items-start justify-between gap-3 border border-line px-3 py-2 text-sm">
                <span>{n.text}</span>
                <button type="button" disabled={forget.isPending} onClick={() => forget.mutate(n.id)} aria-label={`Forget: ${n.text}`} className="shrink-0 underline-offset-2 hover:underline">Forget</button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {err && <p role="alert" className="text-sm text-warn">{err}</p>}
    </div>
  );
}

export const planSettingsSections: SettingsSection[] = [{ id: 'plan', title: 'Your plan', order: 20, element: YourPlan }];
