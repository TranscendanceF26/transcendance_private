// Owned by plan. The stretch room: yoga and stretching classes for people with pain, on their own, outside the program
// (nothing here changes the plan). Two steps: pick a body area, then a class, and it plays. The area lives in the URL
// (?area=back) so Back and a shared link both work.
import { useEffect, useState, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router';
import './stretching/stretching.css';
import type { Stretch, StretchArea } from './stretching/catalog';
import { AREAS, BANDS, coverOf, inArea, loadDone, parseArea, saveDone, thumb, type Band } from './stretching/format';
import { StretchPlayer } from './stretching/StretchPlayer';

export function StretchingPage() {
  const [params] = useSearchParams();
  const area = parseArea(params.get('area'));
  const [done, setDone] = useState(loadDone);
  const [playing, setPlaying] = useState<Stretch | null>(null);
  useEffect(() => { document.title = 'Stretch room · Stepzero'; }, []);
  const markDone = (s: Stretch) => setDone((d) => { const n = new Set(d).add(s.id); saveDone(n); return n; });
  return (
    <section className="s-room -mx-4 -mt-6">
      {area ? <AreaClasses area={area} done={done} play={setPlaying} /> : <Areas done={done} />}
      <div className="s-wrap">
        <p className="s-foot">Classes by Dr. Melissa West (Yoga with Melissa), shared under Creative Commons BY-ND. Stepzero is not affiliated with her.</p>
      </div>
      <StretchPlayer s={playing} done={!!playing && done.has(playing.id)} onDone={() => playing && markDone(playing)} onClose={() => setPlaying(null)} />
    </section>
  );
}

/** The title block at the top of both steps, over the night-camp art. */
function Hero({ kicker, title, back, children }: { kicker: string; title: string; back?: boolean; children: ReactNode }) {
  return (
    <div className="s-hero">
      <header className="s-wrap s-head">
        {back && <Link className="s-back" to="?">← All areas</Link>}
        <span className="s-kicker">{kicker}</span>
        <h1>{title}</h1>
        <p>{children}</p>
      </header>
    </div>
  );
}

/** Step 1: the body areas, as big picture cards. */
function Areas({ done }: { done: ReadonlySet<string> }) {
  return (
    <>
      <Hero kicker="RECOVERY · AT YOUR OWN PACE" title="Stretch room">
        Something hurts or feels stiff? Pick the area, pick a class, press play. It sits outside your program: come whenever you need it.
      </Hero>
      <ul className="s-wrap s-areas" aria-label="Body areas">
        {AREAS.map((a) => {
          const list = inArea(a.id), n = list.filter((s) => done.has(s.id)).length;
          return (
            <li key={a.id}>
              <Link className="s-area" to={`?area=${a.id}`}>
                <img src={coverOf(a.id)} alt="" loading="lazy" width={320} height={180} />
                <span className="s-area-txt">
                  <b>{a.name}</b>
                  <small>{a.text}</small>
                  <span className="s-count">{list.length} classes{n > 0 && ` · ${n} done`}</span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** Step 2: the classes for one area, shortest first, with an optional length filter. */
function AreaClasses({ area, done, play }: { area: StretchArea; done: ReadonlySet<string>; play: (s: Stretch) => void }) {
  const [band, setBand] = useState<Band | null>(null);
  useEffect(() => setBand(null), [area]);
  const a = AREAS.find((x) => x.id === area)!;
  const list = inArea(area, band ?? undefined);
  return (
    <>
      <Hero kicker={`STRETCH ROOM · ${a.name.toUpperCase()}`} title={a.name} back>
        {a.text} Pick a class and press play.
      </Hero>
      <div className="s-wrap">
      <div className="s-filter">
        <div className="s-chips" role="group" aria-label="Length">
          {BANDS.map((b) => (
            <button key={b.id} type="button" aria-pressed={band === b.id} onClick={() => setBand(band === b.id ? null : b.id)}>{b.label}</button>
          ))}
        </div>
        <span aria-live="polite">{list.length} classes</span>
      </div>
      {list.length ? (
        <ul className="s-list">
          {list.map((s) => (
            <li key={s.id}>
              <button type="button" className="s-class" onClick={() => play(s)} aria-haspopup="dialog">
                <span className="s-thumb">
                  <img src={thumb(s)} alt="" loading="lazy" width={320} height={180} />
                  <span className="s-len">{s.minutes} min</span>
                  {done.has(s.id) && <span className="s-tick">✓ Done</span>}
                </span>
                <b>{s.title}</b>
                <small>{s.level} · {s.style}</small>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="s-empty">No class of that length here. Try another length.</p>}
      </div>
    </>
  );
}
