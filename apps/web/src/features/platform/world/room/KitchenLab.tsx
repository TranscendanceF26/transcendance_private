// Owned by platform. DEV FIXTURE (/world-lab?room=kitchen): the kitchen on its own, with the two things a page tells it.
import { useState } from 'react';
import { KITCHEN } from './kitchen';
import { RoomStage } from './RoomStage';
import '../world.css';

export function KitchenLab() {
  const [cooked, setCooked] = useState(0);
  return (
    <div className="wl-page" style={{ position: 'relative', isolation: 'isolate', minHeight: '100vh', ['--shell-h' as string]: '0px' }}>
      <RoomStage config={KITCHEN} state={{ lamp: cooked / 3, done: cooked === 3 }} />
      <div className="wl-bar" role="toolbar" aria-label="Kitchen lab controls">
        <b>STEPZERO · WORLD LAB · KITCHEN (DEV FIXTURE)</b>
        {[0, 1, 2, 3].map((n) => <button key={n} type="button" className="wl-btn" aria-pressed={cooked === n} onClick={() => setCooked(n)}>{n} of 3 meals cooked</button>)}
      </div>
    </div>
  );
}
