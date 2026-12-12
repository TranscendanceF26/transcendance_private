// Owned by plan. The floating COACH button of My data (decision 3: the coach lives here only). It opens the coach about
// today's workout, or about today's first meal on a rest day; ABOUT switches between them. No subject (no plan): no button.
import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CoachDrawer } from '../coach/CoachDrawer';
import type { Subject } from '../coach/format';

export function CoachFab({ subjects, context }: { subjects: Subject[]; context: string | null }) {
  const [open, setOpen] = useState(false), btn = useRef<HTMLButtonElement>(null);
  // The button hides while the panel is open (quest.css), so the dialog can't give focus back by itself.
  const close = () => { setOpen(false); requestAnimationFrame(() => btn.current?.focus()); };
  if (!subjects.length || typeof document === 'undefined') return null;
  // In <body>: inside the world scene a transformed ancestor would pin the fixed button to the scene, not the screen.
  return createPortal(
    <>
      <button ref={btn} type="button" id="quest-coach" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <img src="/quest/coach/coach.svg" alt="" width={31} height={31} className="coach-icon" />COACH
      </button>
      {open && <CoachDrawer subjects={subjects} context={context} onClose={close} />}
    </>,
    document.body,
  );
}
