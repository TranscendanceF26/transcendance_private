// Owned by claude (Goal 4). Stepzero × Carrefour: the weekly supply run. Stepzero knows what the week's meals need
// (products, packs, estimated prices from the plan); Carrefour's own connector, called by Claude, owns the store, live
// prices, stock, the cart and the checkout. This side never adds to a cart and never pays.
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { isoDate, type MealBrief, type ShoppingList } from '@stepzero/contracts';
import { z } from 'zod';
import { api } from '../api.js';
import { opens, safe, say, show } from './kit.js';
import type { Aisle, GroceriesCard } from './types.js';

type Line = ShoppingList['items'][number];

// Where a product sits in the shop, for the card's headings only (the plan has no aisle). First match wins.
const AISLES: [Aisle, RegExp][] = [
  ['frozen', /\bfrozen\b/],
  ['spices-oils', /\b(oil|vinegar|spice|salt|pepper|paprika|cumin|curry (powder|paste)|pesto|sauce|stock|mustard|honey|herbs?|oregano|basil|garlic powder|soy)\b/],
  ['dairy-eggs', /\b(eggs?|milk|yog(h)?urt|cheese|feta|mozzarella|parmesan|butter|cream|skyr|quark|cottage)\b/],
  ['meat-fish', /\b(chicken|beef|pork|turkey|ham|steak|mince|lamb|bacon|sausage|salmon|tuna|cod|fish|prawns?|shrimps?|mackerel|sardines?|tofu|tempeh|seitan)\b/],
  ['dry-goods', /\b(rice|pasta|spaghetti|penne|noodles|couscous|quinoa|oats|flour|bread|wraps?|tortillas?|lentils|chickpeas|beans|crushed tomatoes|passata|coconut milk|nuts|almonds|peanut|cereal|bulgur|tinned|canned)\b/],
];
export function aisleOf(name: string): Aisle {
  const n = name.toLowerCase();
  if (/\b(green|runner|broad) beans\b/.test(n) && !/\bfrozen\b/.test(n)) return 'produce';
  if (/\b(coconut|soy|oat|almond) (milk|cream)\b/.test(n)) return 'dry-goods';
  for (const [aisle, re] of AISLES) if (re.test(n)) return aisle;
  return 'produce';
}

const key = (l: Line) => l.ean ?? l.name;
/** The lines the user still needs, after what they said they already have (EANs or names, any case). */
export function keep(items: Line[], exclude: string[]): { buy: Line[]; skipped: Line[]; unknown: string[] } {
  const ex = exclude.map((x) => x.trim().toLowerCase()).filter(Boolean);
  const hit = (l: Line) => ex.find((x) => x === l.ean || l.name.toLowerCase() === x || l.name.toLowerCase().includes(x));
  const skipped = items.filter((l) => hit(l));
  return { buy: items.filter((l) => !hit(l)), skipped, unknown: ex.filter((x) => !items.some((l) => x === l.ean || l.name.toLowerCase().includes(x))) };
}
/** A line as the handoff gives it: what the recipes need (grams), the plan's own product that covers it, and its estimated
 * price. Carrefour's searches show their results to the user only, so this is the table Claude works from. */
const line = (l: Line) => `${l.name}: need ${l.grams} g → ${l.packs} × ${l.packaging ?? `${l.packG} g`} (${l.packG} g each)${l.ean ? ` [EAN ${l.ean}]` : ' [no EAN]'}, about ${l.estEur.toFixed(2)} EUR`;
/** The list as plain text: to copy, or for Claude to hand to the Carrefour connector. No calories, weight or coach notes. */
export const listText = (items: Line[]) => items.map((l) => `- ${line(l)}`).join('\n');

/** Packs of a pack size that cover what is needed (never fewer than 1). */
export const packsFor = (neededG: number, packG: number) => Math.max(1, Math.ceil(neededG / Math.max(1, packG)));

/** What the diet and allergies forbid, for choosing a replacement at the store. */
export function dietRules(diet: MealBrief['diet'], allergens: string[]): string {
  const d: Record<MealBrief['diet'], string> = {
    omnivore: '',
    pescatarian: 'Pescatarian: no meat or poultry (fish is fine).',
    vegetarian: 'Vegetarian: no meat, poultry or fish.',
    vegan: 'Vegan: no animal product at all (meat, fish, eggs, dairy, honey).',
    halal: 'Halal: meat and poultry must be labelled halal; no pork, no alcohol in ingredients.',
  };
  return [d[diet], allergens.length ? `Allergies: nothing containing ${allergens.join(', ')}.` : ''].filter(Boolean).join(' ');
}

/**
 * How Claude fills a Carrefour cart with the right quantities. Tested in the Claude app: Carrefour's search_products shows
 * its results to the user only (Claude never sees an EAN, a price or a pack size from it), so Claude works from the Stepzero
 * list and adds its EANs. search_multiple_products writes every line to the cart at quantity 1 as soon as its widget opens:
 * it must not be used for this list. add_to_cart takes {gtin, quantity}.
 */
