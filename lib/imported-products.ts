import assortment from "./assortment.json";
import { brands } from "./brands";
import type { Product } from "./catalog";

// The source and retailer codes in assortment.json stay on the server.
// Local stock supports checkout testing only. A reviewed supplier import
// replaces these quantities and supplies evidence before live publication.
const localTestQuantity = 5;
const featured = [
  "K1 Sport SA2025",
  "Tech-1 ZX V4 Racing Gloves",
  "Bright Future Thor.2 Motorcycle Racing Suit",
  "Kinetic Verdict Helmet",
  "SP1 Carbon Evo Full-Face Helmet",
  "Tecnica Super Light Racing Suit",
  "Single Radio Headset",
  "KS-3 Karting Shoes",
  "GPV-R Full-Face Helmet",
  "Enduro 2x2 Racing Harness",
  "Maverick Thor.4 Motorcycle Racing Gloves",
  "H10 Full-Face Helmet",
];
function rank(p: Product) {
  const index = featured.indexOf(p.sourceModel ?? "");
  return index < 0 ? featured.length : index;
}
export function importedProducts(): Product[] {
  return assortment
    .map((row): Product => {
      const model = brands
        .find((b) => b.name === row.brand)
        ?.models.find((m) => m.name === row.model);
      if (!model)
        throw new Error("Missing catalog description for " + row.slug);
      const fullName = model.name.startsWith(row.brand + " ")
        ? model.name
        : row.brand + " " + model.name;
      return {
        slug: row.slug,
        brand: row.brand,
        name: fullName,
        sourceModel: row.model,
        cat: model.category,
        photo: row.photo,
        color: row.color,
        desc: model.detail,
        price: row.price,
        system: row.system,
        fit: "",
        variants: row.variants.map((v) => ({
          id: v.sku,
          size: v.size,
          stock: "unavailable" in v && v.unavailable ? 0 : localTestQuantity,
        })),
        demo: true,
        status: "Published",
      };
    })
    .sort((a, b) => rank(a) - rank(b));
}
