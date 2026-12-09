// Owned by plan (ui/ = the design system). What Dialog and Sheet share: a native <dialog> opened with showModal() (focus is
// trapped, Escape closes, focus returns to the button), kept in step with `open`, and closed by a click on the backdrop.
import { useEffect, useRef, type MouseEvent } from 'react';

export function useModal(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return {
    ref,
    close: () => ref.current?.close(),
    props: {
      onClose,
      // The dialog has no padding of its own, so a click whose target is the dialog itself landed on the backdrop.
      onClick: (e: MouseEvent<HTMLDialogElement>) => { if (e.target === e.currentTarget) e.currentTarget.close(); },
    },
  };
}
