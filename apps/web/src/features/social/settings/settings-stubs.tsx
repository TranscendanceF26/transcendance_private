// Owned by crew. DEV STUBS of other pillars' Settings sections, so the page can be built and reviewed alone
// (CLAUDE.md §1: "write a stub on your side that returns the prototype's sample data").
//   plan:     "Your plan" (weight, meals per day, weekly food budget) and "What the coach remembers"
//   platform: "Your data" (download, delete, redo onboarding)
// Nothing here is saved or sent anywhere. settings-sections.ts uses them only in dev and only while the real section is not registered.
import { useState } from 'react';
import { Link } from 'react-router';
import { Button } from '../../../ui/Button';

const field = 'w-full border border-line bg-ground px-3 py-3 text-ink placeholder:text-ink/40 focus:border-ink focus:outline-none';
const label = 'mb-1 block text-xs uppercase tracking-wider text-ink/60';
const note = 'mt-3 text-xs text-ink/50';

const sampleProfile = { weightKg: 78.4, meals: 2 as 1 | 2 | 3, budgetEur: 100 };

const sampleMemory: { source: string; text: string }[] = [
  { source: 'Onboarding', text: 'Goal: lose fat, then build shoulders and calves' },
  { source: 'Onboarding', text: 'Trains Mon, Tue, Thu, Fri, Sun · full gym · 60–70 min' },
  { source: 'Onboarding', text: '2 meals a day · eats everything · max 30 min cooking' },
  { source: 'Onboarding', text: 'Weekly food budget €100 · Carrefour drive' },
  { source: 'Workout chat', text: 'Lower-back pain on back hyperextension: avoid loaded spinal extension' },
  { source: 'Meal chat', text: 'Dislikes coriander' },
];

export function PlanStub() {
  const [weight, setWeight] = useState(String(sampleProfile.weightKg));
  const [meals, setMeals] = useState<number>(sampleProfile.meals);
  const [budget, setBudget] = useState(sampleProfile.budgetEur);
  const w = parseFloat(weight);
  const weightError = weight !== '' && !(w >= 30 && w <= 300) ? 'Enter a weight between 30 and 300 kg.' : '';

  return (
    <div>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="s-weight" className={label}>Weight (kg)</label>
          <input id="s-weight" type="number" step="0.1" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} aria-invalid={!!weightError} className={field} />
          <div role="alert" className="mt-1 min-h-4 text-xs text-red-400">{weightError}</div>
        </div>
        <fieldset>
          <legend className={label}>Meals per day</legend>
          <div className="grid grid-cols-3 gap-2">
            {[1, 2, 3].map((n) => (
              <Button key={n} primary={meals === n} aria-pressed={meals === n} onClick={() => setMeals(n)}>{n} meal{n > 1 ? 's' : ''}</Button>
            ))}
          </div>
        </fieldset>
      </div>
      <div className="mt-4">
        <label htmlFor="s-budget" className={label}>Weekly food budget: €{budget}</label>
        <input id="s-budget" type="range" min={25} max={150} step={5} value={budget} onChange={(e) => setBudget(+e.target.value)} className="w-full" />
      </div>
      <p className={note}>Preview: this section belongs to the plan pillar and is not saved yet.</p>
    </div>
  );
}

export function MemoryStub() {
  const [items, setItems] = useState(sampleMemory);
  return (
    <div>
      <p className="text-sm text-ink/60">From onboarding and your chats. Remove anything that&apos;s no longer true.</p>
      {items.length === 0 && <p className="mt-3 text-sm text-ink/60">The coach has nothing saved about you yet.</p>}
      <ul className="mt-3 divide-y divide-line border border-line">
        {items.map((m, k) => (
          <li key={`${m.source}-${m.text}`} className="flex items-center gap-3 p-3">
            <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center border border-line text-sm">{m.source[0]}</span>
            <span className="min-w-0 flex-1 text-sm">{m.text}<br /><span className="text-xs text-ink/60">{m.source}</span></span>
            <Button aria-label={`Forget: ${m.text}`} onClick={() => setItems((s) => s.filter((_, i) => i !== k))}>Forget</Button>
          </li>
        ))}
      </ul>
      <p className={note}>Preview: sample data from the prototype. This section belongs to the plan pillar.</p>
    </div>
  );
}

export function DataStub() {
  const [showExport, setShowExport] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [msg, setMsg] = useState('');
  return (
    <div>
      <p className="text-sm text-ink/60">Health data is only used to build your plan. Download it or delete everything at any time.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => setShowExport((v) => !v)}>Download my data</Button>
        <Button className="border-red-400 text-red-400" onClick={() => setConfirming(true)}>Delete my account</Button>
        <Link to="/onboarding" className="inline-flex min-h-12 items-center justify-center px-5 text-sm font-bold uppercase tracking-wide underline">Redo onboarding</Link>
      </div>

      {showExport && <pre className="mt-3 max-h-60 overflow-auto border border-line p-3 text-xs">{JSON.stringify({ profile: sampleProfile, memory: sampleMemory }, null, 2)}</pre>}

      {confirming && (
        <div className="mt-4 border border-red-400 p-4">
          <h3 className="display text-lg">Delete your account?</h3>
          <p className="mt-2 text-sm">All your logs, plans, chats and profile will be erased within 30 days, backups included. This can&apos;t be undone. We&apos;ll email you a confirmation.</p>
          <label htmlFor="del-c" className={`${label} mt-3`}>Type DELETE to confirm</label>
          <input id="del-c" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} className={field} />
          <div className="mt-3 flex justify-end gap-2">
            <Button onClick={() => { setConfirming(false); setTyped(''); }}>Cancel</Button>
            <Button className="border-red-400 text-red-400" disabled={typed !== 'DELETE'} onClick={() => setMsg('Preview only: nothing was deleted.')}>Delete</Button>
          </div>
        </div>
      )}
      <div role="status" className="mt-3 min-h-5 text-sm text-ink/60">{msg}</div>
      <p className={note}>Preview: this section belongs to the platform pillar and does nothing yet.</p>
    </div>
  );
}
