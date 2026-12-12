// Owned by plan (ui/ = the design system). An on/off switch with its label: a button with role=switch, so a screen reader
// says "on" or "off" and the keyboard uses Space or Enter.
import type { ReactNode } from 'react';
import { cx } from './cx';

export function Toggle({ checked, onChange, disabled, children }: { checked: boolean; onChange: (on: boolean) => void; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={checked} disabled={disabled} onClick={() => onChange(!checked)} className="inline-flex min-h-11 items-center gap-3 text-sm disabled:opacity-40">
      <span aria-hidden className={cx('relative h-6 w-11 flex-none border', checked ? 'border-[#ffc185] bg-[#633624]' : 'border-[#a77558] bg-[#1b1320]')}>
        <i className={cx('absolute top-0.5 size-4.5 transition-[left] motion-reduce:transition-none', checked ? 'left-5.5 bg-[#ffc185]' : 'left-0.5 bg-[#a77558]')} />
      </span>
      <span>{children}</span>
    </button>
  );
}
