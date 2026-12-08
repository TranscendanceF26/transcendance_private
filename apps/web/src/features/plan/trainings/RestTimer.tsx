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
      className="fixed bottom-[calc(64px+env(safe-area-inset-bottom))] right-4 md:bottom-4 z-20 flex items-center gap-3 border border-ink bg-ground px-4 py-3 shadow-2xl">
      <span className="label">Rest</span>
      <b className="display min-w-16 text-2xl tabular-nums">{t.left > 0 ? mmss(t.left) : 'Go'}</b>
      <button type="button" onClick={t.add} className="border border-line px-2.5 py-1.5 text-sm hover:border-ink">+30 s</button>
      <button type="button" onClick={t.stop} className="border border-line px-2.5 py-1.5 text-sm hover:border-ink" aria-label="Stop the rest timer">Stop</button>
    </div>
  );
}
