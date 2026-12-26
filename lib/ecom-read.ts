import { project, bucket, ecomId, hash, validStoreId } from "./ecom-catalog";
import { storefrontBinding } from "./ecom-run";
import { bestOffer, type Product, type Variant } from "./catalog";
import type { Order } from "./commerce";
import { requiresVerifiedCatalog, isVerified } from "./publication";
import { sizeText } from "./seo";
import { checkGTIN } from "./channel";
import { matchingPart } from "./merchant-options";

export type RemoteOffer = {
  id: string;
  store_id: string;
  family_id: string;
  sku: string;
  slug: string;
  status: string;
  currency: string;
  price: number | null;
  sale_price: number | null;
  stock_quantity: number;
  gtin?: string | null;
  mpn?: string | null;
  name?: string;
  description?: string;
  short_description?: string;
  attributes?: Record<string, string>;
  images?: string[];
  image_alts?: string[];
  image_titles?: string[];
  meta_title?: string;
  meta_description?: string;
};
type Data = {
  storeId: string;
  offers: RemoteOffer[];
  families: Set<string>;
  tags: Map<string, string[]>;
  checkedAt: number;
  revision: string;
};
export type CatalogSource =
  { mode: "local" } | { mode: "unavailable" } | { mode: "ecom"; data: Data };
const ttl = 12000;

// Server-only reads. The linked store ID comes from the verified sync receipt or the server environment.
export async function readCatalog(
  storeId: string,
  key: string,
  request: typeof fetch = fetch,
): Promise<Data> {
  if (!validStoreId(storeId) || !key) throw Error("ECOM link is missing.");
  async function read<T extends { store_id: string }>(
    table: string,
    select: string,
    order = "id",
    filters: Record<string, string> = {},
  ) {
    const out: T[] = [];
    for (let offset = 0; ;) {
      const q = new URLSearchParams({
        store_id: "eq." + storeId,
        select,
        order: order + ".asc",
        ...filters,
        limit: "1000",
        offset: String(offset),
      });
      const res = await request(project + "/rest/v1/" + table + "?" + q, {
        headers: {
          apikey: key,
          ...(key.startsWith("sb_secret_")
            ? {}
            : { Authorization: "Bearer " + key }),
          Prefer: "count=exact",
        },
        redirect: "error",
        cache: "no-store",
        signal: AbortSignal.timeout(8500),
      });
      if (!res.ok) throw Error("ECOM " + table + " returned " + res.status);
      const batch: T[] = await res.json();
      if (!Array.isArray(batch) || batch.some((r) => r.store_id !== storeId))
        throw Error("Invalid ECOM result.");
      out.push(...batch);
      const total = res.headers.get("content-range")?.split("/")[1];
      const count = total && /^\d+$/.test(total) ? Number(total) : null;
      if (count === null ? batch.length < 1000 : out.length === count) break;
      if (
        !batch.length ||
        out.length > 30000 ||
        (count !== null && out.length > count)
      )
        throw Error("Incomplete ECOM catalog.");
      offset += batch.length;
    }
    return out;
  }
  const [offers, parents, seo] = await Promise.all([
    read<RemoteOffer>(
      "products",
      "store_id,id,family_id,sku,slug,status,currency,price,sale_price,stock_quantity,gtin,mpn,name,description,short_description,attributes,images,image_alts,image_titles,meta_title,meta_description",
      "id",
      { status: "eq.active", currency: "eq.USD" },
    ),
    read<{ store_id: string; id: string; status: string }>(
      "product_families",
      "store_id,id,status",
    ),
    read<{
      store_id: string;
      product_id: string;
      settings?: { product_tags?: string[] };
    }>("product_seo", "store_id,product_id,settings", "product_id"),
  ]);
  const families = new Set(
    parents.filter((f) => f.status !== "archived").map((f) => f.id),
  );
  const tags = new Map<string, string[]>();
  for (const row of seo)
    if (Array.isArray(row.settings?.product_tags))
      tags.set(
        row.product_id,
        row.settings.product_tags
          .filter((t) => typeof t === "string" && t.length <= 80)
          .slice(0, 30),
      );
  return {
    storeId,
    offers,
    families,
    tags,
    revision: hash(JSON.stringify([offers, parents, seo])).slice(0, 20),
    checkedAt: Date.now(),
  };
}

type Cache = {
  id: string;
  until: number;
  value?: CatalogSource;
  loading?: Promise<CatalogSource>;
};
const runtime = globalThis as typeof globalThis & { apexCatalogCache?: Cache };
export async function catalogSource(fresh = false): Promise<CatalogSource> {
  try {
    const binding = storefrontBinding();
    if (!binding) return { mode: "local" };
    const { storeId, key } = binding;
    if (runtime.apexCatalogCache?.id !== storeId)
      runtime.apexCatalogCache = { id: storeId, until: 0 };
    const slot = runtime.apexCatalogCache;
    if (!fresh && slot.value && slot.until > Date.now()) return slot.value;
    if (!fresh && slot.loading) return slot.loading;
    const loading = readCatalog(storeId, key)
      .then((data): CatalogSource => ({ mode: "ecom", data }))
      .catch((): CatalogSource => ({ mode: "unavailable" }));
    slot.loading = loading;
    const result = await loading;
    if (slot.loading === loading) {
      slot.value = result;
      slot.until = Date.now() + (result.mode === "unavailable" ? 3000 : ttl);
      slot.loading = undefined;
    }
    return result;
  } catch {
    return { mode: "unavailable" };
  }
}

