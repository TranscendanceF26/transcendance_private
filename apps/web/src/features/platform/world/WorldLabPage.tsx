// Owned by platform. DEV FIXTURE (/world-lab, registered only in dev): the Pre-prep world as a live scene behind an
// ordinary page, to judge the direction before anything touches My data. The quest board below is a MOCK: it saves to
// nothing. It exists to prove the rules: the scene never gates the work, and it only celebrates a save that succeeded.
import { useEffect, useRef, useState } from 'react';
import { KitchenLab } from './room/KitchenLab';
import { WORLD_CONFIGS } from './worlds';
import type { StageStats } from './stage';
import { WorldStage, type WorldMode, type WorldStageHandle } from './WorldStage';
import './world.css';

const LIT_KEY = 'wl-preprep-lit';
const WORLDS = [['preprep', 'Pre-prep', 'PRE-PREP', 'Find your footing before the climb.', 'WORLD 01 / 04 · WEEK 1'], ['grind', 'The Grind', 'THE GRIND', 'Through the fire, one day at a time.', 'WORLD 02 / 04 · WEEK 5'], ['reverse', 'Reverse Diet', 'REVERSE DIET', 'The climb back toward the light.', 'WORLD 03 / 04 · WEEK 12'], ['stepzero', 'Step Zero', 'STEP ZERO', 'Hold your balance. Choose what comes next.', 'WORLD 04 / 04 · WEEK 20'], ['leanbulk', 'Lean Bulk', 'LEAN BULK', 'Build the engine. Fuel it well.', 'LEAN BULK · WEEK 3'], ['reset', 'Reset', 'RESET', 'A short block, on purpose. The desert is temporary.', 'RESET · WEEK 2'], ['disney', 'Disneyland', 'DISNEYLAND', 'Look how far you have come.', 'THE FINAL DESTINATION']] as const;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export function WorldLabPage() {
  if (new URLSearchParams(location.search).get('room') === 'kitchen') return <KitchenLab />;
  return <WorldLab />;
}

