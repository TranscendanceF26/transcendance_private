// Owned by claude (Goal 4). Stepzero × Carrefour: the weekly supply run. Stepzero knows what the week's meals need
// (products, packs, estimated prices from the plan); Carrefour's own connector, called by Claude, owns the store, live
// prices, stock, the cart and the checkout. This side never adds to a cart and never pays.
import { registerAppTool } from '@modelcontextprotocol/ext-apps/server';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { isoDate, type ShoppingList } from '@stepzero/contracts';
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
const line = (l: Line) => `${l.packs} x ${l.name}${l.packaging ? ` (${l.packaging})` : ''}${l.ean ? ` [EAN ${l.ean}]` : ''}`;
/** The list as plain text: to copy, or for Claude to hand to the Carrefour connector. No calories, weight or coach notes. */
export const listText = (items: Line[]) => items.map((l) => `- ${line(l)}`).join('\n');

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
        "Shows the groceries for the user's planned week of meals as the Stepzero × Carrefour card: products with EAN, packaging, packs to buy and estimated price, against their budget. The user can untick what they already have. Use it for \"what do I need to buy this week?\", \"order my weekly meal plan\", \"do my Carrefour shop\". It only reads: nothing is added to a cart.",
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
        "The reviewed grocery list, ready for the Carrefour connector: the week's products minus what the user already has (exclude: names or EANs). It adds nothing to a cart. Then, with the Carrefour connector if it is connected: confirm the store and Drive or delivery with the user, match each line (EAN first), show what matched, what is out of stock and Carrefour's total, and add to the cart only once the user agrees. Never substitute silently, never pay: the user finishes on Carrefour with the link Carrefour returns. Without the Carrefour connector, give the user this list to copy.",
      inputSchema: { weekStart: week, exclude: z.array(z.string().max(80)).max(60).default([]).describe('What the user already has: product names or EANs.') },
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    ({ weekStart, exclude }) => safe(async () => {
      const c = await load(weekStart);
      if (!c.planned) return say(groceriesText(c));
      const { buy, skipped, unknown } = keep(c.list.items, exclude);
      return say([
        `Reviewed Stepzero list for the week of ${c.list.weekStart} (${buy.length} products to buy${c.list.store ? `, usual store: ${c.list.store}` : ''}):`,
        listText(buy),
        skipped.length ? `Already at home, not to buy: ${skipped.map((l) => l.name).join(', ')}.` : '',
        unknown.length ? `Not on the list (nothing removed for): ${unknown.join(', ')}.` : '',
        'Next: use the Carrefour connector to match these lines and prepare the basket, after the user confirms the store and the cart step. This is a handoff, not an order: the user reviews and pays on Carrefour.',
      ].filter(Boolean).join('\n'));
    }),
  );
}
