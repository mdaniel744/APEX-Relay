import {
  type Product,
  type Variant,
  isFreightItem,
  skuPrice,
  pathFor,
} from "./catalog";
import { ecomId } from "./ecom-catalog";
import { sizeLabel } from "./size-options";

// Exact model, finish and circumference cross-referenced against the Bell chart:
// https://www.us.bellracing.com/p/k1-sport/
// https://www.powersportsid.com/bell/helmet-k1-white-line-56521.html
// Retailer stock numbers are not manufacturer references.
const whiteK1: Record<string, string> = {
  "54-55": "1420C01",
  "55-56": "1420C02",
  "57-58": "1420C03",
  "58-59": "1420C04",
  "60-61": "1420C05",
  "61-61+": "1420C06",
};
export function matchingPart(p: Product, size: string, color: string) {
  if (
    p.slug === "bell-racing-k1-sport-sa2025" &&
    p.brand === "Bell Racing" &&
    color.trim().toLowerCase() === "white"
  )
    return whiteK1[size];
}

export function variantAttributes(p: Product, v: Variant) {
  const sized =
    v.size !== "One" &&
    !/^Expiry\b/i.test(v.size) &&
    !p.cat.startsWith("communications/");
  const system = ["EU", "US"].includes(p.system) ? p.system : undefined;
  const apparel = /\/(shoes|suits|base-layers|gloves)$/.test(p.cat);
  const youth =
    /\b(youth|junior|kids?)\b/i.test(p.name) ||
    (p.slug === "omp-ks-3-karting-shoes" && ["32", "34"].includes(v.size));
  const gender = /\bwomen['’]?s\b/i.test(p.name)
    ? "female"
    : /\bmen['’]?s\b/i.test(p.name)
      ? "male"
      : "unisex";
  const dual = v.size.match(/^EU (\d+) \/ US (\d+(?:-\d+)?)$/);
  return {
    ...(sized && {
      size: dual?.[1] || (system ? v.size : sizeLabel(p, v.size)),
      system: dual ? "EU" : system,
    }),
    ...(apparel && {
      gender: p.gender || gender,
      ageGroup: p.ageGroup || (youth ? "kids" : "adult"),
    }),
    ...(p.cat.endsWith("/shoes") && { category: "187" }),
  };
}

// Only public offer data crosses the store boundary. ECOM keeps its own stable
// item IDs. Do not export customers, physical counts, receipts or order state.
export function merchantOptions(
  products: Product[],
  storeId: string,
  checkout: boolean,
) {
  return products
    .filter((p) => p.status === "Published" && !p.components)
    .flatMap((p) =>
      p.variants
        .filter((v) => v.listing)
        .map((v) => ({
          id: ecomId(storeId, "products", v.id),
          path: pathFor(p, v.id),
          sku: v.id,
          available: checkout && v.stock > 0,
          price: skuPrice(p, v.id),
          shipping: isFreightItem(p) ? "race_seat_freight" : "parcel",
          mpn: matchingPart(p, v.size, v.listing!.color),
          ...variantAttributes(p, v),
        })),
    );
}
