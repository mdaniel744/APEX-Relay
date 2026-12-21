// Run with node --import tsx tests/guest-reviews.mjs after the production build.
// The store identifier is fixed by the bridge. Inventory, keys and DB are fixtures.
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import fs from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "apex-guest-reviews-"));
const storeId = "1359cfac-a36c-4e62-ba46-2aae88164181";
const token = randomBytes(32).toString("base64url");
const digest = createHash("sha256").update(token).digest("hex");
const anon = [
  { alg: "HS256", typ: "JWT" },
  { ref: "wizrktgdocaemfkzlkxp", role: "anon", nonce: randomUUID() },
]
  .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
  .concat("test-only-signature")
  .join(".");
Object.assign(process.env, {
  APEX_DATA_DIR: dir,
  APEX_SECRET: randomUUID(),
  APEX_ADMIN_KEY: randomUUID(),
  APEX_REVIEW_TOKEN_SHA256: digest,
  APEX_ECOM_STORE_ID: storeId,
  APEX_ECOM_ANON_KEY: anon,
  APEX_ECOM_DASHBOARD_ENV: "",
  APEX_ECOM_REQUIRED: "1",
  APEX_ORIGIN: "",
  APEX_SEARCH_PREVIEW: "0",
  APEX_PUBLIC_STORE: "false",
  APEX_CATALOG_VERIFIED: "false",
  APEX_LIVE_PAYMENTS: "false",
  APEX_REVIEW_FEED_ENABLED: "false",
  APEX_BANK_TRANSFER_ENABLED: "false",
  APEX_CRYPTO_PROVIDER: "",
  STRIPE_SECRET_KEY: "",
  STRIPE_WEBHOOK_SECRET: "",
  DATABASE_URL: "",
  SALES_TAX_BPS: "{}",
  NEXT_TELEMETRY_DISABLED: "1",
});
delete process.env.APEX_ECOM_SERVICE_ROLE_KEY;

const catalog = await import("../lib/ecom-catalog.ts");
const storage = await import("../lib/storage.ts");
const { rows } = catalog.catalogPlan(storage.initial().products, storeId);
const bell = {
  slug: "bell-racing-k1-sport-sa2025",
  sku: "AR-019-02",
  name: "Alex Rider",
  email: "alex-test@example.invalid",
  rating: 1,
  comment: "The cheek pads felt tight on my first drive.",
};
const second = {
  ...bell,
  name: "Jamie Driver",
  email: "jamie-test@example.invalid",
  rating: 5,
  comment: "The vents worked well throughout a long session.",
};
const jacket = {
  slug: "revit-tornado-4-h2o-jacket",
  sku: "",
  name: "Sam Tester",
  email: "sam-test@example.invalid",
  rating: 4,
  comment: "The mesh jacket fits well over a base layer.",
};
const productPath = "/products/" + bell.slug;
const inquiryPath = "/motorcycle/jackets/" + jacket.slug;
const guests = [bell, second, jacket];
const offer = rows.products.find((row) => row.sku === bell.sku);
Object.assign(offer, { status: "active", stock_quantity: 1, price: 599.99 });

const local = globalThis.fetch;
let base;
globalThis.fetch = async (input, init) => {
  const url = new URL(input.url || input);
  if (base && url.origin === base)
    return local(input, { ...init, redirect: "error" });
  assert.equal(url.origin, catalog.project);
  assert.equal(url.searchParams.get("store_id"), "eq." + storeId);
  assert.equal((init?.method || input.method || "GET").toUpperCase(), "GET");
  assert.equal(new Headers(init?.headers || input.headers).get("apikey"), anon);
  const table = url.pathname.split("/").at(-1);
  assert(["product_families", "products", "product_seo"].includes(table));
  return Response.json(table === "products" ? [offer] : rows[table]);
};
const { default: next } = await import("next");
const app = next({ dev: false, hostname: "127.0.0.1" });
await app.prepare();
const server = createServer(app.getRequestHandler());
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
base = "http://127.0.0.1:" + server.address().port;

let nextIp = 0;
const endpoint = "/api/ecom/reviews";
const list = { op: "list", storeId };
function post(route, body, bearer, ip = "192.0.2." + ++nextIp) {
  return fetch(base + route, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-real-ip": ip,
      ...(route === "/api/store" ? { origin: base } : {}),
      ...(bearer ? { authorization: "Bearer " + bearer } : {}),
    },
    body: JSON.stringify(body),
  });
}
async function submit(fields, status = 200, ip) {
  const res = await post(
    "/api/store",
    { action: "product-review", ...fields },
    undefined,
    ip,
  );
  const data = await res.json();
  assert.equal(res.status, status, data.error);
  if (status === 200) assert.deepEqual(data, { ok: true, status: "pending" });
}
async function denied(payload, bearer) {
  const res = await post(endpoint, payload, bearer);
  assert(res.status >= 400 && res.status < 500, "Bridge access must fail");
  const text = await res.text();
  for (const guest of guests) assert(!text.includes(guest.email));
}
async function queue() {
  const res = await post(endpoint, list, token);
  assert.equal(res.status, 200);
  const { reviews } = await res.json();
  assert(Array.isArray(reviews));
  return reviews;
}
async function pending(fields, path) {
  const item = (await queue()).find((row) => row.email === fields.email);
  assert(item?.id && item.created && item.productName);
  for (const [key, value] of Object.entries(fields))
    assert.equal(item[key], value, key);
  assert.equal(item.verified, false);
  assert.equal(item.status, "pending");
  assert.equal(new URL(item.productPath, base).pathname, path);
  return item.id;
}
const change = (id, expected, status) => ({
  op: "moderate",
  storeId,
  id,
  expected,
  status,
});
async function moderate(id, expected, status, code = 200) {
  const res = await post(endpoint, change(id, expected, status), token);
  assert.equal(res.status, code, expected + " to " + status);
  if (code === 200) assert.equal((await res.json()).ok, true);
}

