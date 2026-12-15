// Owned by claude (Goal 4). The pieces every Quest Kit card is made of: the frame (frieze, glyph, title), a status row,
// the receipt after a save, an inline error, and the pixel sprites. Pixel art is only ever an image: text stays text.
import type { App } from '@modelcontextprotocol/ext-apps';
import type { KitCard, WorldId } from '../src/apps/types';

import wPre from './assets/worlds/pre-prep.png?inline';
import wGrind from './assets/worlds/the-grind.png?inline';
import wReverse from './assets/worlds/reverse-diet.png?inline';
import wZero from './assets/worlds/step-zero.png?inline';
import wBulk from './assets/worlds/lean-bulk.png?inline';
import wReset from './assets/worlds/reset.png?inline';
import wDisney from './assets/worlds/disneyland.png?inline';
import wKitchen from './assets/worlds/kitchen.png?inline';
import tPre from './assets/tiles/stone-moss-32.png?inline';
import tGrind from './assets/tiles/dark-rock-32.png?inline';
import tReverse from './assets/tiles/reverse-diet-slate.png?inline';
import tZero from './assets/tiles/step-zero-still-water-64.png?inline';
import tBulk from './assets/tiles/lean-bulk-bronze-stone.png?inline';
import tReset from './assets/tiles/reset-sandstone-32.png?inline';
import tDisney from './assets/tiles/disneyland-golden-stone-32.png?inline';
import tWood from './assets/kitchen/wall-wood-64.png?inline';
import pPast from './assets/phase/past.png?inline';
import pCurrent from './assets/phase/current.png?inline';
import pUpcoming from './assets/phase/upcoming.png?inline';
import saveAck from './assets/anim/save-ack.png?inline';
import saveSteady from './assets/anim/save-steady.png?inline';

export const WORLD_GLYPH: Record<WorldId | 'kitchen', string> = { preprep: wPre, grind: wGrind, reverse: wReverse, stepzero: wZero, leanbulk: wBulk, reset: wReset, disney: wDisney, kitchen: wKitchen };
export const TILE: Record<WorldId | 'kitchen', string> = { preprep: tPre, grind: tGrind, reverse: tReverse, stepzero: tZero, leanbulk: tBulk, reset: tReset, disney: tDisney, kitchen: tWood };
export const PHASE_MARK = { past: pPast, current: pCurrent, upcoming: pUpcoming };