function cents(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0)
    return;
  const amount = Math.round(value * 100);
  return amount > 0 &&
    Number.isSafeInteger(amount) &&
    Math.abs(value * 100 - amount) < 0.0001
    ? amount
    : undefined;
}
function textValue(s: unknown, fallback: string) {
  return typeof s === "string" && s.trim()
    ? s
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim() || fallback
    : fallback;
}
function mediaUrl(src: string) {
  if (typeof src !== "string") return false;
  try {
    const u = new URL(src);
    return (
      u.origin === project &&
      !u.username &&
      !u.password &&
      u.pathname.startsWith("/storage/v1/object/public/" + bucket + "/") &&
      !u.search &&
      !u.hash
    );
  } catch {
    return false;
  }
}
function makeVariant(
  p: Product,
  v: Variant,
  r: RemoteOffer,
  held: number,
  data: Data,
): Variant | undefined {
  const price = cents(r.price),
    sale = cents(r.sale_price);
  if (
    !price ||
    r.store_id !== data.storeId ||
    r.status !== "active" ||
    r.currency !== "USD" ||
    r.sku !== v.id ||
    !Number.isSafeInteger(r.stock_quantity) ||
    r.stock_quantity < 0
  )
    return;
  const discount = sale !== undefined && sale < price;
  const suffix = " · " + sizeText(p, v.size);
  const clean = (s: string) =>
    s.endsWith(suffix) ? s.slice(0, -suffix.length) : s;
  const cleanLabel = (s: string) => {
    const label = s.replace(/ · Size (Expiry \d{4})$/, " · $1");
    return clean(
      p.cat.startsWith("communications/")
        ? label.replace(" · Size ", " · ")
        : label,
    );
  };
  const name = cleanLabel(textValue(r.name, p.name));
  const desc = textValue(r.short_description, p.desc);
  const images = Array.isArray(r.images)
    ? r.images.filter(mediaUrl).slice(0, 20)
    : [];
  const tags = data.tags.get(r.id);
  const color = textValue(r.attributes?.Color, p.color);
  return {
    ...v,
    price: discount ? sale : price,
    was: discount ? price : undefined,
    stock: Math.max(0, r.stock_quantity - held),
    gtin: r.gtin && checkGTIN(r.gtin.trim()) ? r.gtin.trim() : undefined,
    mpn:
      r.mpn?.trim() && r.mpn.trim() !== v.id
        ? r.mpn.trim()
        : matchingPart(p, v.size, color),
    listing: {
      slug: typeof r.slug === "string" ? r.slug : "",
      name,
      desc,
      color,
      images,
      editorial: {
        title: name,
        description: textValue(r.description, desc),
        metaTitle: cleanLabel(textValue(r.meta_title, name)),
        metaDescription: textValue(r.meta_description, desc),
        imageTitle: textValue(r.image_titles?.[0], name),
        imageAlt: textValue(r.image_alts?.[0], name),
        ...(tags ? { tags } : {}),
      },
    },
  };
}

// ECOM controls each SKU. A family is a grouping record, not a second publish switch.
export function projectOffers(
  products: Product[],
  orders: Order[],
  data: Data,
) {
  const held = new Map<string, number>();
  for (const order of orders) {
    if (
      order.ecomStoreId !== data.storeId ||
      ["Expired", "Failed", "Canceled"].includes(order.state)
    )
      continue;
    for (const [sku, qty] of Object.entries(order.totals.usage))
      held.set(sku, (held.get(sku) || 0) + qty);
  }
  const rows = new Map(data.offers.map((r) => [r.id, r]));
  const result: Product[] = [];
  for (const p of products) {
    if (p.components || (!p.sourceModel && p.demo)) continue;
    const family = ecomId(data.storeId, "product_families", p.slug);
    if (!data.families.has(family)) continue;
    const variants: Variant[] = [];
    for (const v of p.variants) {
      const row = rows.get(ecomId(data.storeId, "products", v.id));
      if (!row || row.family_id !== family) continue;
      const item = makeVariant(p, v, row, held.get(v.id) || 0, data);
      if (item) variants.push(item);
    }
    if (!variants.length) continue;
    const model = bestOffer(
      { ...p, status: "Published", availability: undefined, date: undefined },
      variants,
    );
    if (!requiresVerifiedCatalog() || isVerified(model)) result.push(model);
  }
  return result;
}
