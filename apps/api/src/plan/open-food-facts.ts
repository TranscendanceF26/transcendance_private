// Owned by plan. Nutrition of a shop product by its EAN, from Open Food Facts (open data, no key).
// The products table is the cache: a product already stored is never fetched again; this class only answers misses.
// Tests and CI use a stub (OFF_OFFLINE=true), so nothing calls the internet there.
import { Injectable, Logger } from '@nestjs/common';
import { fromOff, type OffFacts, type OffProduct } from '@stepzero/engine';

export const OFF_FIELDS = 'product_name,brands,nutriments,quantity,allergens_tags,ingredients_analysis_tags';

@Injectable()
export class OpenFoodFacts {
  private readonly log = new Logger(OpenFoodFacts.name);
  private readonly url = process.env.OFF_URL ?? 'https://world.openfoodfacts.org';
  private readonly offline = process.env.OFF_OFFLINE === 'true';
  /** Misses (unknown EAN, timeout) for this process, so one plan doesn't ask twice. */
  private readonly misses = new Map<string, OffFacts | null>();

  /** null when Open Food Facts can't be reached or doesn't know the product. */
  async facts(ean: string): Promise<OffFacts | null> {
    if (this.offline) return null;
    if (this.misses.has(ean)) return this.misses.get(ean)!;
    try {
      const res = await fetch(`${this.url}/api/v2/product/${encodeURIComponent(ean)}?fields=${OFF_FIELDS}`, {
        // Open Food Facts asks clients to name themselves; no user data goes in it.
        headers: { 'User-Agent': 'stepzero/0.1 (ft_transcendence student project)' },
        signal: AbortSignal.timeout(5000),
      });
      const body = (await res.json()) as { status?: number; product?: OffProduct };
      const facts = res.ok && body.status === 1 && body.product ? fromOff(body.product) : null;
      if (!facts?.nutrition) this.misses.set(ean, facts);
      return facts;
    } catch (e) {
      this.log.warn(`Open Food Facts unreachable for ${ean}: ${(e as Error).message}`);
      return null;
    }
  }
}
