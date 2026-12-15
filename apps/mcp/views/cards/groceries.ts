// Owned by claude (Goal 4). Stepzero × Carrefour: the weekly supply run. Step 1, in Stepzero: review the week's list and
// untick what is already at home. Step 2, Carrefour: Claude hands the reviewed list to the Carrefour connector, which
// owns the store, live prices, stock, the basket and the checkout. This card never adds to a cart and never pays.
import type { Aisle, GroceriesCard } from '../../src/apps/types';
import { TILE, error, esc, head, px, receipt, shortDay, type CardView } from '../ui';
import basket from '../assets/kitchen/basket.png?inline';
import produce from '../assets/grocery/produce.png?inline';
import meatFish from '../assets/grocery/meat-fish.png?inline';
import dairyEggs from '../assets/grocery/dairy-eggs.png?inline';
import dryGoods from '../assets/grocery/dry-goods.png?inline';
import frozen from '../assets/grocery/frozen.png?inline';
import spicesOils from '../assets/grocery/spices-oils.png?inline';

const AISLE: Record<Aisle, { name: string; icon: string }> = {
  produce: { name: 'Fruit and vegetables', icon: produce }, 'meat-fish': { name: 'Meat, fish and proteins', icon: meatFish }, 'dairy-eggs': { name: 'Dairy and eggs', icon: dairyEggs },
  'dry-goods': { name: 'Dry goods and tins', icon: dryGoods }, frozen: { name: 'Frozen', icon: frozen }, 'spices-oils': { name: 'Spices, oils and sauces', icon: spicesOils },
};
const ORDER: Aisle[] = ['produce', 'meat-fish', 'dairy-eggs', 'dry-goods', 'frozen', 'spices-oils'];
const eur = (n: number) => `€${n.toFixed(2)}`;
type Line = GroceriesCard['list']['items'][number];
const key = (l: Line) => l.ean ?? l.name;
// the grams are what the recipes need: another store or pack size is counted again from them
const lineText = (l: Line) => `- ${l.name}: need ${l.grams} g → ${l.packs} × ${l.packaging ?? `${l.packG} g`} (${l.packG} g each)${l.ean ? ` [EAN ${l.ean}]` : ''}`;

function split(c: GroceriesCard, off: Record<string, boolean> | undefined) {
  const buy = c.list.items.filter((l) => !off?.[key(l)]), home = c.list.items.filter((l) => off?.[key(l)]);
  return { buy, home };
}
const endOfWeek = (monday: string) => { const d = new Date(`${monday}T12:00:00`); d.setDate(d.getDate() + 6); return d.toISOString().slice(0, 10); };

