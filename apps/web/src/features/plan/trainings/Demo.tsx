// Owned by plan. "How to" for one exercise: the demo clip (AI-generated, checked by a teammate) with slow motion, or the
// cue alone when there is no clip yet. A native <dialog>: Escape closes it, focus comes back to the button.
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../../ui/controls';

export interface DemoOf { name: string; muscle: string | null; cue: string | null; videoUrl: string | null }

export function Demo({ ex, onClose }: { ex: DemoOf | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null), video = useRef<HTMLVideoElement>(null);
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const d = ref.current;
    if (ex && d && !d.open) { setSlow(false); d.showModal(); }
    if (!ex && d?.open) d.close();
  }, [ex]);
  useEffect(() => { if (video.current) video.current.playbackRate = slow ? 0.5 : 1; }, [slow, ex]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="demo-title"
      className="m-auto w-[min(640px,calc(100vw-24px))] border border-line bg-surface p-5 text-ink backdrop:bg-black/75">
      {ex && (
        <>
          <div className="flex items-start justify-between gap-3">
            <div><span className="label">How to</span><h2 id="demo-title" className="display mt-1.5 text-xl">{ex.name}</h2></div>
            <Button onClick={onClose}>Close</Button>
          </div>
          {ex.videoUrl ? (
            <>
              <div className="relative mt-4 aspect-video overflow-hidden bg-black">
                <video ref={video} key={ex.videoUrl} src={ex.videoUrl} autoPlay muted loop playsInline aria-label={`Demonstration of ${ex.name}`} className="size-full object-cover" />
                {ex.muscle && <span className="absolute left-3 top-3 bg-black/70 px-2 py-1 text-xs font-semibold uppercase">{ex.muscle}</span>}
                <span className="absolute bottom-3 right-3 bg-black/70 px-2 py-1 text-[11px] text-muted">AI clip · loop</span>
              </div>
              <div className="mt-3 flex justify-end">
                <Button aria-pressed={slow} onClick={() => setSlow(!slow)}>{slow ? 'Normal speed' : 'Slow motion'}</Button>
              </div>
            </>
          ) : (
            <p className="mt-4 bg-surface-2 p-4 text-sm text-muted">No clip for this exercise yet. Follow the cue below, and ask the coach if a movement feels wrong.</p>
          )}
          {ex.cue && <div className="mt-4 border-l-[3px] border-ink bg-surface-2 p-3.5 text-sm"><b className="block font-semibold uppercase">Cue</b>{ex.cue}</div>}
          <div className="mt-2.5 border-l-[3px] border-line bg-surface-2 p-3.5 text-sm">
            <b className="block font-semibold uppercase">Feel it in</b>
            {ex.muscle ?? 'The working muscles'}. If you feel it somewhere else (lower back, neck, joints), lower the load and check the cue.
          </div>
        </>
      )}
    </dialog>
  );
}

/** The exercise's picture: its clip, looping and muted, or its initial. Opens the demo. */
export function Thumb({ ex, onOpen }: { ex: DemoOf; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} aria-label={`Watch how to do ${ex.name}`}
      className="relative grid size-16 shrink-0 place-items-center overflow-hidden border border-line bg-surface-2 hover:border-ink">
      {ex.videoUrl
        ? <video src={ex.videoUrl} muted autoPlay loop playsInline aria-hidden className="size-full object-cover" />
        : <span aria-hidden className="display text-2xl text-muted">{ex.name[0]}</span>}
      <span aria-hidden className="absolute bottom-0 right-0 bg-black/70 px-1 text-[10px]">▶</span>
    </button>
  );
}
