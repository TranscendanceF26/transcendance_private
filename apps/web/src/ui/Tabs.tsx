// Owned by plan (ui/ = the design system). A row of tabs. Arrow keys, Home and End move between them (one tab stop, the
// selected one); each tab points at its panel. Give the Tabs and its TabPanels the same `id`.
import type { KeyboardEvent, ReactNode } from 'react';
import { cx } from './cx';

export interface TabItem<V extends string> { value: V; label: string }

export function Tabs<V extends string>({ id, label, tabs, value, onChange }: { id: string; label: string; tabs: TabItem<V>[]; value: V; onChange: (v: V) => void }) {
  const key = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const to = e.key === 'ArrowRight' ? (i + 1) % tabs.length : e.key === 'ArrowLeft' ? (i - 1 + tabs.length) % tabs.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : null;
    if (to === null) return;
    e.preventDefault();
    onChange(tabs[to]!.value);
    document.getElementById(`${id}-tab-${tabs[to]!.value}`)?.focus();
  };
  return (
    <div role="tablist" aria-label={label} className="flex overflow-x-auto border-b border-[#88402e]">
      {tabs.map((t, i) => (
        <button key={t.value} id={`${id}-tab-${t.value}`} type="button" role="tab" aria-selected={t.value === value} aria-controls={`${id}-panel-${t.value}`}
          tabIndex={t.value === value ? 0 : -1} onClick={() => onChange(t.value)} onKeyDown={(e) => key(e, i)}
          className={cx('pixel min-h-12 flex-none whitespace-nowrap border-b-2 px-4 text-[9px] uppercase tracking-wide', t.value === value ? 'border-[#ffc185] text-[#fff1dc]' : 'border-transparent text-[#e0c3ae] hover:text-[#fff1dc]')}>
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function TabPanel({ id, value, active, children }: { id: string; value: string; active: string; children: ReactNode }) {
  return <div role="tabpanel" id={`${id}-panel-${value}`} aria-labelledby={`${id}-tab-${value}`} hidden={value !== active} tabIndex={0}>{value === active && children}</div>;
}
