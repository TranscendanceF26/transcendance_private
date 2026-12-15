// Owned by plan. The road to Disneyland (Quest Mode, My data): one tile per world of the user's own path, the current one lit.
// Tapping a tile only opens a preview of that world: nothing changes in the plan or in the scene.
import { useState } from 'react';
import type { Progress } from '@stepzero/contracts';
import { useModal } from '../../../ui/useModal';
import { GoalStrip } from './CheckIns';
import { livedLine, routeTiles, tileSub, type RouteTile } from './quests';
import { WORLDS, currentWorld, worldPreview, type WorldId } from './worlds';

export const GLYPH: Record<WorldId, string> = { preprep: '▰', grind: '▲', reverse: '▴', stepzero: '◆', leanbulk: '▣', reset: '↺', disney: '♜' };

export function QuestRoute({ p, today }: { p: Progress; today: string }) {
  const tiles = routeTiles(p.path, p.journey);
  const week = p.now?.week ?? null;
  const [sel, setSel] = useState<RouteTile | null>(null);
  return (
    <section className="q-map q-board" aria-labelledby="worlds-heading">
      <span className="q-kicker">ROAD TO DISNEYLAND</span>
      <h2 id="worlds-heading">World map</h2>
      <p>Preview any world without leaving {WORLDS[currentWorld(p.now?.phase, p.journey)].n}.</p>
      <div className="q-worlds">
        {tiles.map((t) => (
          <button key={t.key} type="button" className={`q-world${t.state === 'current' ? ' current' : ''}`} aria-haspopup="dialog"
            aria-current={t.state === 'current' ? 'step' : undefined} onClick={() => setSel(t)}>
            <span className="q-glyph" aria-hidden="true">{GLYPH[t.world]}</span>
            <b>{t.title}</b>
            <small>{tileSub(t, week)}</small>
            {t.repeats && <small>↺ repeats</small>}
            {t.state === 'done' && <span className="q-state good" aria-hidden="true">✓</span>}
          </button>
        ))}
      </div>
      <GoalStrip p={p} />
      <Preview tile={sel} week={week} today={today} onClose={() => setSel(null)} />
    </section>
  );
}

function Preview({ tile, week, today, onClose }: { tile: RouteTile | null; week: number | null; today: string; onClose: () => void }) {
  const m = useModal(!!tile, onClose);
  const lived = tile && livedLine(tile, today);
  return (
    <dialog ref={m.ref} {...m.props} className="q-preview" aria-labelledby="world-preview-h">
      {tile && (
        <div>
          <button type="button" className="q-btn q-close" onClick={m.close}>Close</button>
          <img src={worldPreview(tile.world)} alt="" width={450} height={231} />
          <div className="q-body">
            <span className="q-kicker">{tileSub(tile, week)}</span>
            <h2 id="world-preview-h">{tile.title}</h2>
            <p>{tile.text}</p>
            {lived && <p className="q-sub">{lived}</p>}
          </div>
        </div>
      )}
    </dialog>
  );
}
