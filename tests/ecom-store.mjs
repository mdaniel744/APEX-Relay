import { createServer } from "node:http";
import next from "next";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
process.env.APEX_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "apex-api-"));
process.env.APEX_ADMIN_KEY = randomUUID();
Object.assign(process.env, {
  DATABASE_URL: "",
  APEX_ORIGIN: "",
  APEX_PUBLIC_STORE: "false",
  APEX_CATALOG_VERIFIED: "false",
  STRIPE_SECRET_KEY: "",
  APEX_BANK_TRANSFER_ENABLED: "false",
  APEX_CRYPTO_PROVIDER: "",
  STRIPE_WEBHOOK_SECRET: "",
  APEX_LIVE_PAYMENTS: "false",
  SALES_TAX_BPS: "{}",
});

import catalog from "../lib/ecom-catalog.ts";
import storage from "../lib/storage.ts";
const anonFixture = () =>
  [
    { alg: "HS256", typ: "JWT" },
    {
      iss: "supabase",
      ref: "wizrktgdocaemfkzlkxp",
      role: "anon",
      nonce: randomUUID(),
    },
  ]
    .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
    .concat("test-only-signature")
    .join(".");
const store = randomUUID(),
  key = anonFixture();
process.env.APEX_ECOM_STORE_ID = store;
process.env.APEX_ECOM_ANON_KEY = key;
delete process.env.APEX_ECOM_SERVICE_ROLE_KEY;
const { rows } = catalog.catalogPlan(storage.initial().products, store);
const sku = rows.products.find((p) => p.sku === "AR-019-02");
const other = rows.products.find((p) => p.sku === "AR-019-01");
const model = "/products/bell-racing-k1-sport-sa2025";
let unavailable = false;
const local = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const u = new URL(input.url || input);
  if (u.hostname === "127.0.0.1") return local(input, init);
  assert.equal(u.origin, catalog.project);
  assert.equal(u.searchParams.get("store_id"), "eq." + store);
  assert.equal((init?.method || input.method || "GET").toUpperCase(), "GET");
  assert.equal(new Headers(init?.headers || input.headers).get("apikey"), key);
  if (unavailable) return new Response(null, { status: 503 });
  const table = u.pathname.split("/").at(-1);
  const matches = rows[table].filter(
    (p) => table !== "products" || p.status === "active",
  );
  return Response.json(matches);
};
const app = next({ dev: false, hostname: "127.0.0.1" });
await app.prepare();
const server = createServer(app.getRequestHandler());
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = "http://127.0.0.1:" + server.address().port;
function client() {
  const jar = new Map();
  return async (action, fields = {}, code = 200) => {
    const res = await fetch(base + "/api/store", {
      method: "POST",
      headers: {
        origin: base,
        cookie: [...jar].map(([k, v]) => k + "=" + v).join("; "),
        "content-type": "application/json",
      },
      body: JSON.stringify({ action, ...fields }),
    });
    for (const c of res.headers.getSetCookie()) {
      const [k, v] = c.split(";")[0].split("=");
      jar.set(k, v);
    }
    const value = await res.json();
    assert.equal(res.status, code, action + " " + (value.error || ""));
    return value;
  };
}

const customer = client(),
  staff = client();
const page = async (path, status = 200) => {
  const res = await fetch(base + path);
  const body = await res.text();
  assert.equal(res.status, status, path);
  assert(!body.includes(key));
  // Public storage URLs include the store ID in their object path.
  assert(!body.replaceAll("/store-images/" + store + "/", "").includes(store));
  return body;
};
const health = async () => JSON.parse(await page("/api/health"));
try {
  const empty = await health();
  assert.equal(empty.catalogSource, "ecom");
  assert.equal(empty.visibleProducts, 0);
  const home = await page("/");
  assert(
    home.includes("data-product-catalog") &&
      home.includes("Apex Relay home") &&
      home.includes("careFooter") &&
      !home.includes("LEAN-38"),
  );
  assert((await page("/shop")).includes("Equipment listings are coming soon"));
  await page(model, 404);
  await page("/products/lean", 404);
  await staff("login", { code: process.env.APEX_ADMIN_KEY });
  Object.assign(sku, {
    status: "active",
    stock_quantity: 1,
    price: 599.99,
    sale_price: 499.99,
  });
  Object.assign(other, {
    status: "active",
    stock_quantity: 0,
    price: 440,
    sale_price: null,
  });
  const dashboard = await staff("dashboard");
  assert.equal(dashboard.ecom.visible, 2);
  assert.equal(dashboard.liveInventory.length, 2);
  const opened = await health();
  assert.notEqual(empty.revision, opened.revision);
  assert.equal(opened.visibleProducts, 1);
  assert.equal(opened.visibleVariants, 2);
  assert((await page("/")).includes("499.99"));
  const shop = await page("/shop");
  assert(
    shop.includes("499.99") &&
      !shop.includes("AR-019-03") &&
      !shop.includes("LEAN-38"),
  );
  const detail = await page(model + "?variant=" + sku.sku);
  assert(
    detail.includes("499.99") &&
      detail.includes("599.99") &&
      detail.includes("In stock"),
  );
  assert(
    (await page(model + "?variant=" + other.sku)).includes("Out of stock"),
  );
  await page(model + "?variant=AR-019-03", 404);
  const sitemap = await page("/sitemap.xml");
  assert(sitemap.includes(model) && !sitemap.includes("products/lean"));
  console.log(
    "Draft-only shop, active and sold-out variants, staff inventory, sitemap and data isolation passed.",
  );
  const order = {
    address: {
      name: "Test Person",
      email: "test@example.com",
      city: "Example City",
      address: "123 Demo Avenue",
      extra: "",
      state: "NY",
      zip: "10001",
    },
    total: 49999,
    method: "bank",
    mode: "offline",
    agree: true,
    lines: [{ id: "AR-019-02", qty: 1 }],
    key: randomUUID(),
    express: false,
  };

  await customer("session");
  sku.sale_price = 510;
  assert.match((await customer("checkout", order, 400)).error, /total changed/);
  sku.sale_price = 499.99;
  sku.stock_quantity = 0;
  assert.match((await customer("checkout", order, 400)).error, /only 0/);
  sku.stock_quantity = 1;
  sku.status = "draft";
  assert.match(
    (await customer("checkout", order, 400)).error,
    /no longer listed/,
  );
  sku.status = "active";
  const orderResult = await customer("checkout", order);
  assert.equal(orderResult.total, 49999);
  assert.notEqual((await health()).revision, opened.revision);
  assert.match(
    (await customer("checkout", { ...order, key: randomUUID() }, 400)).error,
    /only 0/,
  );
  await customer("cancel", { id: orderResult.id });
  assert.equal((await health()).revision, opened.revision);
  unavailable = true;
  assert.match(
    (await customer("checkout", { ...order, key: randomUUID() }, 400)).error,
    /confirm current prices/,
  );
  assert.equal((await health()).catalogSource, "unavailable");
  assert((await page("/shop")).includes("Try again"));
  unavailable = false;
  assert.equal((await staff("dashboard")).ecom.visible, 2);
  console.log(
    "Fresh prices, stock checks, unpublishing, last-unit reservations, cancellation and recovery passed.",
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  server.close();
  await app.close();
  globalThis.fetch = local;
}
