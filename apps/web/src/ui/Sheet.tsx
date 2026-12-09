// Owned by plan (ui/ = the design system). A panel that slides in from the edge: a bottom sheet on a phone, a side panel on a
// desktop. A fixed header, a body that scrolls, an optional footer that stays put (a form, for example).
import { useId, type ReactNode } from 'react';
import { Button } from './Button';
import { useModal } from './useModal';

export function Sheet({ open, onClose, title, subtitle, footer, children }: { open: boolean; onClose: () => void; title: string; subtitle?: string; footer?: ReactNode; children: ReactNode }) {
  const m = useModal(open, onClose), id = useId();
  return (
    <dialog ref={m.ref} {...m.props} aria-labelledby={id}
      className="m-0 mt-auto h-[min(85dvh,720px)] w-full max-w-none border-t border-line bg-surface p-0 text-ink backdrop:bg-black/70 md:mb-0 md:ml-auto md:mr-0 md:mt-0 md:h-dvh md:max-h-none md:w-[440px] md:border-l md:border-t-0">
      {open && (
        <div className="flex h-full flex-col">
          <header className="flex items-start justify-between gap-3 border-b border-line p-4">
            <div><h2 id={id} className="display text-xl">{title}</h2>{subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}</div>
            <Button onClick={m.close}>Close</Button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
          {footer && <footer className="border-t border-line p-4">{footer}</footer>}
        </div>
      )}
    </dialog>
  );
}
