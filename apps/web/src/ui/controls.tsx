// Owned by plan (ui/ = the design system). The choice controls of the prototypes: photo cards, icon tiles, thumbs
// up/down, steppers, segmented buttons, day picker, notes. Square corners, black ground, white for "selected".
import type { ButtonHTMLAttributes, ReactNode } from 'react';

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ');

export function Button({ primary, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex min-h-12 items-center justify-center gap-2 border px-5 py-2.5 text-sm font-bold uppercase tracking-wide disabled:opacity-40',
        primary ? 'border-ink bg-ink text-ground hover:bg-paper' : 'border-ink/35 hover:bg-ink/10',
        className,
      )}
    />
  );
}

const Check = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><path d="M5 12l5 5 9-10" /></svg>
);

export interface Option<V> { value: V; title: string; sub?: string; img?: string }

/** Big photo cards (goal, where you train, cooking style). */
export function PhotoCards<V extends string>({ options, isOn, onPick }: { options: Option<V>[]; isOn: (v: V) => boolean; onPick: (v: V) => void }) {
  return (
    <div className="mt-7 grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(220px,1fr))]">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={isOn(o.value)} onClick={() => onPick(o.value)}
          className={cx('relative flex flex-col border text-left transition-colors', isOn(o.value) ? 'border-2 border-ink bg-surface-2' : 'border-line bg-surface hover:border-ink/40')}>
          {o.img && <img src={o.img} alt="" className="aspect-[4/3] w-full object-cover" />}
          {isOn(o.value) && <span className="absolute right-2.5 top-2.5 grid size-7.5 place-items-center rounded-full bg-ink text-ground"><Check /></span>}
          <span className="p-2.5 sm:px-4 sm:pb-4 sm:pt-3.5">
            <b className="display block text-[13px] sm:text-base">{o.title}</b>
            {o.sub && <span className="mt-1.5 hidden text-sm text-muted sm:block">{o.sub}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

/** Icon tiles (job, diet, allergies) or text tiles (experience, muscles). An optional "none" tile clears the choice. */
export function Tiles<V extends string>({ options, isOn, onPick, none, text }: {
  options: Option<V>[]; isOn: (v: V) => boolean; onPick: (v: V) => void; none?: { label: string; on: boolean; onPick: () => void }; text?: boolean;
}) {
  const tile = (on: boolean) => cx('relative flex flex-col justify-end gap-2 border px-3.5 py-3 text-left font-semibold', text ? 'min-h-21 justify-center' : 'min-h-29', on ? 'border-2 border-ink bg-surface-2' : 'border-line bg-surface hover:border-ink/40');
  return (
    <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
      {none && <button type="button" aria-pressed={none.on} onClick={none.onPick} className={cx(tile(none.on), 'justify-center text-base')}>{none.label}{none.on && <Tick />}</button>}
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={isOn(o.value)} onClick={() => onPick(o.value)} className={tile(isOn(o.value))}>
          {o.img && <img src={o.img} alt="" className="mb-auto size-18 object-cover mix-blend-lighten" />}
          <span>{o.title}{o.sub && <small className="block text-[13px] font-normal text-muted">{o.sub}</small>}</span>
          {isOn(o.value) && <Tick />}
        </button>
      ))}
    </div>
  );
}
const Tick = () => <span aria-hidden className="absolute right-3 top-2.5 font-extrabold">✓</span>;

const Thumb = ({ down }: { down?: boolean }) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden style={down ? { transform: 'rotate(180deg)' } : undefined}>
    <path d="M7 10v11H4V10zM7 10l4-8a3 3 0 0 1 3 3v4h5.5a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 18.2 21H7" />
  </svg>
);

/** Thumbs up / down for one item. Pressing the same thumb again clears it. */
export function UpDown({ label, value, onChange }: { label: string; value: 1 | -1 | undefined; onChange: (v: 1 | -1 | undefined) => void }) {
  const b = (v: 1 | -1) => cx('grid size-11 place-items-center rounded-full border', value === v ? (v === 1 ? 'border-ink bg-ink text-ground' : 'border-warn bg-warn text-ground') : 'border-ink/30 hover:border-ink');
  return (
    <span role="group" aria-label={label} className="flex gap-2">
      <button type="button" className={b(1)} aria-pressed={value === 1} aria-label={`I like ${label}`} onClick={() => onChange(value === 1 ? undefined : 1)}><Thumb /></button>
      <button type="button" className={b(-1)} aria-pressed={value === -1} aria-label={`I don't like ${label}`} onClick={() => onChange(value === -1 ? undefined : -1)}><Thumb down /></button>
    </span>
  );
}

