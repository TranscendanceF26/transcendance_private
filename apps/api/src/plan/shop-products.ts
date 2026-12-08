// Owned by plan. Turns the products the user's Claude found in the Carrefour MCP into engine ingredients.
// Carrefour gives an EAN, a name, a packaging text and a price, but no nutrition: the nutrition comes from Open Food
// Facts by EAN, else from the pack as read by Claude (only if it is plausible). Diet, allergies and dislikes are
// checked here, so a plan can't sneak in a product the user doesn't eat.
import { Injectable } from '@nestjs/common';
import type { WeekMealPlanInput } from '@stepzero/contracts';
import { fitsDiet, nutritionProblem, offDietConflict, parsePackG, type Animal, type FoodPrefs, type Ingredient, type Nutrition } from '@stepzero/engine';
import { PrismaService } from '../platform/prisma.service';
import type { Ingredient as IngredientRow } from '../generated/prisma/client';
import { OpenFoodFacts } from './open-food-facts';

type ShopProduct = WeekMealPlanInput['products'][number];
export interface Problem { ean?: string; recipe?: string; reason: string }

/** A database row as the engine's Ingredient. */
export function toIngredient(i: IngredientRow): Ingredient {
  return {
    id: i.id, name: i.name, label: i.label, noun: i.noun ?? undefined, kind: i.kind as Ingredient['kind'], animal: (i.animal ?? undefined) as Animal | undefined,
    allergens: i.allergens, kcal: Number(i.kcal), proteinG: Number(i.proteinG), fatG: Number(i.fatG), carbsG: Number(i.carbsG),
    ...(i.fibreG !== null ? { fibreG: Number(i.fibreG) } : {}), packG: i.packG, packEur: Number(i.packEur), pantry: i.pantry, cook: i.cook ?? undefined,
    ...(i.ean ? { ean: i.ean } : {}), ...(i.brand ? { brand: i.brand } : {}), ...(i.packaging ? { packaging: i.packaging } : {}),
    nutritionSource: i.nutritionSource as Ingredient['nutritionSource'],
  };
}

/** The user doesn't want it: a disliked id ("tofu") or word found in the product's name. */
export const disliked = (i: Pick<Ingredient, 'id' | 'name'>, dislikes: string[]) =>
  dislikes.some((d) => d && (i.id === d || i.name.toLowerCase().includes(d.toLowerCase())));

@Injectable()
export class ShopProducts {
  constructor(private readonly db: PrismaService, private readonly off: OpenFoodFacts) {}

  /**
   * Checks every product and stores the good ones (the products table caches Open Food Facts).
   * Returns them by EAN, and a problem with what to do for each product that can't be used.
   */
  async resolve(products: ShopProduct[], prefs: FoodPrefs, kinds: Record<string, Ingredient['kind']>): Promise<{ byEan: Record<string, Ingredient>; problems: Problem[] }> {
    const byEan: Record<string, Ingredient> = {}, problems: Problem[] = [];
    for (const p of products) {
      const r = await this.one(p, prefs, kinds[p.ean] ?? 'veg');
      if ('reason' in r) problems.push({ ean: p.ean, reason: r.reason });
      else byEan[p.ean] = r;
    }
    return { byEan, problems };
  }

  private async one(p: ShopProduct, prefs: FoodPrefs, kind: Ingredient['kind']): Promise<Ingredient | { reason: string }> {
    const packG = p.packG ?? parsePackG(p.packaging);
    if (!packG) return { reason: `"${p.packaging}" gives no weight for ${p.name}: send packG (grams in one pack).` };
    const known = await this.db.ingredient.findUnique({ where: { ean: p.ean } });
    let row: IngredientRow;
    if (known) {
      // Already checked once: only the shop's price and packaging can have changed.
      row = await this.db.ingredient.update({ where: { id: known.id }, data: { packEur: p.priceEur, packaging: p.packaging, packG, priceAt: new Date() } });
    } else {
      const facts = await this.off.facts(p.ean);
      let nutrition: Nutrition | null = facts?.nutrition ?? null, source = 'openfoodfacts';
      if (!nutrition) {
        if (!p.nutrition) return { reason: `${p.name}: ${facts?.problem ?? 'not on Open Food Facts'}. Read the nutrition per 100 g on the product page or pack and send it as nutrition, or pick another product.` };
        const bad = nutritionProblem(p.nutrition);
        if (bad) return { reason: `${p.name}: the nutrition sent looks wrong (${bad}). Check it is per 100 g, or pick another product.` };
        nutrition = p.nutrition;
        source = 'claude';
      }
      if (facts) {
        const conflict = offDietConflict(p.animal ?? undefined, facts, prefs.diet);
        if (conflict) return { reason: `${p.name}: ${conflict}, so it doesn't fit a ${prefs.diet} diet.` };
      }
      row = await this.db.ingredient.create({ data: {
        id: `ean:${p.ean}`, ean: p.ean, name: p.name, label: p.name.toLowerCase(), kind: kind ?? 'veg', animal: p.animal,
        allergens: [...new Set([...(p.allergens ?? []), ...(facts?.allergens ?? [])])],
        kcal: nutrition.kcal, proteinG: nutrition.proteinG, fatG: nutrition.fatG, carbsG: nutrition.carbsG, fibreG: nutrition.fibreG ?? null,
        nutritionSource: source, source: 'claude', packaging: p.packaging, packG, packEur: p.priceEur, pantry: p.pantry ?? false,
      } });
    }
    const i = toIngredient(row);
    if (!fitsDiet(i, prefs.diet)) return { reason: `${i.name} doesn't fit a ${prefs.diet} diet.` };
    const allergen = (i.allergens ?? []).find((a) => prefs.allergens.includes(a));
    if (allergen) return { reason: `${i.name} contains ${allergen}, which the user is allergic to.` };
    if (disliked(i, prefs.dislikes)) return { reason: `The user doesn't eat ${i.name}.` };
    return i;
  }
}
