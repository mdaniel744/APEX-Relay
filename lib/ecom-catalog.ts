import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { brands, brandFor, brandPath } from "./brands";
import { nav, leaves, activePrice, type Product } from "./catalog";
import { productContent } from "./product-content";
import { productImages, sizeText } from "./seo";
import { ecomSlug } from "./ecom-links";

export const project = "https://wizrktgdocaemfkzlkxp.supabase.co";
export const domain = "www.apexrelaysports.com";
export const bucket = "store-images";
export const tables = [
  "brands",
  "categories",
  "product_families",
  "products",
  "product_seo",
] as const;
export type Table = (typeof tables)[number];
export type Row = {
  store_id: string;
  id?: string;
  product_id?: string;
  slug?: string;
  sku?: string;
  status?: string;
  [key: string]: unknown;
};
export type Rows = Record<Table, Row[]>;
export type CatalogPlan = {
  rows: Rows;
  media: Map<string, Buffer>;
  skipped: number;
};
export function emptyRows(): Rows {
  return {
    brands: [],
    categories: [],
    product_families: [],
    products: [],
    product_seo: [],
  };
}
export function hash(bytes: Buffer | string) {
  return createHash("sha256").update(bytes).digest("hex");
}
export function ecomId(store: string, kind: Table, value: string) {
  const hex = hash([store, "apex-relay-v1", kind, value].join("/"));
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    "8" + hex.slice(13, 16),
    "a" + hex.slice(17, 20),
    hex.slice(20, 32),
  ].join("-");
}
export function rowKey(row: Row) {
  return row.product_id || row.id!;
}
export const validStoreId = (s: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s);
export const publicMedia = (object: string) =>
  project + "/storage/v1/object/public/" + bucket + "/" + object;

export function catalogPlan(
  products: Product[],
  store_id: string,
): CatalogPlan {
  if (!validStoreId(store_id)) throw Error("Invalid ECOM store ID.");
  const items = products.filter(
    (p) =>
      p.status === "Published" &&
      !p.components &&
      (!!p.sourceModel || (!p.demo && !!p.evidence)),
  );
  if (!items.length)
    throw Error("No imported or merchant-supplied products to sync.");
  const media = new Map<string, Buffer>();
  const paths = new Map<string, string>();
  const rows = emptyRows();
  function asset(file: string) {
    if (!/^\/(?:gear|brands)\/[a-z0-9._-]+\.webp$/i.test(file))
      throw Error("Unexpected media path " + file);
    if (paths.has(file)) return paths.get(file)!;
    const data = readFileSync(path.join(process.cwd(), "public", file));
    if (
      data.length > 10 * 1024 * 1024 ||
      data.toString("ascii", 0, 4) !== "RIFF" ||
      data.toString("ascii", 8, 12) !== "WEBP"
    )
      throw Error("Invalid WebP image " + file);
    const object =
      store_id +
      "/apex-relay" +
      file.slice(0, -5) +
      "-" +
      hash(data).slice(0, 16) +
      ".webp";
    media.set(object, data);
    const url = publicMedia(object);
    paths.set(file, url);
    return url;
  }
  for (const b of brands.filter((b) => items.some((p) => p.brand === b.name))) {
    rows.brands.push({
      store_id,
      id: ecomId(store_id, "brands", b.slug),
      slug: b.slug,
      name: b.name,
      short_description: b.description,
      meta_title: b.name + " Motorsport Equipment",
      meta_description: b.description,
      logo_light_url: b.logo ? asset(b.logo) : null,
    });
  }
  const categoryId = (route: string) => ecomId(store_id, "categories", route);
  for (const [route, name] of [
    ...Object.entries(nav),
    ...Object.entries(leaves),
  ]) {
    const p = items.find(
      (p) => p.cat === route || p.cat.startsWith(route + "/"),
    );
    if (!p) continue;
    const parent = route.split("/")[0];
    rows.categories.push({
      id: categoryId(route),
      store_id,
      name,
      slug: route.replaceAll("/", "-"),
      parent_id: route === parent ? null : categoryId(parent),
      image_url: asset(productImages(p, products)[0]),
      display_order: rows.categories.length,
    });
  }
  for (const p of items) {
    const brand = brandFor(brandPath(p.brand));
    if (!brand || !leaves[p.cat] || !p.variants.length || !p.price)
      throw Error("Missing brand, category, variants or price for " + p.slug);
    const c = productContent(p);
    const images = productImages(p, products).map(asset);
    const family_id = ecomId(store_id, "product_families", p.slug);
    const category_id = categoryId(p.cat);
    const shared = {
      store_id,
      category_id,
      images,
      description: c.description,
      short_description: p.desc,
      status: "draft",
    };
    rows.product_families.push({
      ...shared,
      id: family_id,
      name: c.title,
      slug: p.slug,
    });
    for (const v of p.variants) {
      if (!/^[A-Za-z0-9-]+$/.test(v.id))
        throw Error("Invalid SKU for " + p.slug);
      const id = ecomId(store_id, "products", v.id);
      const size = sizeText(p, v.size);
      const label = (value: string) =>
        [value, size].filter(Boolean).join(" · ");
      const attributes: Record<string, string> = {};
      if (size)
        attributes.Size =
          p.system === "cm" || p.system === "US" || p.system === "EU"
            ? size
            : v.size;
      if (p.color) attributes.Color = p.color;
      if (p.sourceModel) attributes.Model = p.sourceModel;
      if (p.fit) attributes.Fit = p.fit;
      const price = activePrice(p);
      const sale = p.was && price < p.was;
      const name = label(c.title);
      if (!Number.isSafeInteger(price) || price <= 0 || name.length > 200)
        throw Error("Check product data for " + p.slug);
      rows.products.push({
        ...shared,
        id,
        family_id,
        slug: ecomSlug(p.slug, v.id),
        sku: v.id,
        name,
        attributes,
        brand: p.brand,
        brand_id: ecomId(store_id, "brands", brand.slug),
        currency: "USD",
        price: (sale ? p.was! : price) / 100,
        sale_price: sale ? price / 100 : null,
        // Local inventory in this catalog was seeded for testing. A dashboard owner must set sellable quantities.
        stock_quantity: 0,
        condition: "new",
        google_sync_status: "not_synced",
        meta_title: label(c.metaTitle),
        meta_description: c.metaDescription,
        image_titles: images.map(() => c.imageTitle),
        image_alts: images.map(() => c.imageAlt),
        image_descriptions: images.map(() => p.desc),
      });
      rows.product_seo.push({
        store_id,
        product_id: id,
        settings: {
          product_tags: [
            ...new Set(
              c.tags
                .flatMap((tag) => tag.split(","))
                .map((t) => t.trim())
                .filter(Boolean),
            ),
          ].slice(0, 30),
          focus_keyphrase: c.title.slice(0, 120),
          canonical_path: "/products/" + p.slug,
          search_visibility: "default",
          social_title: name,
          social_description: c.metaDescription,
          social_image: images[0],
          locale: "en",
        },
      });
    }
  }
  for (const t of tables) {
    const data = rows[t];
    for (const f of t === "product_seo"
      ? ["product_id"]
      : t === "products"
        ? ["id", "slug", "sku"]
        : ["id", "slug"]) {
      if (new Set(data.map((r) => r[f])).size !== data.length)
        throw Error("Duplicate " + f + " in " + t);
    }
  }
  return { rows, media, skipped: products.length - items.length };
}
