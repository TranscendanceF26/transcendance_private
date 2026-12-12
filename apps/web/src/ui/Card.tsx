// Owned by plan (ui/ = the design system). A board in the Quest Mode skin: dark plum, a 2 px warm border and a pixel shadow.
// `edge` adds the amber (or warning) edge of the "good to know" boxes. Wrap it in a Link or a button yourself when the whole card is clickable.
import type { ElementType, HTMLAttributes } from 'react';
import { cx } from './cx';

export function Card({ as, edge, raised, className, ...p }: HTMLAttributes<HTMLElement> & { as?: ElementType; edge?: 'ink' | 'warn'; raised?: boolean }) {
  const Tag = as ?? 'div';
  return <Tag {...p} className={cx('border-2 border-[#985e48] p-4 text-[#fff1da] shadow-[6px_6px_0_#110913b0] sm:p-5', raised ? 'bg-[#34242b]' : 'bg-[#22141ce8]', edge && `border-l-[3px] ${edge === 'warn' ? 'border-l-[#ff8f7a]' : 'border-l-[#f3a967]'}`, className)} />;
}
