// Owned by plan. The meal box of the prototype: a closed 3D box on every meal card, and the unboxing when a meal is opened
// (flaps open, the ingredient packets with their grams pop out, then the recipe card). Click, Escape or any key skips it;
// with "reduce motion" on, the meal opens at once.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { MealSlot } from '@stepzero/contracts';
import { Logo } from '../../../app/Logo';
import { useMeal } from './api';
import { mealImage } from './format';
import './box.css';

export interface Pack { name: string; grams: number }

/** The packets of a meal: its ingredients with their grams, without the oil, at most five. */
export const packsOf = (ingredients: { name: string; grams: number }[]): Pack[] => ingredients.filter((i) => !/\boil\b/i.test(i.name)).slice(0, 5).map((i) => ({ name: i.name, grams: i.grams }));

export const prefersReducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Cube({ day, slot, packs = [], open, out, scale }: { day: string; slot: string; packs?: Pack[]; open?: boolean; out?: boolean; scale?: number }) {
  const style = scale ? ({ '--sc': scale } as CSSProperties) : undefined;
  return (
    <div className={`mbx${open ? ' open' : ''}${out ? ' out' : ''}`} style={style} aria-hidden>
      <div className="f bt" /><div className="f in bk" /><div className="f in lt" /><div className="f in rt" /><div className="f in fr" />
      {packs.map((p, k) => (
        <div key={p.name} className="pk" style={{ '--x': `${(k - (packs.length - 1) / 2) * 74}px`, '--y': `${-150 - (k % 2) * 48}px`, '--z': `${((k % 3) - 1) * 30}px`, transitionDelay: `${(0.15 + k * 0.09).toFixed(2)}s` } as CSSProperties}>
          <b>{p.grams} g</b><br />{p.name}
        </div>
      ))}
      <div className="f bk"><Logo className="logo h-[38px]" /></div>
      <div className="f lt"><span className="word">Eat · Train</span></div>
      <div className="f rt"><span className="tag">{day}<br />{slot}</span></div>
      <div className="f fr"><Logo className="logo h-[38px]" /></div>
      <div className="fl f2" /><div className="fl f3" /><div className="fl f4" /><div className="fl f1"><span>Open here</span></div>
    </div>
  );
}

/** A closed box, as the picture of a meal card. */
export function ClosedBox({ day, slot, height = 200 }: { day: string; slot: string; height?: number }) {
  return <div className="mbx-stage" style={{ height }}><Cube day={day} slot={slot} /></div>;
}

export interface Opening { date: string; slot: MealSlot; recipeId: string; name: string; day: string; slotLabel: string }

/** The full-screen unboxing. Calls onDone once, when it ends or is skipped. */
export function Unbox({ meal, onDone }: { meal: Opening; onDone: () => void }) {
  const detail = useMeal(meal.date, meal.slot);
  const [step, setStep] = useState<'closed' | 'open' | 'out' | 'photo'>('closed');
  const finished = useRef(false), started = useRef(false);
  const photo = mealImage(meal.recipeId);
  const finish = () => { if (!finished.current) { finished.current = true; onDone(); } };

  // Start once the grams are known (a second at most), so the packets carry them.
  useEffect(() => {
    if (detail.isError) return finish();
    if (!detail.data || started.current) return;
    started.current = true;
    const t = [setTimeout(() => setStep('open'), 150), setTimeout(() => setStep('out'), 750), setTimeout(() => setStep('photo'), 1700), setTimeout(finish, 3800)];
    return () => t.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data, detail.isError]);
  useEffect(() => { const t = setTimeout(finish, 5200); return () => clearTimeout(t); }, []); // never stuck on a slow answer
  useEffect(() => {
    const key = () => finish();
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  return (
    <div role="dialog" aria-modal="true" aria-label={`Opening your ${meal.slotLabel}`} className={`mbx-unbox${step === 'out' || step === 'photo' ? ' txt' : ''}${step === 'photo' ? ' ph' : ''}`} onClick={finish}>
      <div className="mbx-stage">
        <Cube day={meal.day} slot={meal.slotLabel} packs={detail.data ? packsOf(detail.data.ingredients) : []} open={step !== 'closed'} out={step === 'out'} scale={1.25} />
      </div>
      {photo && <img src={photo} alt="" className="mbx-photo" onError={(e) => (e.currentTarget.style.display = 'none')} />}
      <p>{meal.name}</p>
    </div>
  );
}