/** Thumbs grid with an icon per item (proteins, flavours). */
export function ThumbGrid<K extends string>({ items, values, onChange }: { items: Option<K>[]; values: Partial<Record<K, 1 | -1>>; onChange: (k: K, v: 1 | -1 | undefined) => void }) {
  return (
    <div className="mt-7 grid grid-cols-2 gap-x-3.5 gap-y-4.5 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]">
      {items.map((i) => (
        <div key={i.value}>
          {i.img && <img src={i.img} alt="" className="size-18 object-cover mix-blend-lighten" />}
          <b className="mb-2.5 mt-1.5 block font-semibold">{i.title}</b>
          <UpDown label={i.title} value={values[i.value]} onChange={(v) => onChange(i.value, v)} />
        </div>
      ))}
    </div>
  );
}

/** − value + (age, height, weight, sleep, household). */
export function Counter({ label, sub, value, min, max, step, unit = '', onChange }: {
  label: string; sub?: string; value: number; min: number; max: number; step: number; unit?: string; onChange: (v: number) => void;
}) {
  const set = (d: number) => onChange(Math.round(Math.min(max, Math.max(min, value + d)) * 10) / 10);
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-3.5">
      <span><b className="text-[17px] font-semibold">{label}</b>{sub && <small className="block text-[13px] text-muted">{sub}</small>}</span>
      <span role="group" aria-label={label} className="grid grid-cols-[48px_72px_48px] border border-ink/35">
        <button type="button" aria-label={`Less ${label.toLowerCase()}`} disabled={value <= min} onClick={() => set(-step)} className="h-12 text-[22px] hover:bg-ink/10 disabled:opacity-30">−</button>
        <output aria-live="polite" className="display grid place-items-center border-x border-ink/35 text-[17px]">{value}{unit}</output>
        <button type="button" aria-label={`More ${label.toLowerCase()}`} disabled={value >= max} onClick={() => set(step)} className="h-12 text-[22px] hover:bg-ink/10 disabled:opacity-30">+</button>
      </span>
    </div>
  );
}

/** A row of mutually exclusive buttons (sex, session length, meals a day). */
export function Segmented<V extends string | number>({ label, options, value, onChange }: { label: string; options: { value: V; title: string }[]; value: V | null; onChange: (v: V) => void }) {
  return (
    <div role="group" aria-label={label} className="grid max-w-140 auto-cols-fr grid-flow-col border border-ink/35">
      {options.map((o, k) => (
        <button key={String(o.value)} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cx('min-h-13 font-semibold', k > 0 && 'border-l border-ink/20', value === o.value && 'bg-ink text-ground')}>{o.title}</button>
      ))}
    </div>
  );
}

/** Small pill choices (health answers). */
export function Pills<V extends string>({ label, options, value, onChange }: { label: string; options: { value: V; title: string }[]; value: V | null; onChange: (v: V) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={value === o.value} onClick={() => onChange(o.value)}
          className={cx('min-h-11 border px-4 font-semibold', value === o.value ? 'border-ink bg-ink text-ground' : 'border-ink/35')}>{o.title}</button>
      ))}
    </div>
  );
}

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function DayPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  const flip = (d: number) => onChange(value.includes(d) ? value.filter((x) => x !== d) : [...value, d].sort((a, b) => a - b));
  return (
    <div role="group" aria-label="Training days" className="grid max-w-140 grid-cols-7 gap-1.5">
      {WEEKDAYS.map((d, k) => (
        <button key={d} type="button" aria-pressed={value.includes(k)} onClick={() => flip(k)}
          className={cx('display min-h-16 border text-sm', value.includes(k) ? 'border-ink bg-ink text-ground' : 'border-line bg-surface')}>{d}</button>
      ))}
    </div>
  );
}

/** "Good to know" box with a white edge. */
export function Note({ title, children, img }: { title: string; children: ReactNode; img?: string }) {
  return (
    <div className="mt-7 grid max-w-160 grid-cols-[auto_minmax(0,1fr)] items-center gap-3.5 border-l-[3px] border-ink bg-surface px-4 py-3.5 text-sm">
      {img ? <img src={img} alt="" className="size-12 object-cover mix-blend-lighten" /> : <span />}
      <span><b className="block font-semibold uppercase">{title}</b>{children}</span>
    </div>
  );
}

/** A labelled block inside a question. */
export function Block({ label, children }: { label: string; children: ReactNode }) {
  return <div className="mt-7"><span className="label mb-2.5 block">{label}</span>{children}</div>;
}
