// Owned by plan. The hero of My data: one world per phase, the art behind, the title, then the board below it.
// This version is static (g-static: the art and the haze, the board right below). The next PR adds the scroll climb, the sprite and
// the particles, and keeps g-static only for prefers-reduced-motion. The dashboard carries g-in from the start until then.
// -mx-4 -mt-6 cancels the shell's page padding: the world runs edge to edge under the header.
import type { ReactNode } from 'react';
import { WORLDS, worldArt, type WorldId } from './worlds';

export interface WorldHeroProps { world: WorldId; kicker: string; title: string; tag: string; strong?: boolean; children: ReactNode }

export function WorldHero({ world, kicker, title, tag, children }: WorldHeroProps) {
  return (
    <div className="quest-world g-static -mx-4 -mt-6" data-world={world} data-testid="quest-world">
      <div className="g-scene">
        <div className="g-world" aria-hidden="true" style={{ width: '100%', height: '100%' }}>
          <div className="g-bg" style={{ backgroundImage: `url(${worldArt(world)})`, backgroundSize: 'cover', backgroundPosition: 'center' }} />
          <div className="g-glow" />
        </div>
        <div className="g-layer g-haze" aria-hidden="true" style={{ backgroundColor: WORLDS[world].haze }} />
        <div className="g-world" aria-hidden="true"><div className="g-fog-world" /><div className="g-fog-world b" /></div>
        <div className="g-light" aria-hidden="true" />
        <header className="quest-hero">
          <div className="q-wrap">
            <span className="q-kicker">{kicker}</span>
            <h1>{title}</h1>
            <p>{tag}</p>
            <a className="q-btn q-primary" href="#today-quests">TODAY'S QUESTS ↓</a>
          </div>
        </header>
        <div className="g-arrive" aria-hidden="true"><div className="q-wrap"><span>FOOT OF THE STAIRS · TODAY'S QUESTS ↓</span></div></div>
        <div className="g-trail" aria-hidden="true"><b>THE CLIMB</b><i /></div>
      </div>
      <div className="g-climb" aria-hidden="true" />
      <div className="q-wrap q-dashboard g-in" id="today-quests" tabIndex={-1}>{children}</div>
    </div>
  );
}
