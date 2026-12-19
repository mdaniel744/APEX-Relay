import { pathFor, type Product } from "./catalog";

// ECOM has one URL per SKU. The storefront uses one model page and a size selector.
export function ecomSlug(model: string, sku: string) {
  return model + "-" + sku.toLowerCase();
}
export function ecomDestination(route: string, products: Product[]) {
  if (!route.startsWith("products/")) return;
  for (const product of products) {
    const variant = product.variants.find(
      (v) =>
        route === "products/" + ecomSlug(product.slug, v.id) ||
        (!!v.listing && route === "products/" + v.listing.slug),
    );
    if (variant) return pathFor(product, variant.id);
  }
}
