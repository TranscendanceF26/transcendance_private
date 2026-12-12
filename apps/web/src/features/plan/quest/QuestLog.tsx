// Owned by plan. The weight and steps forms of Today's quests: one place to log each (docs/prototype, Quest Mode My data).
import { useState, type FormEvent } from 'react';
import { errorText } from '../api';
import { useLogSteps, useLogWeight } from '../data/api';
import { parseKg, parseSteps } from '../data/format';

const FORMS = {
  weight: { label: 'Morning weight in kg', placeholder: 'kg', mode: 'decimal', parse: parseKg, error: 'Enter a weight between 30 and 300 kg.' },
  steps: { label: "Today's steps", placeholder: 'steps', mode: 'numeric', parse: parseSteps, error: 'Enter a whole number between 0 and 100,000.' },
} as const;

export function QuestLog({ kind, today, logged, onLogged }: { kind: 'weight' | 'steps'; today: string; logged: boolean; onLogged?: () => void }) {
  const f = FORMS[kind];
  const [text, setText] = useState(''), [err, setErr] = useState('');
  const steps = useLogSteps(), weight = useLogWeight();
  const pending = steps.isPending || weight.isPending;
  const id = `log-${kind}`;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const v = f.parse(text);
    if (v === null) return setErr(f.error);
    setErr('');
    const done = { onSuccess: () => { setText(''); onLogged?.(); }, onError: (x: unknown) => setErr(errorText(x)) };
    if (kind === 'steps') steps.mutate({ date: today, steps: v }, done);
    else weight.mutate({ date: today, kg: v }, done);
  };
  return (
    <form onSubmit={submit} noValidate data-log={kind}>
      <input id={id} value={text} onChange={(e) => setText(e.target.value)} inputMode={f.mode} placeholder={f.placeholder} aria-label={f.label}
        aria-invalid={!!err} aria-describedby={err ? `${id}-err` : undefined} />
      <button type="submit" className="q-btn" disabled={pending}>{logged ? 'Update' : 'Log'}</button>
      {err && <small id={`${id}-err`} role="alert" className="q-error">{err}</small>}
    </form>
  );
}
