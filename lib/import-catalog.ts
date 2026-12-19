import type { Product } from "./catalog";
import { importedProducts } from "./imported-products";
import type { State } from "./storage";

// Increment for another additive assortment. Existing SKUs and slugs belong
// to the store, including items staff have edited, suspended or sold out.
const catalogVersion = 1;

function addMissing(existing: Product[], assortment: Product[]) {
  const slugs = new Set(existing.map((p) => p.slug));
  const skus = new Set(existing.flatMap((p) => p.variants.map((v) => v.id)));
  const additions: Product[] = [];
  const conflicts: string[] = [];
  for (const product of assortment) {
    if (slugs.has(product.slug)) continue;
    if (product.variants.some((v) => skus.has(v.id))) {
      // A second owner of an SKU would make existing orders ambiguous.
      conflicts.push(product.slug);
      continue;
    }
    slugs.add(product.slug);
    for (const variant of product.variants) skus.add(variant.id);
    additions.push(product);
  }
  existing.unshift(...structuredClone(additions));
  return { count: additions.length, conflicts };
}

// Called under the same workspace lock as inventory changes and reservations.
export function migrateCatalog(state: State) {
  if ((state.importedCatalogVersion ?? 0) >= catalogVersion) return false;
  const assortment = importedProducts();
  const { count, conflicts } = addMissing(state.products, assortment);
  // A rollback of an earlier inventory edit must keep the new assortment.
  if (state.backup) addMissing(state.backup, assortment);
  state.importedCatalogVersion = catalogVersion;
  state.audit.unshift(
    new Date().toISOString() +
      " / Catalog import " +
      catalogVersion +
      " added " +
      count +
      " products" +
      (conflicts.length
        ? ". SKU conflicts skipped: " + conflicts.join(", ")
        : ""),
  );
  return true;
}