export const fmt = (n: number) => n.toLocaleString('en-GB');
export const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const noon = (iso: string) => new Date(`${iso}T12:00:00`);
export const dayLabel = (iso: string) => (iso ? noon(iso).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : '');
export const shortDay = (iso: string) => (iso ? noon(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : '');
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

/** A pixel image at a whole-number scale (hard pixels). Decorative unless `alt` is given. */
export const px = (src: string, w: number, h: number, scale = 2, alt = '') =>
  `<img class="px" src="${src}" width="${w * scale}" height="${h * scale}" alt="${esc(alt)}"${alt ? '' : ' aria-hidden="true"'} />`;
/** One cel of a horizontal atlas of 32 × 48 frames. */
export const cel = (src: string, frames: number, frame = 0, scale = 2, id = '') =>
  `<span class="cel"${id ? ` id="${id}"` : ''} aria-hidden="true" style="width:${32 * scale}px;height:${48 * scale}px;background-image:url(${src});background-size:${frames * 32 * scale}px ${48 * scale}px;background-position:-${frame * 32 * scale}px 0"></span>`;

export interface Head { accent: WorldId | 'kitchen' | 'crew' | 'supply'; tile: string; glyph: string; kicker: string; title: string; right?: string; back?: string; art?: string }
/** The frame's header: a thin frieze of the place, its glyph, where we are, the title. */
export function head(h: Head): string {
  return `
    <header class="head">
      <div class="frieze" style="background-image:url(${h.tile})" aria-hidden="true"></div>
      ${h.back ? `<button type="button" class="back" data-a="back">‹ ${esc(h.back)}</button>` : ''}
      <div class="head-row">
        <span class="socket">${h.glyph}</span>
        <div class="head-text"><p class="kicker">${esc(h.kicker)}</p><h1 tabindex="-1">${esc(h.title)}</h1></div>
        ${h.art ? `<span class="art">${h.art}</span>` : ''}
        ${h.right ? `<div class="head-right">${h.right}</div>` : ''}
      </div>
    </header>`;
}

const MARK: Record<string, string> = { Done: '✓', Cooked: '✓', 'Rest day': '◦', 'Not logged': '–', 'Not cooked': '–', Skipped: '×', Planned: '–', Missed: '×', Draft: '✎' };
/** A status word in a square pill: the word carries the state, the mark and the colour only repeat it. */
export const pill = (state: string, good = false) => `<span class="pill${good ? ' good' : ''}"><span aria-hidden="true">${MARK[state] ?? '·'}</span> ${esc(state)}</span>`;

export interface Receipt { text: string; fresh: boolean }
/** "Saved" after the service confirmed a write. The little clip plays once, for a new success only (see play()). */
export const receipt = (r: Receipt | undefined, id: string) =>
  r ? `<p class="receipt" role="status"><span class="ack" id="${id}" data-fresh="${r.fresh ? 1 : 0}" style="background-image:url(${r.fresh ? saveAck : saveSteady});${r.fresh ? '' : 'background-size:16px 16px'}" aria-hidden="true"></span>${esc(r.text)}</p>` : '';
export const error = (text: string | undefined) => (text ? `<p class="err" role="alert"><span aria-hidden="true">!</span> ${esc(text)}</p>` : '');

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.hidden;
let busy = false; // one decorative movement at a time
/** Plays a strip once by moving the background, then holds the last cel. Static when motion is reduced or the card is hidden. */
export function play(el: HTMLElement | null, cellW: number, durations: number[]) {
  if (!el) return;
  const last = durations.length - 1;
  const show = (i: number) => { el.style.backgroundPosition = `-${i * cellW}px 0`; };
  if (still() || busy) return show(last);
  busy = true;
  let i = 0;
  const step = () => {
    show(i);
    if (i === last) { busy = false; return; }
    setTimeout(() => { i += 1; step(); }, durations[i]);
  };
  step();
}
/** After a render: start the save clip of a fresh receipt (once). */
export function playReceipts(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('.ack[data-fresh="1"]').forEach((el) => { el.dataset.fresh = '0'; play(el, 16, [70, 70, 90, 110]); });
}

export interface Result { ok: boolean; text: string; card?: KitCard }
/** What a card needs from the shell. */
export interface Kit {
  app: App;
  /** Free state of the card on screen (drafts, open rows, receipts). Survives re-renders, not navigation. */
  ui: Record<string, any>;
  render(): void;
  /** Calls one of our server tools. Never throws: a failure is `ok: false` with a sentence to show. */
  call(name: string, args?: Record<string, unknown>): Promise<Result>;
  /** Replaces the card on screen (after a write that returned the new state). */
  show(card: KitCard): void;
  /** Opens another card on top (Today's quests → a recipe); Back returns. */
  push(card: KitCard): void;
  /** Hands the conversation back to Claude, as the user. */
  ask(text: string): Promise<boolean>;
  /** Tells Claude what happened in the card, without a message. No health numbers. */
  tell(text: string): void;
  link(url: string): void;
  canExpand: boolean; expanded: boolean; expand(): void;
  backTitle: string | null;
}
export interface CardView<C extends KitCard = KitCard> {
  view(c: C, k: Kit): string;
  /** A click on [data-a], a submit of form[data-a], or a change on [data-c]. */
  act?(c: C, k: Kit, action: string, el: HTMLElement): void | Promise<void>;
  /** After each render (start a clip, attach a video handler). */
  after?(c: C, k: Kit, root: HTMLElement): void;
  /** The card left the screen: stop timers. */
  leave?(k: Kit): void;
}
