// Owned by plan (ui/ = the design system). A short message that confirms something and goes away by itself. Mount
// <ToastProvider> once (app/App.tsx); call `useToast()('Weight logged')` anywhere. A polite live region, so it is read out
// without taking focus; a toast with a warning tone stays longer.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cx } from './cx';

interface Item { id: number; text: string; tone?: 'warn' }
type Show = (text: string, tone?: 'warn') => void;
const Ctx = createContext<Show>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]), next = useRef(0), timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const show = useCallback<Show>((text, tone) => {
    const id = ++next.current;
    setItems((l) => [...l.slice(-2), { id, text, tone }]);
    const t = setTimeout(() => { timers.current.delete(t); setItems((l) => l.filter((x) => x.id !== id)); }, tone === 'warn' ? 7000 : 4000);
    timers.current.add(t);
  }, []);
  useEffect(() => { const all = timers.current; return () => all.forEach(clearTimeout); }, []);
  const value = useMemo(() => show, [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 bottom-16 z-50 md:bottom-3 flex flex-col items-center gap-2 md:items-end">
        {items.map((t) => <p key={t.id} className={cx('pixel pointer-events-auto max-w-sm border-2 bg-[#22141cf2] px-4 py-3 text-[9px] leading-[1.7] text-[#fff0d7] shadow-[4px_4px_0_#100a15]', t.tone === 'warn' ? 'border-[#ff8f7a]' : 'border-[#dab278]')}>{t.text}</p>)}
      </div>
    </Ctx.Provider>
  );
}

/** Shows a toast. Does nothing (and does not crash) when no ToastProvider is mounted. */
export const useToast = () => useContext(Ctx);
