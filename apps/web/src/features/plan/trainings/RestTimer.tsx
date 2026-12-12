// Owned by plan. The floating rest timer: starts when a set is ticked, +30 s, stop. Says "Go" at zero.
import { useEffect, useState } from 'react';
import { mmss } from './format';

export function useRestTimer() {
  const [left, setLeft] = useState<number | null>(null);
  useEffect(() => {
    if (left === null) return;
    if (left <= 0) { const t = setTimeout(() => setLeft(null), 2500); return () => clearTimeout(t); }
    const t = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(t);
  }, [left]);
  return { left, start: (s: number) => setLeft(s), add: () => setLeft((l) => (l ?? 0) + 30), stop: () => setLeft(null) };
}

export function RestTimer({ t }: { t: ReturnType<typeof useRestTimer> }) {
  if (t.left === null) return null;
  return (
    <div role="timer" aria-live="polite" aria-label="Rest timer"
      className="q-board fixed bottom-[calc(64px+env(safe-area-inset-bottom))] right-4 z-20 flex items-center gap-3 !p-3 md:bottom-4">
      <span className="label">Rest</span>
      <b className="pixel min-w-16 text-lg tabular-nums">{t.left > 0 ? mmss(t.left) : 'Go'}</b>
      <button type="button" onClick={t.add} className="q-btn sz-mini">+30 s</button>
      <button type="button" onClick={t.stop} className="q-btn sz-mini" aria-label="Stop the rest timer">Stop</button>
    </div>
  );
}
