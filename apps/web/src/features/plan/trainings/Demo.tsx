// Owned by plan. "How to" for one exercise: our clip (pause, slow motion, restart), or, for the few exercises with no clip,
// an animated figure that shows the movement with the working muscle in red. Then what to feel, what to avoid and the cues.
// A native <dialog>: Escape closes it, focus comes back to the picture that opened it.
import { useEffect, useRef, useState } from 'react';
import { AVOID, TEMPO, cueOf, cuesOf, figure, guide, patternOf, tempoAt, type Pattern } from './figure';

export interface DemoOf { name: string; muscle: string | null; cue: string | null; videoUrl: string | null }

/** The clips that are still AI-generated (see public/video/CREDITS.md); every other clip is real footage. */
const AI_CLIPS = ['pike-push-ups', 'hollow-hold', 'wall-sit', 'bird-dog'];
export const clipKind = (url: string) => (AI_CLIPS.some((s) => url.endsWith(`/${s}.mp4`)) ? 'AI CLIP' : 'REAL CLIP');

export const mss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** The cues to list: the exercise's own cue first, then the three cues of its movement. */
export function demoCues(ex: DemoOf): { cues: string[]; offset: number } {
  const base = cuesOf(patternOf(ex.name));
  return ex.cue ? { cues: [ex.cue, ...base], offset: 1 } : { cues: base, offset: 0 };
}

export function Demo({ ex, onClose }: { ex: DemoOf | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [lit, setLit] = useState(-1);
  useEffect(() => {
    const d = ref.current;
    if (ex && d && !d.open) { setLit(-1); d.showModal(); }
    if (!ex && d?.open) d.close();
  }, [ex]);
  const pat = ex ? patternOf(ex.name) : 'squat';
  const T = TEMPO[pat], { cues, offset } = ex ? demoCues(ex) : { cues: [], offset: 0 };
  const feel = ex?.muscle?.split(/[·,]/)[0]?.trim() || 'The working muscles';
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="demo-title" className="q-dialog q-board q-demo">
      {ex && (
        <>
          <div className="sz-wkhead">
            <div><span className="q-kicker">HOW TO</span><h2 id="demo-title">{ex.name}</h2></div>
            <button type="button" className="q-btn" onClick={onClose}>Close</button>
          </div>
          {ex.videoUrl
            ? <Clip key={ex.videoUrl} url={ex.videoUrl} name={ex.name} muscle={ex.muscle} />
            : <Figure name={ex.name} pat={pat} muscle={ex.muscle} onCue={(c) => setLit(c + offset)} />}
          <div className="q-plan !block"><span className="q-kicker">FEEL IT IN</span>
            <p>{feel}. If you feel it somewhere else (lower back, neck, joints), lower the load and check the cues.</p></div>
          <div className="q-plan !block"><span className="q-kicker">AVOID</span><p>{AVOID[pat]}</p></div>
          <ol className="q-cues">
            {cues.map((c, i) => <li key={i} className={i === lit ? 'on' : undefined}><span>{c}</span></li>)}
          </ol>
          <p className="q-sub mt-3">
            Tempo: {T[0]} · {T[2]}{!ex.videoUrl && ' · No clip for this exercise: the figure shows the movement, red = the muscle that works.'}
          </p>
        </>
      )}
    </dialog>
  );
}

/** Our clip, muted and looping, with pause, slow motion, restart, and loading and failed states. */
function Clip({ url, name, muscle }: { url: string; name: string; muscle: string | null }) {
  const v = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [paused, setPaused] = useState(false), [slow, setSlow] = useState(false);
  const [time, setTime] = useState(0), [dur, setDur] = useState(0);
  useEffect(() => { if (v.current) v.current.playbackRate = slow ? 0.5 : 1; }, [slow, state]);
  const kind = clipKind(url), secs = dur ? ` · ${Math.round(dur)} S` : '';
  const toggle = () => {
    const el = v.current; if (!el) return;
    if (el.paused) void el.play().catch(() => {}); else el.pause();
  };
  const restart = () => { const el = v.current; if (el) { el.currentTime = 0; void el.play().catch(() => {}); } };
  return (
    <div className={`q-video${state === 'ready' ? '' : ' msg'}`}>
      {state !== 'failed' && (
        <video ref={v} key={attempt} src={url} autoPlay={!reduced()} muted loop playsInline aria-label={`Demonstration of ${name}`}
          onLoadedData={(e) => { setState('ready'); setDur(e.currentTarget.duration || 0); setPaused(e.currentTarget.paused); }}
          onPlay={() => setPaused(false)} onPause={() => setPaused(true)}
          onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)} onError={() => setState('failed')} />
      )}
      {muscle && <span className="q-vchip tl mdot">{muscle}</span>}
      {state === 'loading' && (
        <><div className="wait">LOADING CLIP…</div><span className="q-vchip tr">{kind}{secs}</span><span className="load"><i /></span></>
      )}
      {state === 'failed' && (
        <div className="wait" role="alert"><div>THE CLIP DID NOT LOAD
          <p>Check your connection. The cues below still tell you how to do it.</p>
          <button type="button" className="q-btn" onClick={() => { setAttempt((n) => n + 1); setState('loading'); }}>Try again</button>
        </div></div>
      )}
      {state === 'ready' && (
        <>
          <span className="q-vchip tr">{kind}{secs}<span className="q-lp"> · LOOPS</span></span>
          <div className="q-vbar">
            <span className="prog"><i style={{ width: `${dur ? (time / dur) * 100 : 0}%` }} /></span>
            <button type="button" className="q-btn !text-[12px]" aria-label={paused ? 'Play' : 'Pause'} onClick={toggle}>{paused ? '▶' : '❚❚'}</button>
            <button type="button" className="q-btn" aria-pressed={slow} onClick={() => setSlow(!slow)}>{slow ? 'NORMAL' : 'SLOW'}</button>
            <button type="button" className="q-btn !text-[14px]" aria-label="Restart" onClick={restart}>↺</button>
            <span className="meta">{mss(time)} / {mss(dur)}</span>
          </div>
        </>
      )}
    </div>
  );
}