function WorldLab() {
  const [world, setWorld] = useState<(typeof WORLDS)[number]>(() => WORLDS.find((w) => w[0] === new URLSearchParams(location.search).get('world')) ?? WORLDS[0]);
  const [mode, setMode] = useState<WorldMode>(() => (reduced() ? 'still' : 'full'));
  const [paused, setPaused] = useState(false), [debug, setDebug] = useState(() => new URLSearchParams(location.search).has('debug'));
  const [target, setTarget] = useState(0), [note, setNote] = useState('');
  const [lit, setLit] = useState(() => localStorage.getItem(LIT_KEY) === '1'), [celebrate, setCelebrate] = useState(0);
  const [steps, setSteps] = useState<'idle' | 'saving' | 'done' | 'failed'>(() => (localStorage.getItem(LIT_KEY) === '1' ? 'done' : 'idle'));
  const climb = useRef<HTMLDivElement>(null), stage = useRef<WorldStageHandle>(null);

  useEffect(() => { document.title = 'World lab · Stepzero'; }, []);
  // Native scroll only: the page scrolls as usual, the athlete is told where to go and walks there at its own pace.
  useEffect(() => {
    const onScroll = () => { const el = climb.current; if (!el) return; setTarget(clamp01(scrollY / Math.max(1, el.offsetTop + el.offsetHeight - innerHeight * 0.5))); }; // 0 at the top of the page, 1 when the quest board is in view
    onScroll(); addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', onScroll);
    return () => { removeEventListener('scroll', onScroll); removeEventListener('resize', onScroll); };
  }, []);

  /** The mock save. Only a success changes the world; a failure says so and the scene stays as it was. */
  const save = (ok: boolean) => {
    setSteps('saving');
    setTimeout(() => {
      if (!ok) return setSteps('failed');
      localStorage.setItem(LIT_KEY, '1'); setSteps('done'); setLit(true); setCelebrate((n) => n + 1);
    }, 500);
  };
  const reset = () => { localStorage.removeItem(LIT_KEY); setLit(false); setSteps('idle'); };

  return (
    <div className="wl-page">
      <WorldStage key={world[0]} ref={stage} config={WORLD_CONFIGS[world[0]]!} mode={mode} paused={paused} debug={debug} target={target} lit={lit ? 1 : 0} celebrate={celebrate}
        onUnsupported={() => { setMode('still'); setNote('The live scene is not available on this device: showing the still.'); }} />
      <div className="wl-ui">
        <div className="wl-bar" role="toolbar" aria-label="World lab controls">
          <b>STEPZERO · WORLD LAB · DEV FIXTURE</b>
          {WORLDS.map((w) => <button key={w[0]} type="button" className="wl-btn" aria-pressed={world === w} onClick={() => setWorld(w)}>{w[1]}</button>)}
          <span aria-hidden="true" style={{ width: 8 }} />
          {(['full', 'lite', 'still'] as const).map((m) => <button key={m} type="button" className="wl-btn" aria-pressed={mode === m} onClick={() => { setMode(m); setNote(''); }}>{m[0]!.toUpperCase() + m.slice(1)}</button>)}
          <button type="button" className="wl-btn" aria-pressed={paused} disabled={mode === 'still'} onClick={() => setPaused(!paused)}>{paused ? 'Resume motion' : 'Pause motion'}</button>
          <button type="button" className="wl-btn" aria-pressed={debug} disabled={mode === 'still'} onClick={() => setDebug(!debug)}>Debug view</button>
        </div>
        <header className="wl-hero">
          <span className="wl-kicker">{world[4]}</span>
          <h1>{world[2]}</h1>
          <p>{world[3]}</p>
          <a className="wl-cta" href="#wl-quests">TODAY'S QUESTS ↓</a>
          {note && <p role="status" className="wl-note" style={{ maxWidth: '30em' }}>{note}</p>}
        </header>
        <div ref={climb} className="wl-climb" aria-hidden="true" />
        <main className="wl-wrap" id="wl-quests" tabIndex={-1}>
          <section className="wl-board" aria-labelledby="wl-q">
            <span className="wl-kicker">LOOKOUT CAIRN · MOCK BOARD</span>
            <h2 id="wl-q">Today's quests</h2>
            <p>This board is a fixture: it saves nothing. It is here to show the scene behind real work, and what a saved quest does to the world.</p>
            <div className="wl-row">
              <div><h3>Daily steps</h3><small>{steps === 'done' ? 'Logged. The cairn is lit.' : 'Log it and the lookout cairn lights up.'}</small></div>
              <span className={`wl-state${steps === 'done' ? ' good' : ''}`}>{steps === 'done' ? 'Done' : steps === 'saving' ? 'Saving…' : 'Not logged'}</span>
              <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <button type="button" className="wl-btn" disabled={steps === 'saving' || steps === 'done'} onClick={() => save(true)}>Log (save succeeds)</button>
                <button type="button" className="wl-btn" disabled={steps === 'saving' || steps === 'done'} onClick={() => save(false)}>Log (save fails)</button>
                <button type="button" className="wl-btn" disabled={steps !== 'done'} onClick={reset}>Reset</button>
              </span>
            </div>
            {steps === 'failed' && <p role="alert" className="wl-err">The save failed, so nothing changed in the world. Try again.</p>}
            <div className="wl-row"><div><h3>Lunch</h3><small>Beef fried rice</small></div><span className="wl-state">Not cooked</span><button type="button" className="wl-btn" disabled>View recipe</button></div>
            <div className="wl-row"><div><h3>Training</h3><small>Lower 2</small></div><span className="wl-state">Not logged</span><button type="button" className="wl-btn" disabled>Open training</button></div>
            <p className="wl-note">Reload the page after logging: the cairn is still lit, and the celebration does not play again.</p>
          </section>
          <section className="wl-board" aria-labelledby="wl-w">
            <h2 id="wl-w">What is real here</h2>
            <p>Terrain, ruins, cairn and trees are geometry. Sky, three ridges, two cloud bands, two valley mist banks and one near mist bank are separate planes at different depths, moved by one wind. The athlete stands on the same height function the ground is built from. Sky, ridges, tiles, painted ruins, banner, grass, lantern, lava, ash and the athlete's views come from the art pack v3; rocks, cairn stones, The Grind's columns, stairs and sky are generated.</p>
          </section>
        </main>
      </div>
      {debug && mode !== 'still' && <DebugPanel stage={stage} />}
    </div>
  );
}

function DebugPanel({ stage }: { stage: React.RefObject<WorldStageHandle | null> }) {
  const [st, setSt] = useState<StageStats | null>(null), [layers, setLayers] = useState<{ name: string; visible: boolean }[]>([]);
  useEffect(() => { const id = setInterval(() => { setSt(stage.current?.stats() ?? null); setLayers(stage.current?.layers() ?? []); }, 300); return () => clearInterval(id); }, [stage]);
  return (
    <aside className="wl-debug" aria-label="Debug view">
      <h4>SCENE</h4>
      {st && <dl>
        <dt>route</dt><dd>{st.s} / {st.length} m</dd><dt>nearest anchor</dt><dd>{st.anchor}</dd><dt>feet on ground</dt><dd>{st.grounded ? 'yes' : 'NO'}</dd>
        <dt>frame p95</dt><dd>{st.frameMsP95} ms</dd><dt>draw calls</dt><dd>{st.drawCalls}</dd><dt>triangles</dt><dd>{st.triangles}</dd><dt>internal size</dt><dd>{st.internal}</dd><dt>loop</dt><dd>{st.running ? 'running' : 'stopped'}</dd>
      </dl>}
      <h4>LEGEND</h4>
      <div className="wl-legend"><i style={{ background: '#ffe14a' }} />route <i style={{ background: '#39d9ff', marginLeft: 8 }} />walkable edge <i style={{ background: '#ff3b3b', marginLeft: 8 }} />foot contact <i style={{ background: '#ff8a2a', marginLeft: 8 }} />camera aim <i style={{ background: '#ff5ad1', marginLeft: 8 }} />anchors</div>
      <h4 style={{ marginTop: 8 }}>DRAWABLES (hide each one)</h4>
      {layers.map((l) => <label key={l.name}><input type="checkbox" checked={l.visible} onChange={(e) => stage.current?.setLayerVisible(l.name, e.target.checked)} />{l.name}</label>)}
    </aside>
  );
}
