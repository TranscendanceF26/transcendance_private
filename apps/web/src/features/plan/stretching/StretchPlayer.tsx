// Owned by plan. Plays one class, whole and unmodified (CC BY-ND), with its credit underneath. The safety line shows the
// first time; "I did it" marks the session done on this device.
import { useState } from 'react';
import { useModal } from '../../../ui/useModal';
import type { Stretch } from './catalog';
import { areaName, credit, LICENSE_URL, markSafetySeen, safetySeen, sourceUrl } from './format';

export function StretchPlayer({ s, done, onDone, onClose }: { s: Stretch | null; done: boolean; onDone: () => void; onClose: () => void }) {
  const m = useModal(!!s, onClose);
  const [warn, setWarn] = useState(() => !safetySeen());
  return (
    <dialog ref={m.ref} {...m.props} className="q-preview s-player" aria-labelledby="stretch-h">
      {s && (
        <div>
          <button type="button" className="q-btn q-close" onClick={m.close}>Close</button>
          {/* The video itself, never cut: the browser's own controls, no overlay. */}
          <video key={s.id} src={s.video} controls preload="metadata" playsInline aria-label={s.title} />
          <div className="q-body">
            <span className="q-kicker">{areaName(s.area).toUpperCase()} · {s.minutes} MIN · {s.level.toUpperCase()}</span>
            <h2 id="stretch-h">{s.title}</h2>
            {warn && (
              <p className="s-safety" role="note">
                Stop if you feel sharp pain. See a professional for numbness, weakness or pain going down a leg.{' '}
                <button type="button" className="q-undo" onClick={() => { markSafetySeen(); setWarn(false); }}>Got it</button>
              </p>
            )}
            <div className="s-done">
              {done ? <span className="q-state good">✓ Done</span>
                : <button type="button" className="q-btn q-primary" onClick={onDone}>I did it</button>}
            </div>
            <p className="s-credit">
              {credit(s)} <a href={LICENSE_URL[s.license]} target="_blank" rel="noreferrer">Licence</a> ·{' '}
              <a href={sourceUrl(s)} target="_blank" rel="noreferrer">Source</a>
            </p>
          </div>
        </div>
      )}
    </dialog>
  );
}
