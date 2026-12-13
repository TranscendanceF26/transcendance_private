// Owned by platform. DEV FIXTURE (/world-lab?room=kitchen): the kitchen on its own, with the three things a page tells it.
import { useState } from 'react';
import { KITCHEN } from './kitchen';
import type { Slot } from './room';
import { RoomStage } from './RoomStage';
import '../world.css';

const SLOTS: Slot[] = ['breakfast', 'lunch', 'dinner'];

export function KitchenLab() {
  const [station, setStation] = useState<'chop' | 'stir'>('chop'), [plates, setPlates] = useState<Slot[]>([]), [react, setReact] = useState(0);
  const done = plates.length === SLOTS.length;
  const cook = (s: Slot) => { if (plates.includes(s)) { setPlates(plates.filter((x) => x !== s)); return; } setReact((n) => n + 1); setPlates([...plates, s]); };
  return (
    <div className="wl-page" style={{ position: 'relative', isolation: 'isolate', minHeight: '100vh' }}>
      <RoomStage config={KITCHEN} state={{ station, plates, lamp: plates.length / SLOTS.length, done }} react={react} />
      <div className="wl-bar" role="toolbar" aria-label="Kitchen lab controls" style={{ ['--shell-h' as string]: '0px' }}>
        <b>STEPZERO · WORLD LAB · KITCHEN (DEV FIXTURE)</b>
        <button type="button" className="wl-btn" aria-pressed={station === 'chop'} onClick={() => setStation('chop')}>My meals (chop)</button>
        <button type="button" className="wl-btn" aria-pressed={station === 'stir'} onClick={() => setStation('stir')}>Recipe (stir)</button>
        <span aria-hidden="true" style={{ width: 8 }} />
        {SLOTS.map((s) => <button key={s} type="button" className="wl-btn" aria-pressed={plates.includes(s)} onClick={() => cook(s)}>Cooked: {s}</button>)}
      </div>
    </div>
  );
}