/** The animated figure, drawn each frame straight into the SVG (no React render per frame). */
function Figure({ name, pat, muscle, onCue }: { name: string; pat: Pattern; muscle: string | null; onCue: (c: number) => void }) {
  const svg = useRef<SVGSVGElement>(null), lab = useRef<HTMLSpanElement>(null), tc = useRef<HTMLSpanElement>(null), bar = useRef<HTMLElement>(null);
  const [paused, setPaused] = useState(false), [slow, setSlow] = useState(false);
  const ctl = useRef({ paused, slow }), cue = useRef(onCue);
  useEffect(() => { ctl.current = { paused, slow }; cue.current = onCue; });
  useEffect(() => {
    const still = reduced();
    let el = 0, last = performance.now(), raf = 0, lit = -1;
    const draw = (now: number) => {
      const { paused: p, slow: s } = ctl.current;
      if (!p) el += ((now - last) / 1000) * (s ? 0.5 : 1);
      last = now;
      const q = still ? { t: 0.5, lab: TEMPO[pat][0], rep: 1, f: 0.4 } : tempoAt(pat, el);
      if (svg.current) svg.current.innerHTML = figure(pat, q.t, '#fff1dc', true) + guide(pat, q.t, q.lab);
      if (lab.current) lab.current.textContent = q.lab === 'Pause' ? 'HOLD' : q.lab.toUpperCase();
      if (tc.current) tc.current.textContent = `REP ${q.rep} · LOOPS`;
      if (bar.current) bar.current.style.width = `${(q.f * 100).toFixed(1)}%`;
      const c = cueOf(pat, q.lab);
      if (c !== lit) { lit = c; cue.current(c); }
      if (!still) raf = requestAnimationFrame(draw);
    };
    draw(last);
    return () => cancelAnimationFrame(raf);
  }, [pat]);
  return (
    <div className="q-video">
      <svg ref={svg} viewBox="0 0 320 180" role="img" aria-label={`Demonstration of ${name}`} />
      {muscle && <span className="q-vchip tl mdot">{muscle}</span>}
      <span className="q-vchip tr">ANIMATED FIGURE</span>
      <span ref={lab} className="q-vchip" style={{ left: 10, top: 44 }} aria-hidden>{TEMPO[pat][0].toUpperCase()}</span>
      <div className="q-vbar">
        <span className="prog"><i ref={bar} /></span>
        <button type="button" className="q-btn !text-[12px]" aria-label={paused ? 'Play' : 'Pause'} onClick={() => setPaused(!paused)}>{paused ? '▶' : '❚❚'}</button>
        <button type="button" className="q-btn" aria-pressed={slow} onClick={() => setSlow(!slow)}>{slow ? 'NORMAL' : 'SLOW'}</button>
        <span ref={tc} className="meta">REP 1 · LOOPS</span>
      </div>
    </div>
  );
}

/** The exercise's picture: its clip, looping and muted, or a still of the figure. Opens the demo. */
export function Thumb({ ex, onOpen }: { ex: DemoOf; onOpen: () => void }) {
  return (
    <button type="button" className="q-thumb shrink-0" onClick={onOpen} aria-label={`Watch how to do ${ex.name}`}>
      {ex.videoUrl
        ? <video src={ex.videoUrl} muted autoPlay={!reduced()} loop playsInline aria-hidden />
        : <svg viewBox="0 0 320 180" aria-hidden preserveAspectRatio="xMidYMid meet"
            dangerouslySetInnerHTML={{ __html: figure(patternOf(ex.name), 0.5) }} />}
    </button>
  );
}
