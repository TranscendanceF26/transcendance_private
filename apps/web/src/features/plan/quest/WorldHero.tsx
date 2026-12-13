// Owned by plan. The hero of My data: one world per phase. As the page scrolls, the camera follows the athlete up the world's
// path to the foot of the stairs, where Today's quests sit (quest/scene.ts draws it; it reads nothing from the plan).
// With prefers-reduced-motion the scene is static (g-static): the athlete waits at the arrival point, no particles.
// -mx-4 -mt-6 cancels the shell's page padding: the world runs edge to edge under the header and down under the footer.
import { forwardRef, useEffect, useImperativeHandle, useRef, useState, type ReactNode } from 'react';
import { WorldStage } from '../../platform/world/WorldStage';
import { WORLD_CONFIGS } from '../../platform/world/worlds';
import { createScene, type Scene } from './scene';
import { useFooterOnArt } from './useFooterOnArt';
import { LAVA_MASK, SPRITE, worldArt, type WorldId } from './worlds';

export interface WorldHeroProps { world: WorldId; kicker: string; title: string; tag: string; strong?: boolean; children: ReactNode;
  /** 0 → 1: the share of today's quests that are done. The live world's lantern burns that bright (saved state, not an animation). */
  lantern?: number }
/** What the page can ask of the scene (rewards, phase change). */
export interface WorldHeroHandle { cheer(): void; light(on: boolean): void }

/** A live world needs motion allowed, WebGL 2, and a config for this world. `sz-world-2d` = 1 in localStorage keeps the 2D scene (a local switch). */
const canGoLive = () => {
  try {
    return typeof WebGL2RenderingContext !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches && localStorage.getItem('sz-world-2d') !== '1';
  } catch { return false; }
};
/** Small screens and modest devices get the lighter scene (fewer layers, 30 fps). */
const liteDevice = () => innerWidth <= 740 || ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 4;

const shellHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shell-h')) || 64;

export const WorldHero = forwardRef<WorldHeroHandle, WorldHeroProps>(function WorldHero({ world, kicker, title, tag, strong, children, lantern = 0 }, ref) {
  const root = useRef<HTMLDivElement>(null), scene = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const bgWorld = useRef<HTMLDivElement>(null), fogWorld = useRef<HTMLDivElement>(null), bg = useRef<HTMLDivElement>(null), haze = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null), fog1 = useRef<HTMLDivElement>(null), fog2 = useRef<HTMLDivElement>(null), hero = useRef<HTMLElement>(null);
  const climb = useRef<HTMLDivElement>(null), dash = useRef<HTMLDivElement>(null), arrive = useRef<HTMLDivElement>(null), trail = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const first = useRef({ world, strong });
  // The live world (features/platform/world) draws the scene when it can; the 2D scene below stays as its fallback.
  const config = WORLD_CONFIGS[world];
  const [live, setLive] = useState(canGoLive), [target, setTarget] = useState(0), [celebrate, setCelebrate] = useState(0);
  const on3d = live && !!config;

  useEffect(() => {
    const s = createScene({
      root: root.current!, scene: scene.current!, canvas: canvas.current!, worldEls: [bgWorld.current!, fogWorld.current!], bg: bg.current!, haze: haze.current!,
      glow: glow.current!, fogs: [fog1.current!, fog2.current!], hero: hero.current!, climb: climb.current!, dash: dash.current!, arrive: arrive.current!,
      trail: trail.current!, light: light.current!,
    }, { world: first.current.world, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches, sprite: SPRITE, lavaMask: LAVA_MASK, art: worldArt,
      strong: first.current.strong, headerPx: shellHeight(), onProgress: setTarget });
    sceneRef.current = s;
    return () => { s.destroy(); sceneRef.current = null; };
  }, []);
  useEffect(() => { sceneRef.current?.mute(on3d); }, [on3d]);
  useFooterOnArt(root);
  useEffect(() => { if (world !== first.current.world) sceneRef.current?.setWorld(world); }, [world]);
  useEffect(() => { sceneRef.current?.setStrong(!!strong); }, [strong]);
  useImperativeHandle(ref, () => ({ cheer: () => { sceneRef.current?.cheer(); setCelebrate((n) => n + 1); }, light: (on) => sceneRef.current?.light(on) }), []);

  return (
    <div ref={root} className={on3d ? 'quest-world g-live -mx-4 -mt-6' : 'quest-world -mx-4 -mt-6'} data-world={world}>
      <div ref={scene} className="g-scene">
        {on3d && <WorldStage key={world} fill config={config} mode={liteDevice() ? 'lite' : 'full'} paused={false} debug={false} target={target} lit={lantern} celebrate={celebrate} onUnsupported={() => setLive(false)} />}
        <div ref={bgWorld} className="g-world" aria-hidden="true"><div ref={bg} className="g-bg" style={{ backgroundImage: `url(${worldArt(world)})` }} /><div ref={glow} className="g-glow" /></div>
        <div ref={haze} className="g-layer g-haze" aria-hidden="true" />
        <canvas ref={canvas} className="g-layer" aria-hidden="true" />
        <div ref={fogWorld} className="g-world" aria-hidden="true"><div ref={fog1} className="g-fog-world" /><div ref={fog2} className="g-fog-world b" /></div>
        <div ref={light} className="g-light" aria-hidden="true" />
        <header ref={hero} className="quest-hero">
          <div className="q-wrap">
            <span className="q-kicker">{kicker}</span>
            <h1>{title}</h1>
            <p>{tag}</p>
            <a className="q-btn q-primary" href="#today-quests">TODAY'S QUESTS ↓</a>
          </div>
        </header>
        <div ref={arrive} className="g-arrive" aria-hidden="true"><div className="q-wrap"><span>FOOT OF THE STAIRS · TODAY'S QUESTS ↓</span></div></div>
        <div ref={trail} className="g-trail" aria-hidden="true"><b>THE CLIMB</b><i /></div>
      </div>
      <div ref={climb} className="g-climb" aria-hidden="true" />
      <div ref={dash} className="q-wrap q-dashboard" id="today-quests" tabIndex={-1}>{children}</div>
    </div>
  );
});
