// Owned by crew. A dialog on the native <dialog>: focus stays inside, Escape closes it, the page behind is inert.
import { useEffect, useRef, type ReactNode } from 'react';
import { Button } from '../../../ui/Button';

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} className="m-auto max-h-[90vh] w-[min(92vw,30rem)] overflow-auto border border-line bg-surface p-5 text-ink backdrop:bg-black/60">
      <div className="flex items-center justify-between gap-3">
        <h2 className="display text-xl">{title}</h2>
        <Button onClick={onClose}>Close</Button>
      </div>
      {open && <div className="mt-4">{children}</div>}
    </dialog>
  );
}