export const CARREFOUR_STEPS = [
  'How to fill the Carrefour cart (Carrefour connector). Its product searches show their results to the user only: you never see an EAN, a price or a pack size from them, so work from this Stepzero list.',
  '1. Confirm Drive or delivery and the store with the user (set_pickup_mode, then search_store and set_store, or auto_select_delivery_location for delivery).',
  '2. Do NOT use search_multiple_products for this list: its widget puts every line in the cart at quantity 1 as soon as it opens, before the user agrees.',
  '3. Show the user one table from this list before writing anything: each line, the grams the recipes need, the product, its pack, the packs to buy and the estimated price (Stepzero\'s estimates, not the store\'s live prices). Ask for their yes.',
  '4. After the yes, ONE add_to_cart call with every line that has an EAN, as {gtin, quantity}: the gtin is the line\'s EAN, the quantity its packs. Then tell them which lines were rejected (rejected_gtins) or unavailable (unavailable_products), the estimated_total, and give cart_in_carrefour_link.',
  '5. For each rejected line and each line with no EAN, run search_products with a short French product name (e.g. "pois chiches", "tofu ferme") so the user picks a replacement in the widget with its Ajouter button, in the same form (fresh, frozen, tinned) and within the diet and allergies given above, if any. Tell them how many grams that line needs. Do not choose for them: you cannot see those results.',
  'Never pay, never pick a paid substitute for them: they finish on Carrefour.fr. You cannot read the cart\'s lines afterwards: if they change quantities on Carrefour.fr, the table is what they check against.',
].join('\n');

/** The list in words, for the handoff when nothing is planned. */
export function groceriesText(c: GroceriesCard): string {
  const l = c.list;
  if (!c.planned) return `No meals are planned for the week of ${l.weekStart}, so there is no grocery list yet. Plan the week first (get_meal_brief, then set_week_meal_plan).`;
  return [
    `Groceries for the week of ${l.weekStart}, ${l.people} portion${l.people === 1 ? '' : 's'} per meal: ${l.items.length} products, estimated ${l.totalEur.toFixed(2)} EUR of a ${l.budgetEur} EUR budget${l.store ? `, store: ${l.store}` : ''}.`,
    listText(l.items),
    'Prices are the plan\'s estimates, not Carrefour\'s live prices. Ask what the user already has, then call prepare_grocery_handoff. Nothing here is ordered or paid.',
  ].join('\n');
}

async function load(weekStart: string | undefined): Promise<GroceriesCard> {
  const l = await api<ShoppingList>(`/plan/shopping-list${weekStart ? `?week=${weekStart}` : ''}`);
  return { card: 'groceries', planned: l.items.length > 0, list: { ...l, items: l.items.map((i) => ({ ...i, aisle: aisleOf(i.name) })) } };
}

export function registerGroceries(server: McpServer) {
  const week = isoDate.optional().describe('Any day of the week (YYYY-MM-DD). Default: this week.');

  registerAppTool(
    server,
    'get_shopping_list',
    {
      title: 'Weekly supply run',
      description:
        "Shows the groceries for the user's planned week of meals as the Stepzero × Carrefour card: products with EAN, packaging, the grams the recipes need, packs to buy and estimated price, against their budget. The user can untick what they already have. Use it for \"what do I need to buy this week?\", \"order my weekly meal plan\", \"do my Carrefour shop\". It only reads: nothing is added to a cart. To shop at Carrefour, call prepare_grocery_handoff next: it gives the steps that get the quantities right.",
      inputSchema: { weekStart: week },
      annotations: { readOnlyHint: true, openWorldHint: false },
      _meta: opens,
    },
    ({ weekStart }) => safe(async () => {
      const c = await load(weekStart);
      // the text stays the list as JSON, as this tool always answered (clients and the CI connector check parse it)
      const { items, ...rest } = c.list;
      return show(c, JSON.stringify({ ...rest, items: items.map(({ aisle: _a, ...i }) => i) }));
    }),
  );

  server.registerTool(
    'prepare_grocery_handoff',
    {
      title: 'Grocery handoff',
      description:
        "The reviewed grocery list, ready for the Carrefour connector: the week's products minus what the user already has (exclude: names or EANs), with the grams each line needs, the user's diet and allergies, and the steps to fill the Carrefour cart with the right quantities. Call it before any Carrefour search, and follow its steps. It adds nothing to a cart. Without the Carrefour connector, give the user this list to copy.",
      inputSchema: { weekStart: week, exclude: z.array(z.string().max(80)).max(60).default([]).describe('What the user already has: product names or EANs.') },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ weekStart, exclude }) => safe(async () => {
      const c = await load(weekStart);
      if (!c.planned) return say(groceriesText(c));
      const { buy, skipped, unknown } = keep(c.list.items, exclude);
      const brief = await api<MealBrief>(`/plan/meal-brief${weekStart ? `?week=${weekStart}` : ''}`);
      const rules = dietRules(brief.diet, brief.allergens);
      return say([
        `Reviewed Stepzero list for the week of ${c.list.weekStart} (${buy.length} products to buy${c.list.store ? `, usual store: ${c.list.store}` : ''}). The grams are what the recipes need:`,
        listText(buy),
        skipped.length ? `Already at home, not to buy: ${skipped.map((l) => l.name).join(', ')}.` : '',
        unknown.length ? `Not on the list (nothing removed for): ${unknown.join(', ')}.` : '',
        rules ? `Diet and allergies for any replacement: ${rules}` : '',
        CARREFOUR_STEPS,
      ].filter(Boolean).join('\n'));
    }),
  );
}