// Check server HTML, serialized props and JSON-LD for personal data and
// unpublished reviews, including reviews belonging to a different product.
async function page(path, approved = []) {
  const res = await fetch(base + path);
  assert.equal(res.status, 200, path);
  const html = await res.text();
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  for (const secret of [token, digest, anon]) assert(!html.includes(secret));
  for (const guest of guests) {
    assert(!html.includes(guest.email), "Private review email in HTML");
    for (const value of [guest.name, guest.comment]) {
      if (approved.includes(guest)) assert(visible.includes(value), path);
      else assert(!html.includes(value), "Unpublished or misplaced review");
    }
  }
  assert(!visible.includes("Verified purchase"), "Guest shown as verified");
  const schemas = [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ].map((match) => JSON.parse(match[1]));
  const model = schemas.find((s) =>
    ["Product", "ProductGroup"].includes(s["@type"]),
  );
  if (path !== productPath) {
    assert(!/"@type":"(?:Offer|AggregateOffer)"/.test(JSON.stringify(schemas)));
    return;
  }
  assert(model);
  if (!approved.length) {
    assert.equal(model.aggregateRating, undefined);
    assert.equal(model.review, undefined);
    return;
  }
  const sum = approved.reduce((n, g) => n + g.rating, 0);
  assert.equal(model.aggregateRating.reviewCount, approved.length);
  assert.equal(model.aggregateRating.ratingValue, sum / approved.length);
  assert.equal(model.review.length, approved.length);
  for (const guest of approved) {
    const entry = model.review.find((r) => r.reviewBody === guest.comment);
    assert.equal(entry.author.name, guest.name);
    assert.equal(entry.reviewRating.ratingValue, guest.rating);
  }
}

try {
  for (const invalid of [
    { rating: 0 },
    { rating: 1.5 },
    { rating: 6 },
    { comment: " " },
    { comment: "Contact us at support@example.invalid" },
    { name: "" },
    { email: "invalid" },
    { slug: "unknown-item" },
    { sku: "AR-019-03" },
  ])
    await submit({ ...bell, ...invalid }, 400);
  assert.deepEqual(await queue(), []);
  await submit({ ...bell, status: "approved", verified: true });
  await submit({ ...bell, email: bell.email.toUpperCase() });
  assert.equal((await queue()).length, 1, "Retries must not inflate ratings");
  const id = await pending(bell, productPath);
  const wrongStore = randomUUID();
  await denied(list);
  await denied({ op: "health", storeId });
  assert.deepEqual(
    await (await post(endpoint, { op: "health", storeId }, token)).json(),
    { ready: true },
  );
  await denied(list, randomBytes(32).toString("base64url"));
  await denied({ ...list, storeId: wrongStore }, token);
  const approval = change(id, "pending", "approved");
  await denied(approval);
  await denied({ ...approval, storeId: wrongStore }, token);
  await page(productPath);
  await moderate(id, "pending", "approved");
  await moderate(id, "pending", "deleted", 409);
  await page(productPath, [bell]);

  await submit(second);
  const otherId = await pending(second, productPath);
  await page(productPath, [bell]);
  await moderate(otherId, "pending", "approved");
  await page(productPath, [bell, second]);
  await moderate(id, "approved", "rejected");
  assert.equal((await queue()).find((row) => row.id === id).status, "rejected");
  await page(productPath, [second]);
  await moderate(otherId, "approved", "deleted");
  await page(productPath);
  await moderate(id, "rejected", "deleted");
  assert.deepEqual(await queue(), []);

  await submit({ ...jacket, slug: "revit-eclipse-2-jacket" }, 400);
  await submit(jacket);
  const jacketId = await pending(jacket, inquiryPath);
  await page(inquiryPath);
  await moderate(jacketId, "pending", "approved");
  await page(inquiryPath, [jacket]);
  await page(productPath);
  await moderate(jacketId, "approved", "deleted");
  await page(inquiryPath);

  const ip = "192.0.2.250";
  for (let i = 0; i < 8; i++)
    await submit({ ...bell, email: "limit" + i + "@example.invalid" }, 200, ip);
  await submit(second, 429, ip);
  assert.equal((await queue()).length, 8);
  console.log(
    "Guest reviews, inquiry products, ECOM moderation, store isolation, conflict handling, privacy, ratings and throttling passed.",
  );
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await new Promise((done) => server.close(done));
  await app.close();
  globalThis.fetch = local;
  globalThis.relayDb?.close();
  fs.rmSync(path.join(dir, "store.sqlite"), { force: true });
  fs.rmdirSync(dir);
}
