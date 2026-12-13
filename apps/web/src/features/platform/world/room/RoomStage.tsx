// Owned by platform. <RoomStage>: the React shell around a live room (room.ts). It captures no pointer or scroll and owns
// no app state: the page tells it where the athlete works, which plates are out and how bright the lamp burns.
// Reduced motion, or sz-world = 2d in localStorage, and it renders nothing: the page keeps its picture.
import { useEffect, useRef, useState } from 'react';
import type { Room, RoomConfig, RoomState } from './room';
import './room.css';

const allowed = () => { try { return !matchMedia('(prefers-reduced-motion: reduce)').matches && localStorage.getItem('sz-world') !== '2d'; } catch { return false; } };

export function RoomStage({ config, state, react, onLive }: {
  config: RoomConfig; state: RoomState;
  /** Changes to a new number for each real completion: plays the athlete's reaction once. */
  react: number;
  /** Told true once the room draws (the page can drop its own picture), false if it cannot. */
  onLive?: (live: boolean) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null), room = useRef<Room | null>(null), [ready, setReady] = useState(false), [on] = useState(allowed);
  const latest = useRef({ state, onLive }); latest.current = { state, onLive };

  useEffect(() => {
    if (!on || !canvas.current) return;
    let dead = false; const el = canvas.current, onResize = () => room.current?.resize();
    void import('./room').then(({ createRoom }) => createRoom(el, config, latest.current.state)).then((r) => {
      if (dead) { r.destroy(); return; }
      room.current = r; r.set(latest.current.state); setReady(true); latest.current.onLive?.(true); addEventListener('resize', onResize);
    }, () => { if (!dead) latest.current.onLive?.(false); });
    return () => { dead = true; removeEventListener('resize', onResize); room.current?.destroy(); room.current = null; setReady(false); };
  }, [on, config]);
  useEffect(() => { room.current?.set(state); }, [state, ready]);
  const seen = useRef(react);
  useEffect(() => { if (react !== seen.current) { seen.current = react; room.current?.react(); } }, [react]);

  if (!on) return null;
  return <div className="wl-room" aria-hidden="true" data-ready={ready}><canvas ref={canvas} /></div>;
}