export const groceries: CardView<GroceriesCard> = {
  view(c, k) {
    const l = c.list;
    const top = (right = '') => head({ accent: 'supply', tile: TILE.disney, glyph: px(basket, 25, 25, 1), kicker: `Supply run · ${shortDay(l.weekStart)} to ${shortDay(endOfWeek(l.weekStart))}`, title: 'Stepzero × Carrefour', back: k.backTitle ?? undefined, right });
    if (!c.planned) {
      return `${top()}<div class="empty"><p>No meals are planned for this week yet, so there is nothing to buy.</p><button type="button" class="primary" data-a="plan">Plan my week with Claude</button></div><div class="foot">${error(k.ui.error)}</div>`;
    }
    const { buy, home } = split(c, k.ui.off);
    const sum = buy.reduce((s, x) => s + x.estEur, 0);
    return `
      ${top(`<p class="count"><b class="num">${eur(l.totalEur)}</b> est.</p><p class="date">of your ${eur(l.budgetEur)} budget</p>`)}
      <section aria-labelledby="s1">
        <h2 class="step" id="s1"><span class="step-n">1</span> Review in Stepzero</h2>
        <p class="hint">${l.items.length} products for this week's meals, ${l.people} portion${l.people === 1 ? '' : 's'} a meal. Untick what you already have.</p>
        ${ORDER.filter((a) => l.items.some((i) => i.aisle === a)).map((a) => `
          <h3 class="aisle">${px(AISLE[a].icon, 16, 16, 1)} ${AISLE[a].name}</h3>
          <ul class="list">${l.items.filter((i) => i.aisle === a).map((i) => {
            const on = !k.ui.off?.[key(i)];
            return `<li class="${on ? '' : 'off'}"><label class="check"><input type="checkbox" id="buy-${esc(key(i))}" data-c="toggle" data-key="${esc(key(i))}" ${on ? 'checked' : ''} />
              <span><b>${esc(i.name)}</b><small>${i.packs} × ${esc(i.packaging ?? `${i.packG} g`)}${on ? '' : ' · already at home'}</small></span></label><span class="num">${eur(i.estEur)}</span></li>`;
          }).join('')}</ul>`).join('')}
        <p class="total" aria-live="polite"><b>${buy.length} to buy</b> · estimated <b class="num">${eur(sum)}</b>${home.length ? ` · at home: ${home.map((x) => esc(x.name)).join(', ')}` : ''}</p>
        <p class="hint">Estimates from your plan, not Carrefour's live prices.</p>
      </section>
      <section class="handoff" aria-labelledby="s2">
        <h2 class="step" id="s2"><span class="step-n">2</span> Hand off to Carrefour</h2>
        <p>Claude passes this list to the Carrefour connector. Carrefour sets the store, live prices and stock. You review the basket and pay on Carrefour: nothing is ordered from this card.</p>
        <div class="actions"><button type="button" class="primary" id="carrefour" data-a="carrefour" ${buy.length && !k.ui.busy ? '' : 'disabled'}>Continue with Carrefour</button>
        <button type="button" id="copy" data-a="copy" ${buy.length ? '' : 'disabled'}>Copy the list</button></div>
        ${k.ui.copyText ? `<label class="copybox"><span class="hint">Copying is blocked here. Select the list and copy it:</span><textarea id="copy-text" readonly rows="6">${esc(k.ui.copyText)}</textarea></label>` : ''}
      </section>
      <div class="foot">${receipt(k.ui.receipt, 'ack')}${error(k.ui.error)}</div>`;
  },

  async act(c, k, action, el) {
    k.ui.error = '';
    const l = c.list;
    if (action === 'plan') { if (!(await k.ask('Plan my Stepzero meals for this week.'))) { k.ui.error = 'Could not send that to Claude. Ask in the chat: "Plan my meals for this week."'; k.render(); } return; }
    if (action === 'toggle') { (k.ui.off ??= {})[el.dataset.key!] = !(el as HTMLInputElement).checked; k.ui.receipt = null; k.render(); return; }
    const { buy, home } = split(c, k.ui.off);
    const list = buy.map(lineText).join('\n');
    if (action === 'copy') {
      try { await navigator.clipboard.writeText(list); k.ui.copyText = ''; k.ui.receipt = { text: `Copied ${buy.length} lines.`, fresh: false }; }
      catch { k.ui.copyText = list; }
      k.render();
      if (k.ui.copyText) (document.getElementById('copy-text') as HTMLTextAreaElement | null)?.select();
      return;
    }
    if (action === 'carrefour') {
      k.ui.busy = true; k.render();
      const sent = await k.ask([
        `Do my Carrefour shop for my Stepzero meals, week of ${l.weekStart}. I reviewed the list in the Stepzero card. To buy:`,
        list,
        home.length ? `I already have: ${home.map((x) => x.name).join(', ')}.` : '',
        `First get Stepzero's prepare_grocery_handoff${home.length ? ` (exclude what I already have)` : ''} and follow its steps with the Carrefour connector${l.store ? ` (my usual store: ${l.store})` : ''}: confirm the store and Drive or delivery with me, find each product at that store and count the packs from the grams needed, show me the table, and fill the cart in one go only when I say yes. Don't use Carrefour's multi-product list: it fills the cart at quantity 1 straight away. I will pay on Carrefour myself.`,
      ].filter(Boolean).join('\n'));
      k.ui.busy = false;
      if (sent) k.ui.receipt = { text: 'Sent to the conversation. Nothing is in a basket yet: Claude continues with Carrefour.', fresh: false };
      else { k.ui.error = 'Could not send that to Claude. Copy the list and ask in the chat: "Add this to my Carrefour basket."'; }
      k.render();
    }
  },
};
