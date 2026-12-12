// Owned by plan (ui/ = the design system). A centred modal: a title (and a small kicker above it), a Close button, a body.
// Controlled: `open` + `onClose`. Children are only rendered while open.
import { useId, type ReactNode } from 'react';
import { Button } from './Button';
import { cx } from './cx';
import { useModal } from './useModal';

export function Dialog({ open, onClose, title, kicker, wide, children }: { open: boolean; onClose: () => void; title: string; kicker?: string; wide?: boolean; children: ReactNode }) {
  const m = useModal(open, onClose), id = useId();
  return (
    <dialog ref={m.ref} {...m.props} aria-labelledby={id}
      className={cx('m-auto border-2 border-[#dab278] bg-[#2b1b23] p-0 text-[#fff0d7] shadow-[6px_6px_0_#110913b0] backdrop:bg-[#120b15bd]', wide ? 'w-[min(720px,calc(100vw-24px))]' : 'w-[min(640px,calc(100vw-24px))]')}>
      {open && (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>{kicker && <span className="label">{kicker}</span>}<h2 id={id} className={cx('pixel text-[clamp(15px,2vw,22px)] leading-normal', kicker && 'mt-1.5')}>{title}</h2></div>
            <Button onClick={m.close}>Close</Button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}
