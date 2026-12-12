// Owned by plan. The hero of My data: one world per phase. As the page scrolls, the camera follows the athlete up the world's
// path to the foot of the stairs, where Today's quests sit (quest/scene.ts draws it; it reads nothing from the plan).
// With prefers-reduced-motion the scene is static (g-static): the athlete waits at the arrival point, no particles.
// -mx-4 -mt-6 cancels the shell's page padding: the world runs edge to edge under the header. The world also runs down
// under the shell's footer: --foot-h is the footer's height, so the page ends on the world, not on a black band.
import { forwardRef, useEffect, useImperativeHandle, useRef, type ReactNode } from 'react';
import { createScene, type Scene } from './scene';
import { LAVA_MASK, SPRITE, worldArt, type WorldId } from './worlds';

export interface WorldHeroProps { world: WorldId; kicker: string; title: string; tag: string; strong?: boolean; children: ReactNode }
/** What the page can ask of the scene (rewards, phase change). */
export interface WorldHeroHandle { cheer(): void; light(on: boolean): void }

const shellHeight = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--shell-h')) || 64;

export const WorldHero = forwardRef<WorldHeroHandle, WorldHeroProps>(function WorldHero({ world, kicker, title, tag, strong, children }, ref) {
  const root = useRef<HTMLDivElement>(null), scene = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null);
  const bgWorld = useRef<HTMLDivElement>(null), fogWorld = useRef<HTMLDivElement>(null), bg = useRef<HTMLDivElement>(null), haze = useRef<HTMLDivElement>(null);
  const glow = useRef<HTMLDivElement>(null), fog1 = useRef<HTMLDivElement>(null), fog2 = useRef<HTMLDivElement>(null), hero = useRef<HTMLElement>(null);
  const climb = useRef<HTMLDivElement>(null), dash = useRef<HTMLDivElement>(null), arrive = useRef<HTMLDivElement>(null), trail = useRef<HTMLDivElement>(null);
  const light = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<Scene | null>(null);
  const first = useRef({ world, strong });

  useEffect(() => {
    const s = createScene({
      root: root.current!, scene: scene.current!, canvas: canvas.current!, worldEls: [bgWorld.current!, fogWorld.current!], bg: bg.current!, haze: haze.current!,
      glow: glow.current!, fogs: [fog1.current!, fog2.current!], hero: hero.current!, climb: climb.current!, dash: dash.current!, arrive: arrive.current!,
      trail: trail.current!, light: light.current!,
    }, { world: first.current.world, reduce: matchMedia('(prefers-reduced-motion: reduce)').matches, sprite: SPRITE, lavaMask: LAVA_MASK, art: worldArt,
      strong: first.current.strong, headerPx: shellHeight() });
    sceneRef.current = s;
    return () => { s.destroy(); sceneRef.current = null; };
  }, []);
  useEffect(() => {
    const main = root.current?.closest('main'), shell = main?.parentElement, foot = main?.nextElementSibling;
    if (!shell || !(foot instanceof HTMLElement) || foot.tagName !== 'FOOTER') return;
    const set = () => shell.style.setProperty('--foot-h', `${foot.offsetHeight}px`);
    set();
    const ro = new ResizeObserver(set);
    ro.observe(foot);
    return () => { ro.disconnect(); shell.style.removeProperty('--foot-h'); };
  }, []);
  useEffect(() => { if (world !== first.current.world) sceneRef.current?.setWorld(world); }, [world]);
  useEffect(() => { sceneRef.current?.setStrong(!!strong); }, [strong]);
  useImperativeHandle(ref, () => ({ cheer: () => sceneRef.current?.cheer(), light: (on) => sceneRef.current?.light(on) }), []);

  return (
    <div ref={root} className="quest-world -mx-4 -mt-6" data-world={world}>
      <div ref={scene} className="g-scene">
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
