// Owned by plan (ui/ = the design system). A Quest Mode room for any page, as in Fable's reference: the art edge to edge
// under the header and the footer, then the kicker (current world · place), the pixel title and the tagline.
// `art` is the current world (My friends, Use with Claude) or a room (Settings: the lodge). Put q-board sections inside.
import { useRef, type ReactNode } from 'react';
import { useProgress } from '../features/plan/data/api';
import { isoDay } from '../features/plan/trainings/format';
import { useFooterOnArt } from '../features/plan/quest/useFooterOnArt';
import { WORLDS, currentWorld, worldArt } from '../features/plan/quest/worlds';

const ROOMS = { lodge: 'var(--home)', gym: 'var(--gym)', kitchen: 'var(--kitchen)' } as const;

export function QuestRoom({ place, title, tag, art = 'world', actions, className, children }: {
  place: string; title: string; tag?: string; art?: 'world' | keyof typeof ROOMS; actions?: ReactNode; className?: string; children: ReactNode;
}) {
  const room = useRef<HTMLElement>(null);
  useFooterOnArt(room);
  const today = isoDay();
  const prog = useProgress({ from: today, to: today }).data, now = prog?.now; // same query as My data: usually cached
  const world = now ? WORLDS[currentWorld(now.phase, prog?.journey)] : undefined;
  const show = art === 'world' ? (world ? `url(${worldArt(world.id)})` : 'var(--grind)') : ROOMS[art];
  return (
    <section ref={room} className={`q-room q-${art === 'world' ? 'outdoor' : art} -mx-4 -mt-6 ${className ?? ''}`} style={{ ['--room-show' as string]: show }}>
      <div className="q-wrap q-room-wrap">
        <header className="q-title">
          <span className="q-kicker">{world ? `${world.title} · ` : ''}{place.toUpperCase()}</span>
          <h1>{title}</h1>
          {tag && <p>{tag}</p>}
          {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
        </header>
        {children}
      </div>
    </section>
  );
}
