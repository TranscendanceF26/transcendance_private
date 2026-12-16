// Owned by platform. <WorldStage>: the React shell around the scene. It owns no app state and captures no pointer or
// scroll: it sits behind ordinary DOM. Three.js loads only when a live mode is asked for (Still never loads it).
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { WorldConfig } from './config';
import './stage.css';
import type { Stage, StageStats } from './stage';

export type WorldMode = 'full' | 'lite' | 'still';
export interface WorldStageHandle { stats(): StageStats | null; layers(): { name: string; visible: boolean }[]; setLayerVisible(name: string, on: boolean): void }
export interface WorldStageProps {
  config: WorldConfig; mode: WorldMode; paused: boolean; debug: boolean;
  /** 0 → 1: where the athlete should be on the route. */
  target: number;
  /** Persisted, 0 → 1: how bright the cairn's lantern burns. `celebrate` changes to a new number for each real completion (plays the reaction once). */
  lit: number; celebrate: number;
  /** Fill the positioned parent instead of sticking to the viewport (inside another scene's box). */
  fill?: boolean;
  /** The GPU went away or WebGL is missing: the parent falls back to the still. */
  onUnsupported(): void;
}

export const WorldStage = forwardRef<WorldStageHandle, WorldStageProps>(function WorldStage({ config, mode, paused, debug, target, lit, celebrate, fill, onUnsupported }, ref) {
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null), [ready, setReady] = useState(false);
  const latest = useRef({ paused, debug, target, lit, mode, onUnsupported }); latest.current = { paused, debug, target, lit, mode, onUnsupported };
  const live = mode !== 'still';

  useEffect(() => {
    if (!live || !canvas.current) return;
    let dead = false, s: Stage | null = null;
    const el = canvas.current, onResize = () => s?.resize();
    void import('./stage').then(({ createStage }) => {
      if (dead) return;
      try {
        const now = latest.current;
        s = createStage(el, config, { mode: now.mode === 'lite' ? 'lite' : 'full', onContextLost: () => latest.current.onUnsupported() });
        s.setPaused(now.paused); s.setDebug(now.debug); s.setTarget(now.target); s.setLit(now.lit);
        stage.current = s; addEventListener('resize', onResize);
        // Shown once its images are in (or after 6 s at most), two frames later: never a half-drawn scene.
        const t0 = performance.now();
        const wait = () => {
          if (dead || !s) return;
          if (!s.loaded() && performance.now() - t0 < 6000) { requestAnimationFrame(wait); return; }
          requestAnimationFrame(() => requestAnimationFrame(() => { if (!dead) setReady(true); }));
        };
        requestAnimationFrame(wait);
      } catch { fail(); }
    }, fail);
    function fail() { if (!dead) latest.current.onUnsupported(); }
    return () => { dead = true; removeEventListener('resize', onResize); s?.destroy(); stage.current = null; setReady(false); };
  }, [live, config]);

  useEffect(() => { if (mode !== 'still') stage.current?.setMode(mode); }, [mode, ready]);
  useEffect(() => { stage.current?.setPaused(paused); }, [paused, ready]);
  useEffect(() => { stage.current?.setDebug(debug); }, [debug, ready]);
  useEffect(() => { stage.current?.setTarget(target); }, [target, ready]);
  useEffect(() => { stage.current?.setLit(lit); }, [lit, ready]);
  const seen = useRef(celebrate);
  useEffect(() => { if (celebrate !== seen.current) { seen.current = celebrate; stage.current?.celebrate(); } }, [celebrate]);
  useImperativeHandle(ref, () => ({ stats: () => stage.current?.stats() ?? null, layers: () => stage.current?.layers() ?? [], setLayerVisible: (n, on) => stage.current?.setLayerVisible(n, on) }), []);

  return (
    <div className={fill ? 'wl-stage wl-fill' : 'wl-stage'} aria-hidden="true" data-mode={mode} data-ready={ready}>
      {/* Live: the stage's dark ground until the scene has its images, then the scene fades in. No poster in between:
          it is another picture of the world, and it flashed before the real one. */}
      {live && <canvas ref={canvas} className="wl-fade" style={{ opacity: ready ? 1 : 0 }} />}
      {/* Still: the approved poster is the whole experience. */}
      {!live && <img src={config.poster} alt="" />}
    </div>
  );
});
