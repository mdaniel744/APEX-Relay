import test from "node:test";
import assert from "node:assert/strict";
import { initial, storefrontProducts } from "../lib/storage";
import { catalogPlan, project, type Table } from "../lib/ecom-catalog";
import { projectOffers, readCatalog } from "../lib/ecom-read";
import { type Order, quote, cancel, expire } from "../lib/commerce";
import { ecomDestination } from "../lib/ecom-links";
import { skuPrice, selectOffer, matchingOffer } from "../lib/catalog";
import { productSchema } from "../lib/seo";
import { feed } from "../lib/merchant";
import { productContent } from "../lib/product-content";
import { addToCart, canCheckout } from "../lib/cart";

const id = "989e25d0-e2aa-44ec-81c5-1cf0a4c321b6";
const state = initial();
const model = state.products.find(
  (p) => p.slug === "bell-racing-k1-sport-sa2025",
)!;
const { rows } = catalogPlan(state.products, id);
const sizes = rows.products.filter((p) => p.sku?.startsWith("AR-019-"));
const request: typeof fetch = async (input, init) => {
  const url = new URL(String(input));
  assert.equal(url.origin, project);
  assert.equal(url.searchParams.get("store_id"), "eq." + id);
  assert.equal(init?.method || "GET", "GET");
  assert.equal(init?.redirect, "error");
  assert.equal(init?.cache, "no-store");
  const table = url.pathname.split("/").at(-1) as Table;
  if (table === "products") {
    assert.equal(url.searchParams.get("status"), "eq.active");
    assert.equal(url.searchParams.get("currency"), "eq.USD");
  }
  const offset = Number(url.searchParams.get("offset"));
  // Simulate a server-side row limit smaller than requested.
  const batch = rows[table].slice(offset, offset + 75);
  return Response.json(batch, {
    headers: {
      "Content-Range":
        offset + "-" + (offset + batch.length - 1) + "/" + rows[table].length,
    },
  });
};
async function data() {
  const d = await readCatalog(id, "test", request);
  assert.equal(d.offers.length, rows.products.length);
  const offer = d.offers.find((r) => r.sku === sizes[0].sku)!;
  const other = d.offers.find((r) => r.sku === sizes[1].sku)!;
  Object.assign(offer, {
    name: "Race helmet",
    price: 549.99,
    sale_price: 495.25,
    stock_quantity: 2,
    status: "active",
  });
  Object.assign(other, {
    price: 430,
    sale_price: null,
    stock_quantity: 0,
    status: "active",
  });
  return { d, offer, other };
}
test("every single-unit ECOM offer can be added exactly once and quoted", async () => {
  const snapshot = await readCatalog(id, "test", request);
  for (const offer of snapshot.offers) {
    offer.status = "active";
    offer.stock_quantity = 1;
  }
  const models = projectOffers(state.products, [], snapshot);
  assert.ok(snapshot.offers.length > 0);
  for (const { sku } of snapshot.offers) {
    const line = { id: sku, qty: 1 };
    const added = addToCart([], [line], models);
    assert.ok(added.ok, sku);
    assert.ok(canCheckout(added.lines, models), sku);
    assert.equal(quote(models, added.lines, "10001", "NY").usage[sku], 1);
    assert.equal(addToCart(added.lines, [line], models).ok, false, sku);
  }
});

