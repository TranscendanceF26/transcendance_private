// Owned by plan. The 17 onboarding questions, in the prototype's order and words (docs/prototype/onboarding.html).
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Block, Counter, DayPicker, Note, Pills, PhotoCards, Segmented, ThumbGrid, Tiles, UpDown, type Option } from '../../../ui/controls';
import { checks, proteinsFor, stepsHint, type Answers } from './answers';

const ph = (k: string) => `/img/onboarding/ph-${k}.jpg`;
const ic = (k: string) => `/img/onboarding/ic-${k}.jpg`;
type Set = (patch: Partial<Answers>) => void;
const flip = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

export const STAGES = ['About you', 'Training', 'Food', 'Your plan'] as const;

export interface Question {
  stage: 0 | 1 | 2 | 3;
  title: string;
  sub?: string;
  hero?: string;
  check?: (a: Answers) => string;
  body: (a: Answers, set: Set) => ReactNode;
}

export const QUESTIONS: Question[] = [
  {
    stage: 0, title: 'What brings you here?', sub: 'Pick the one that matters most right now. You can change it later.', check: checks.goal,
    body: (a, set) => (
      <>
        <PhotoCards isOn={(v) => a.goal === v} onPick={(goal) => set({ goal })} options={[
          { value: 'lose', title: 'Lose fat', sub: 'Feel lighter, keep your muscle', img: ph('g_fat') },
          { value: 'muscle', title: 'Build muscle', sub: 'Get stronger, look fuller', img: ph('g_muscle') },
          { value: 'fit', title: 'Get fit and healthy', sub: 'More energy, better habits', img: ph('g_fit') },
          { value: 'unsure', title: 'Not sure yet', sub: 'We start at your maintenance and decide together', img: ph('g_unsure') },
        ]} />
        <Note title="How it works">Every plan starts by finding how much you can eat without gaining weight. Then it moves 200 kcal at a time, never more.</Note>
      </>
    ),
  },
  {
    stage: 0, title: 'A bit about you', sub: 'To estimate the calories your body burns. Only you see this.', hero: ph('h_body'), check: checks.body,
    body: (a, set) => (
      <>
        <Block label="Sex (for the calorie formula)"><Segmented label="Sex" value={a.sex} onChange={(sex) => set({ sex })} options={[{ value: 'f', title: 'Woman' }, { value: 'm', title: 'Man' }]} /></Block>
        <div className="mt-6 max-w-140">
          <Counter label="Age" sub="18 or older" value={a.age} min={18} max={90} step={1} onChange={(age) => set({ age })} />
          <Counter label="Height" sub="centimetres" value={a.heightCm} min={140} max={210} step={1} onChange={(heightCm) => set({ heightCm })} />
          <Counter label="Weight" sub="kilograms, this morning" value={a.weightKg} min={40} max={200} step={0.5} onChange={(weightKg) => set({ weightKg })} />
        </div>
        <Note title="Private">Friends never see your weight or calories.</Note>
      </>
    ),
  },
  {
    stage: 0, title: 'What does a normal day look like?', sub: 'Walking is the lever with the biggest return. We start from where you are.', hero: ph('h_days'), check: checks.day,
    body: (a, set) => (
      <>
        <div className="mt-7 max-w-140">
          <span className="label">Steps on a usual day</span>
          <div className="display mb-2.5 mt-1 text-[clamp(30px,4vw,44px)]">{a.steps.toLocaleString('en-US')}</div>
          <input type="range" min={1000} max={25000} step={500} value={a.steps} aria-label="Steps on a usual day" aria-valuetext={`${a.steps} steps, ${stepsHint(a.steps)}`}
            onChange={(e) => set({ steps: Number(e.target.value) })} className="h-7 w-full accent-ink" />
          <div className="flex justify-between text-[13px] text-muted"><span>1,000</span><span>{stepsHint(a.steps)}</span><span>25,000</span></div>
        </div>
        <Block label="Your job">
          <Tiles isOn={(v) => a.job === v} onPick={(job) => set({ job })} options={[
            { value: 'desk', title: 'Mostly sitting', sub: 'Office, studies, driving', img: ic('desk') },
            { value: 'stand', title: 'On my feet', sub: 'Shop, teaching, care', img: ic('stand') },
            { value: 'phys', title: 'Physical', sub: 'Building, delivery, warehouse', img: ic('phys') },
          ]} />
        </Block>
        <div className="mt-6 max-w-140"><Counter label="Sleep" sub="hours a night" value={a.sleepH} min={4} max={11} step={0.5} unit=" h" onChange={(sleepH) => set({ sleepH })} /></div>
      </>
    ),
  },
  {
    stage: 1, title: 'How long have you been training?', sub: 'So the first weeks are hard enough, not too hard.', check: checks.experience,
    body: (a, set) => (
      <Tiles text isOn={(v) => a.experience === Number(v)} onPick={(v) => set({ experience: Number(v) as Answers['experience'] })} options={[
        { value: '0', title: 'Never', sub: 'Or not for years' }, { value: '1', title: 'Less than a year', sub: 'I know the basics' },
        { value: '2', title: '1 to 3 years', sub: 'I train regularly' }, { value: '3', title: 'More than 3 years', sub: 'I know my numbers' },
      ]} />
    ),
  },
  {
    stage: 1, title: 'Where can you train?', sub: 'Away from the gym, the no-excuse program keeps you going with no equipment.', check: checks.place,
    body: (a, set) => (
      <PhotoCards isOn={(v) => a.place === v} onPick={(place) => set({ place })} options={[
        { value: 'full', title: 'Full gym', sub: 'Machines, cables, free weights', img: ph('p_gym') },
        { value: 'basic', title: 'Basic gym', sub: 'Dumbbells, a bench, a few machines', img: ph('p_basic') },
        { value: 'home', title: 'Home only', sub: 'No equipment: the no-excuse program', img: ph('p_home') },
      ]} />
    ),
  },
  {
    stage: 1, title: 'When can you train?', sub: 'Pick the days that really work for you. Missing a planned day costs more than planning fewer.', check: checks.days,
    body: (a, set) => (
      <>
        <Block label="Days"><DayPicker value={a.days} onChange={(days) => set({ days })} /></Block>
        <Block label="Time per session">
          <Segmented label="Time per session" value={a.sessionMin} onChange={(sessionMin) => set({ sessionMin })}
            options={[30, 45, 60, 75].map((m) => ({ value: m as Answers['sessionMin'], title: `${m} min` }))} />
        </Block>
        <p className="mt-4 text-[15px]" aria-live="polite">
          {a.days.length < 2 ? 'Choose at least 2 days.' : <><b className="font-bold">{a.days.length} sessions a week</b>, {a.sessionMin} minutes each.</>}
        </p>
      </>
    ),
  },
  {
    stage: 1, title: 'What do you want to grow first?', sub: 'Up to 3. They get 12+ sets a week; everything else stays at 3–5.',
    body: (a, set) => (
      <>
        <Tiles text isOn={(v) => a.priorities.includes(v)} onPick={(v) => (a.priorities.includes(v) || a.priorities.length < 3) && set({ priorities: flip(a.priorities, v) })} options={([
          ['chest', 'Chest'], ['back', 'Back'], ['shoulders', 'Shoulders'], ['arms', 'Arms'], ['glutes', 'Glutes'],
          ['quads', 'Front of thighs'], ['hams', 'Back of thighs'], ['calves', 'Calves'], ['abs', 'Abs'],
        ] as const).map(([value, title]) => ({ value, title }))} />
        <p className="mt-4 text-[15px]" aria-live="polite"><b className="font-bold">{a.priorities.length}/3</b> chosen. Not sure? Skip: we balance everything.</p>
      </>
    ),
  },
  {
    stage: 1, title: 'Any pain or injury?', sub: 'We replace exercises that load that area. You can skip this.',
    body: (a, set) => (
      <>
        <Tiles text none={{ label: 'No pain', on: a.noPain, onPick: () => set({ noPain: true, pain: [] }) }}
          isOn={(v) => a.pain.includes(v)} onPick={(v) => set({ pain: flip(a.pain, v), noPain: false })} options={([
            ['knee', 'Knees'], ['back', 'Lower back'], ['shoulder', 'Shoulders'], ['wrist', 'Wrists'], ['neck', 'Neck'], ['hip', 'Hips'],
          ] as const).map(([value, title]) => ({ value, title }))} />
        <Note title="Good to know">This is not medical advice. If something hurts during an exercise, stop and tell the coach in the app: the next sessions change.</Note>
      </>
    ),
  },
  {
    stage: 2, title: 'How many meals should we plan?', sub: 'Each one comes with exact grams for your targets. The rest of the day is up to you.',
    body: (a, set) => (
      <>
        <Segmented label="Meals per day" value={a.meals} onChange={(meals) => set({ meals })} options={[1, 2, 3].map((n) => ({ value: n as Answers['meals'], title: `${n} meal${n > 1 ? 's' : ''}` }))} />
        <div className="mt-4 grid max-w-140 grid-cols-3 gap-2.5">
          {([['Breakfast', 'oats', 3], ['Lunch', 'bowl', 2], ['Dinner', 'bolo', 1]] as const).map(([n, img, min]) => (
            <figure key={n} className={`m-0 transition-opacity ${a.meals >= min ? '' : 'opacity-25'}`}>
              <img src={ph(img)} alt="" className="aspect-square w-full object-cover" />
              <figcaption className="pt-1.5 text-[13px]">{n}</figcaption>
            </figure>
          ))}
        </div>
      </>
    ),
  },
  {
    stage: 2, title: 'How do you eat?', check: checks.diet,
    body: (a, set) => (
      <Tiles isOn={(v) => a.diet === v} onPick={(diet) => set({ diet, proteins: {} })} options={[
        { value: 'omnivore', title: 'Everything', img: ic('omni') }, { value: 'pescatarian', title: 'Pescatarian', sub: 'Fish, no meat', img: ic('pesc') },
        { value: 'vegetarian', title: 'Vegetarian', img: ic('veg') }, { value: 'vegan', title: 'Vegan', img: ic('vegan') }, { value: 'halal', title: 'Halal', img: ic('halal') },
      ]} />
    ),
  },
  {
    stage: 2, title: 'Anything to avoid?', sub: 'Allergies and intolerances. Skip if there is nothing.',
    body: (a, set) => (
      <>
        <Tiles none={{ label: 'Nothing', on: a.avoidNothing, onPick: () => set({ avoidNothing: true, avoid: [] }) }}
          isOn={(v) => a.avoid.includes(v)} onPick={(v) => set({ avoid: flip(a.avoid, v), avoidNothing: false })} options={([
            ['gluten', 'Gluten', 'gluten'], ['milk', 'Milk', 'milk'], ['eggs', 'Eggs', 'eggal'], ['fish', 'Fish', 'fishal'],
            ['shellfish', 'Shellfish', 'shell'], ['nuts', 'Tree nuts', 'nuts'], ['peanuts', 'Peanuts', 'peanuts'], ['pork', 'Pork', 'pork'],
          ] as const).map(([value, title, img]) => ({ value, title, img: ic(img) }))} />
        <Note title="Good to know" img={ic('none')}>Recipes with these ingredients are never planned for you. Always check the packet: products can change.</Note>
      </>
    ),
  },
  {
    stage: 2, title: 'Which proteins do you like?', sub: 'Protein is the base of every meal. Thumbs up what you like, thumbs down what you never want.',
    body: (a, set) => {
      const names: Record<string, string> = { beef: 'Beef', chicken: 'Chicken', fish: 'Fish', eggs: 'Eggs', tofu: 'Tofu', lentils: 'Lentils & beans' };
      return <ThumbGrid items={proteinsFor(a.diet).map((p) => ({ value: p, title: names[p]!, img: ic(p) }))} values={a.proteins}
        onChange={(k, v) => set({ proteins: { ...a.proteins, [k]: v } })} />;
    },
  },
  {
    stage: 2, title: 'What does your ideal dinner look like?', sub: 'We put the ones you like first.',
    body: (a, set) => (
      <div className="mt-7 grid grid-cols-2 gap-3.5 sm:grid-cols-[repeat(auto-fill,minmax(230px,1fr))]">
        {DINNERS.map((d) => {
          const v = a.dinners[d.value];
          return (
            <div key={d.value} className={`border bg-surface ${v === 1 ? 'border-ink' : 'border-line'}`}>
              <img src={d.img} alt="" className={`aspect-[16/10] w-full object-cover ${v === -1 ? 'opacity-35 grayscale' : ''}`} />
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-3">
                <b className="font-semibold">{d.title}</b>
                <UpDown label={d.title} value={v} onChange={(x) => set({ dinners: { ...a.dinners, [d.value]: x } })} />
              </div>
            </div>
          );
        })}
      </div>
    ),
  },
  {
    stage: 2, title: 'Flavours you love?',
    body: (a, set) => (
      <ThumbGrid values={a.flavours} onChange={(k, v) => set({ flavours: { ...a.flavours, [k]: v } })} items={([
        ['herbs', 'Fresh herbs'], ['spicy', 'Spicy'], ['cheesy', 'Cheesy'], ['smoky', 'Smoky'], ['sweet', 'A bit sweet'],
      ] as const).map(([value, title]) => ({ value, title, img: ic(value) }))} />
    ),
  },
  {
    stage: 2, title: 'How do you like to cook?', check: checks.cooking,
    body: (a, set) => (
      <>
        <Block label="Time per meal">
          <Segmented label="Time per meal" value={a.cookMin} onChange={(cookMin) => set({ cookMin })} options={[{ value: 15, title: '15 min' }, { value: 30, title: '30 min' }, { value: 45, title: '45 min+' }] as { value: Answers['cookMin']; title: string }[]} />
        </Block>
        <PhotoCards isOn={(v) => a.batchCook === (v === 'yes')} onPick={(v) => set({ batchCook: v === 'yes' })} options={[
          { value: 'yes', title: 'Cook once, eat twice', sub: "Dinner makes tomorrow's lunch. Fewer ingredients, smaller basket.", img: ph('prep') },
          { value: 'no', title: 'Fresh every day', sub: 'A different recipe every meal.', img: ph('shak') },
        ]} />
      </>
    ),
  },
  {
    stage: 2, title: 'Your weekly shopping', sub: 'We plan meals that share ingredients so the basket stays under your budget.', hero: ph('h_budget'), check: checks.shopping,
    body: (a, set) => (
      <>
        <div className="mt-6 max-w-140">
          <Counter label="Adults" sub="eating these meals" value={a.adults} min={1} max={6} step={1} onChange={(adults) => set({ adults })} />
          <Counter label="Children" sub="0 to 12 years" value={a.kids} min={0} max={6} step={1} onChange={(kids) => set({ kids })} />
        </div>
        <div className="mt-7 max-w-140">
          <span className="label">Budget per week</span>
          <div className="display mb-2.5 mt-1 text-[clamp(30px,4vw,44px)]">€{a.budget}</div>
          <input type="range" min={30} max={250} step={5} value={a.budget} aria-label="Budget per week in euros" onChange={(e) => set({ budget: Number(e.target.value) })} className="h-7 w-full accent-ink" />
          <div className="flex justify-between text-[13px] text-muted"><span>€30</span><span>€250</span></div>
        </div>
        <Block label="Where you shop">
          <Tiles text isOn={(v) => a.shop === v} onPick={(shop) => set({ shop })} options={[
            { value: 'drive', title: 'Carrefour Drive', sub: 'Claude fills the cart' }, { value: 'delivery', title: 'Home delivery', sub: 'Any supermarket' }, { value: 'self', title: 'I shop myself', sub: 'A shopping list' },
          ]} />
        </Block>
      </>
    ),
  },
  {
    stage: 3, title: 'Last thing: your health', sub: 'So the plan stays safe. Your answers are health data: they stay private and you can delete them at any time.', check: checks.health,
    body: (a, set) => (
      <>
        <Checkbox checked={a.adult} onChange={(adult) => set({ adult })}><b className="font-semibold">I am 18 or older</b></Checkbox>
        <Block label="Any medical condition? (diabetes, heart, pregnancy…)">
          <Pills label="Medical condition" value={a.medical} onChange={(medical) => set({ medical })} options={[{ value: 'no', title: 'No' }, { value: 'yes', title: 'Yes' }]} />
          {a.medical === 'yes' && <p className="mt-2.5 text-sm text-muted">Check with your doctor before changing how you eat or train. The plan stays gentle.</p>}
        </Block>
        <Block label="Have you ever had an eating disorder?">
          <Pills label="Eating disorder" value={a.ed} onChange={(ed) => set({ ed })} options={[{ value: 'no', title: 'No' }, { value: 'yes', title: 'Yes' }, { value: 'skip', title: 'Prefer not to say' }]} />
          {a.ed === 'yes' && (
            <div className="mt-2.5">
              <p className="text-sm text-muted">Thank you for telling us. Stepzero is not medical advice and not a treatment: the program is the same for everyone, with calories, weight and the fat-loss phase. If food or weight is hard for you right now, please talk to a doctor or another professional before you start.</p>
              <Checkbox checked={a.edAck} onChange={(edAck) => set({ edAck })}>I understand, and I choose to follow the program.</Checkbox>
            </div>
          )}
        </Block>
        <div className="mt-5">
          <Checkbox checked={a.consent} onChange={(consent) => set({ consent })}>
            I agree that Stepzero uses my health data (weight, steps, answers above) to build my plan. <span className="text-muted">Required by the GDPR (art. 9).</span>
          </Checkbox>
          <Checkbox checked={a.terms} onChange={(terms) => set({ terms })}>
            I accept the <Link to="/terms" target="_blank" className="underline">Terms of Service</Link> and the <Link to="/privacy" target="_blank" className="underline">Privacy Policy</Link>. Stepzero is not medical advice.
          </Checkbox>
        </div>
      </>
    ),
  },
];

const DINNERS: Option<'pasta' | 'bowl' | 'skillet' | 'tray' | 'curry' | 'stew' | 'eggs' | 'salad'>[] = [
  { value: 'pasta', title: 'Pasta', img: ph('bolo') }, { value: 'bowl', title: 'Bowls', img: ph('bowl') }, { value: 'skillet', title: 'Skillets', img: ph('fajita') },
  { value: 'tray', title: 'Traybakes', img: ph('salmon') }, { value: 'curry', title: 'Curries & dals', img: ph('dal') }, { value: 'stew', title: 'Chilis & stews', img: ph('chili') },
  { value: 'eggs', title: 'Egg dishes', img: ph('shak') }, { value: 'salad', title: 'Big salads', img: ph('salad') },
];

function Checkbox({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex max-w-160 cursor-pointer items-start gap-3 border-b border-line py-3.5">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 size-5.5 flex-none accent-ink" />
      <span>{children}</span>
    </label>
  );
}
