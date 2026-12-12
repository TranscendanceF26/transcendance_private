// Owned by plan (ui/ = the design system). The one button, in the Quest Mode skin: a dark brown tile, or amber with a
// pixel shadow when it is the main action. Inter 650, 13 px, sentence case (the pixel font is only for the hero and the tabs).
import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

export function Button({ primary, className, ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={cx(
        'inline-flex min-h-11 items-center justify-center gap-2 rounded-none border px-4 py-2 text-[13px] font-semibold leading-tight text-[#fff0dc] disabled:cursor-not-allowed disabled:opacity-45',
        primary
          ? 'border-[#ffc185] bg-[#ffc185] !text-[#2b1721] shadow-[4px_4px_0_#0f0a11] hover:bg-[#ffdbaf] disabled:shadow-none'
          : 'border-[#a77558] bg-[#3d272c] hover:border-[#ffd39a] hover:bg-[#50312c]',
        className,
      )}
    />
  );
}
