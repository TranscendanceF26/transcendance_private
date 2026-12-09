// Owned by plan (ui/ = the design system). A block on the dark ground. `edge` adds the white (or warning) edge of the
// prototype's "good to know" boxes. Wrap it in a Link or a button yourself when the whole card is clickable.
import type { ElementType, HTMLAttributes } from 'react';
import { cx } from './cx';

export function Card({ as, edge, raised, className, ...p }: HTMLAttributes<HTMLElement> & { as?: ElementType; edge?: 'ink' | 'warn'; raised?: boolean }) {
  const Tag = as ?? 'div';
  return <Tag {...p} className={cx('p-4 sm:p-5', raised ? 'bg-surface-2' : 'bg-surface', edge && `border-l-[3px] ${edge === 'warn' ? 'border-warn' : 'border-ink'}`, className)} />;
}
