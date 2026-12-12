// Owned by plan (ui/ = the design system). The onboarding's choice controls: photo cards, icon tiles, thumbs up/down,
// steppers, segmented buttons, day picker, notes. They wear the Quest Mode skin through the onboarding classes in
// features/plan/quest/quest.css (#ob-main .pc, .tile, .ud, .ctr, .seg, .radios, .days, .note): "selected" is aria-pressed.
import type { ReactNode } from 'react';
import { cx } from './cx';

export { Button } from './Button';

const Check = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><path d="M5 12l5 5 9-10" /></svg>
);

export interface Option<V> { value: V; title: string; sub?: string; img?: string }

/** Big photo cards (goal, where you train, cooking style). */
export function PhotoCards<V extends string>({ options, isOn, onPick }: { options: Option<V>[]; isOn: (v: V) => boolean; onPick: (v: V) => void }) {
  return (
    <div className="cards">
      {options.map((o) => (
        <button key={o.value} type="button" className="pc" aria-pressed={isOn(o.value)} onClick={() => onPick(o.value)}>
          {o.img && <img src={o.img} alt="" />}
          <span className="ck" aria-hidden><Check /></span>
          <span className="t"><b>{o.title}</b>{o.sub && <span>{o.sub}</span>}</span>
        </button>
      ))}
    </div>
  );
}

/** Icon tiles (job, diet, allergies) or text tiles (experience, muscles). An optional "none" tile clears the choice. */
export function Tiles<V extends string>({ options, isOn, onPick, none, text }: {
  options: Option<V>[]; isOn: (v: V) => boolean; onPick: (v: V) => void; none?: { label: string; on: boolean; onPick: () => void }; text?: boolean;
}) {
  return (
    <div className={cx('tiles', text && 'text')}>
      {none && <button type="button" className="tile skip" aria-pressed={none.on} onClick={none.onPick}>{none.label}</button>}
      {options.map((o) => (
        <button key={o.value} type="button" className="tile" aria-pressed={isOn(o.value)} onClick={() => onPick(o.value)}>
          {o.img && <img src={o.img} alt="" />}
          <span>{o.title}{o.sub && <small>{o.sub}</small>}</span>
        </button>
      ))}
    </div>
  );
}

const Thumb = ({ down }: { down?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden style={down ? { transform: 'rotate(180deg)' } : undefined}>
    <path d="M7 10v11H4V10zM7 10l4-8a3 3 0 0 1 3 3v4h5.5a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 18.2 21H7" />
  </svg>
);

/** Thumbs up / down for one item. Pressing the same thumb again clears it. */
export function UpDown({ label, value, onChange }: { label: string; value: 1 | -1 | undefined; onChange: (v: 1 | -1 | undefined) => void }) {
  return (
    <span role="group" aria-label={label} className="ud">
      <button type="button" aria-pressed={value === 1} aria-label={`I like ${label}`} onClick={() => onChange(value === 1 ? undefined : 1)}><Thumb /></button>
      <button type="button" className="no" aria-pressed={value === -1} aria-label={`I don't like ${label}`} onClick={() => onChange(value === -1 ? undefined : -1)}><Thumb down /></button>
    </span>
  );
}

/** Thumbs grid with an icon per item (proteins, flavours). */
export function ThumbGrid<K extends string>({ items, values, onChange }: { items: Option<K>[]; values: Partial<Record<K, 1 | -1>>; onChange: (k: K, v: 1 | -1 | undefined) => void }) {
  return (
    <div className="thumbs">
      {items.map((i) => (
        <div key={i.value} className="th">
          {i.img && <img src={i.img} alt="" />}
          <b>{i.title}</b>
          <UpDown label={i.title} value={values[i.value]} onChange={(v) => onChange(i.value, v)} />
        </div>
      ))}
    </div>
  );
}

/** − value + (age, height, weight, sleep, household). Put them in a <Steps>. */
export function Counter({ label, sub, value, min, max, step, unit = '', onChange }: {
  label: string; sub?: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void;
}) {
  const set = (d: number) => onChange(Math.round(Math.min(max, Math.max(min, value + d)) * 10) / 10);
  return (
    <div className="stp">
      <span><b>{label}</b>{sub && <small>{sub}</small>}</span>
      <span role="group" aria-label={label} className="ctr">
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(-step)}>−</button>
        <output aria-live="polite">{value}{unit}</output>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(step)}>+</button>
      </span>
    </div>
  );
}

/** A column of counters. */
export const Steps = ({ children }: { children: ReactNode }) => <div className="steps">{children}</div>;

/** A row of mutually exclusive buttons (sex, session length, meals a day). */
export function Segmented<V extends string | number>({ label, options, value, onChange }: { label: string; options: { value: V; title: string }[]; value: V | null; onChange: (v: V) => void }) {
  return (
    <div role="group" aria-label={label} className="seg">
      {options.map((o) => (
        <button key={String(o.value)} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.title}</button>
      ))}
    </div>
  );
}

/** Small choices (health answers). */
export function Pills<V extends string>({ label, options, value, onChange }: { label: string; options: { value: V; title: string }[]; value: V | null; onChange: (v: V) => void }) {
  return (
    <div role="group" aria-label={label} className="radios">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>{o.title}</button>
      ))}
    </div>
  );
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function DayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const flip = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort((a, b) => a - b));
  return (
    <div role="group" aria-label="Training days" className="days">
      {WEEKDAYS.map((d, k) => (
        <button key={d} type="button" aria-pressed={value.includes(k)} onClick={() => flip(k)}>{d}</button>
      ))}
    </div>
  );
}

/** "Good to know" box with an amber edge. */
export function Note({ title, children, img }: { title: string; children: ReactNode; img?: string }) {
  return (
    <div className="note">
      {img ? <img src={img} alt="" /> : <span />}
      <span><b>{title}</b>{children}</span>
    </div>
  );
}

/** A labelled block inside a question. */
export function Block({ label, children }: { label: string; children: ReactNode }) {
  return <div className="blk"><span className="lab">{label}</span>{children}</div>;
}