test("ECOM status and pricing apply per SKU across cards, quotes, schema and feed", async () => {
  const { d, offer, other } = await data();
  const models = projectOffers(state.products, [], d);
  assert.equal(models.length, 1);
  const [p] = models;
  assert.equal(p.variants.length, 2);
  assert.equal(p.selectedSku, offer.sku);
  assert.equal(p.name, "Race helmet");
  assert.equal(p.price, 49525);
  assert.equal(p.was, 54999);
  assert.equal(skuPrice(p, other.sku), 43000);
  assert.equal(selectOffer(p, p.variants[1]).was, undefined);
  assert.ok(p.images?.[0].startsWith(project + "/storage/"));
  assert.deepEqual(productContent(p).tags, d.tags.get(offer.id));
  assert.equal(
    matchingOffer(p, (v) => v.price! <= 45000)?.selectedSku,
    other.sku,
  );
  assert.equal(ecomDestination("products/" + sizes[2].slug, models), undefined);
  const schema = JSON.parse(
    JSON.stringify(productSchema(p, models, "https://test.invalid")),
  );
  assert.equal(schema.hasVariant[0].offers.price, "495.25");
  assert.equal(
    schema.hasVariant[1].offers.availability,
    "https://schema.org/OutOfStock",
  );
  assert.match(feed(models, true), /<g:sale_price>495.25 USD/);
  const order = (sku: string, qty = 1) =>
    quote(models, [{ id: sku, qty }], "10001", "NY");
  assert.equal(order(offer.sku, 2).subtotal, 99050);
  assert.throws(() => order(offer.sku, 3), /only 2/);
  assert.throws(() => order(other.sku), /only 0/);
  assert.throws(() => order(sizes[2].sku!), /no longer listed/);
});
test("draft, archived, malformed, mismatched and unrelated listings stay hidden", async () => {
  const { d, offer, other } = await data();
  other.status = "archived";
  for (const values of [
    { status: "draft" },
    { price: null },
    { price: 0 },
    { price: 1.001 },
    { currency: "EUR" },
    { stock_quantity: -1 },
    { stock_quantity: 0.2 },
    { store_id: "wrong" },
    { family_id: "wrong" },
    { sku: other.sku },
    { id: "wrong" },
  ]) {
    const snapshot = { ...d, offers: [{ ...offer, ...values }, other] };
    assert.deepEqual(projectOffers(state.products, [], snapshot), []);
  }
  assert.deepEqual(
    projectOffers(state.products, [], { ...d, families: new Set() }),
    [],
  );
  assert.deepEqual(storefrontProducts(state, { mode: "unavailable" }), []);
  assert.deepEqual(
    projectOffers(state.products, [], await readCatalog(id, "test", request)),
    [],
  );
  offer.images = ["https://example.org/photo.webp"];
  offer.sale_price = 999;
  const [p] = projectOffers([model], [], d);
  assert.equal(p.price, 54999);
  assert.deepEqual(p.images, []);
});
test("reservations are store scoped, released on cancellation and never change imported stock", async () => {
  const { d, offer } = await data();
  const a = projectOffers([model], [], d);
  const original = structuredClone(model);
  const order = {
    state: "Pending",
    payment: "offline",
    created: 0,
    expires: 1,
    ecomStoreId: id,
    totals: quote(a, [{ id: offer.sku, qty: 1 }], "10001", "NY"),
  } as Order;
  const units = () => projectOffers([model], [order], d)[0].variants[0].stock;
  assert.equal(units(), 1);
  order.ecomStoreId = "different";
  assert.equal(units(), 2);
  order.ecomStoreId = id;
  cancel([model], order);
  assert.equal(units(), 2);
  order.state = "Pending";
  expire([model], [order]);
  assert.equal(units(), 2);
  assert.deepEqual(model, original);
});
test("a held or sold last unit cannot be added again until released", async () => {
  const { d, offer } = await data();
  offer.stock_quantity = 1;
  const cart = [{ id: offer.sku, qty: 1 }];
  const order = {
    ecomStoreId: id,
    totals: quote(projectOffers([model], [], d), cart, "10001", "NY"),
  } as Order;
  for (const state of [
    "Pending",
    "Paid",
    "Shipped",
    "Canceled",
    "Failed",
    "Expired",
  ]) {
    const products = projectOffers([model], [{ ...order, state }], d);
    const released = ["Canceled", "Failed", "Expired"].includes(state);
    assert.equal(addToCart([], cart, products).ok, released, state);
    assert.equal(canCheckout(cart, products), released, state);
    assert.equal(offer.stock_quantity, 1);
  }
});
test("invalid store, wrong tenant and failed reads are rejected", async () => {
  await assert.rejects(readCatalog("invalid", "test", request));
  await assert.rejects(
    readCatalog(id, "test", async () => Response.json([{ store_id: "wrong" }])),
  );
  await assert.rejects(
    readCatalog(id, "test", async () => new Response(null, { status: 503 })),
  );
  await assert.rejects(
    readCatalog(id, "test", async () =>
      Response.json([], { headers: { "content-range": "*/3" } }),
    ),
  );
});
