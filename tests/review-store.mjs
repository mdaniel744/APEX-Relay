import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

// Use an existing production build, with no external inventory or payment service.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "apex-review-"));
const database = path.join(dir, "store.sqlite");
Object.assign(process.env, {
  APEX_DATA_DIR: dir,
  DATABASE_URL: "",
  APEX_SECRET: randomUUID(),
  APEX_ADMIN_KEY: randomUUID(),
  APEX_SUPPORT_KEY: randomUUID(),
  APEX_CATALOG_KEY: randomUUID(),
  APEX_ECOM_STORE_ID: "",
  APEX_ECOM_ANON_KEY: "",
  APEX_REVIEW_FEED_ENABLED: "false",
  APEX_REVIEW_FEED_PASSWORD: "",
  APEX_ECOM_DASHBOARD_ENV: "",
  APEX_ECOM_REQUIRED: "0",
  APEX_ORIGIN: "",
  APEX_SEARCH_PREVIEW: "0",
  APEX_PUBLIC_STORE: "false",
  APEX_CATALOG_VERIFIED: "false",
  APEX_BANK_TRANSFER_ENABLED: "false",
  APEX_LIVE_PAYMENTS: "false",
  APEX_CRYPTO_PROVIDER: "",
  STRIPE_SECRET_KEY: "",
  STRIPE_WEBHOOK_SECRET: "",
  SALES_TAX_BPS: "{}",
  NEXT_TELEMETRY_DISABLED: "1",
});

const { default: next } = await import("next");
const app = next({ dev: false, hostname: "127.0.0.1" });
await app.prepare();
const server = createServer(app.getRequestHandler());
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const base = "http://127.0.0.1:" + server.address().port;

function client() {
  const jar = new Map();
  return async (action, fields = {}, status = 200) => {
    const res = await fetch(base + "/api/store", {
      method: "POST",
      headers: {
        origin: base,
        cookie: [...jar].map(([k, v]) => k + "=" + v).join("; "),
        "content-type": "application/json",
      },
      body: JSON.stringify({ action, ...fields }),
    });
    for (const cookie of res.headers.getSetCookie()) {
      const [key, value] = cookie.split(";")[0].split("=");
      jar.set(key, value);
    }
    const result = await res.json();
    assert.equal(res.status, status, action + " " + (result.error || ""));
    return result;
  };
}

// Only simulate payment and delivery in the temporary database. Use the real
// checkout and receipt signatures, session checks, moderation and public pages.
function updateFixture(id, changes) {
  assert(fs.existsSync(database));
  const db = new DatabaseSync(database);
  try {
    const row = db.prepare("SELECT payload FROM workspace WHERE id=1").get();
    const state = JSON.parse(row.payload);
    const order = state.orders.find((o) => o.id === id);
    assert(order);
    Object.assign(order, changes);
    db.prepare("UPDATE workspace SET payload=? WHERE id=1").run(
      JSON.stringify(state),
    );
    return order;
  } finally {
    db.close();
  }
}

const review = {
  sku: "LEAN-38",
  nickname: "Fixture rider QZ",
  rating: 2,
  title: "Sleeve length check",
  body: "The sleeves felt short when I reached for the handlebars.",
};
const privateValues = [];
async function productPage(published, slug = "lean") {
  const response = await fetch(base + "/products/" + slug);
  assert.equal(response.status, 200);
  const html = await response.text();
  // Include serialized Next data when checking for disclosure.
  for (const value of privateValues) {
    assert(value && !html.includes(value), "Private purchase data in HTML");
  }
  const schema = [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ]
    .map((m) => JSON.parse(m[1]))
    .find((s) => s["@type"] === "ProductGroup" || s["@type"] === "Product");
  assert(schema, "Missing product JSON-LD");
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  for (const text of [review.nickname, review.title, review.body]) {
    if (published) assert(visible.includes(text), "Missing visible review");
    else assert(!html.includes(text), "Unpublished or unrelated review leaked");
  }
  if (!published) {
    assert.equal(schema.aggregateRating, undefined);
    assert.equal(schema.review, undefined);
    return;
  }
  assert.equal(schema.aggregateRating["@type"], "AggregateRating");
  assert.equal(schema.aggregateRating.reviewCount, 1);
  assert.equal(schema.aggregateRating.ratingValue, review.rating);
  assert.equal(schema.review.length, 1);
  const [entry] = schema.review;
  assert.equal(entry["@type"], "Review");
  assert(visible.includes('id="' + new URL(entry["@id"]).hash.slice(1) + '"'));
  assert(visible.includes("Verified purchase"));
  assert.equal(entry.reviewBody, review.body);
  assert.equal(entry.name, review.title);
  assert.equal(entry.author.name, review.nickname);
  assert.equal(entry.reviewRating.ratingValue, review.rating);
  assert.match(entry.datePublished, /^\d{4}-\d{2}-\d{2}$/);
  return entry;
}

try {
  const buyer = client(),
    other = client(),
    guest = client();
  const admin = client(),
    support = client();
  const checkout = {
    address: {
      name: "Private Buyer QZ",
      email: "buyer-qz@example.invalid",
      city: "Example City",
      address: "123 Fixture Avenue",
      extra: "",
      state: "NY",
      zip: "10001",
    },
    total: 160000,
    method: "card",
    mode: "offline",
    agree: true,
    lines: [{ id: review.sku, qty: 1 }],
    express: false,
  };
  const { id, token } = await buyer("checkout", {
    ...checkout,
    key: randomUUID(),
  });
  const second = await other("checkout", { ...checkout, key: randomUUID() });
  assert(id && token && second.id !== id && second.token !== token);
  assert.deepEqual((await buyer("lookup", { id })).reviewOptions, []);
  await buyer("review", { id, review }, 400);

  const order = updateFixture(id, {
    state: "Delivered",
    payment: "live",
    intent: "pi_fixture_" + randomUUID(),
  });
  privateValues.push(
    id,
    token,
    order.intent,
    order.owner,
    order.key,
    order.requestHash,
    order.address.name,
    order.address.email,
    order.address.address,
  );
  const [option] = (await buyer("lookup", { id })).reviewOptions;
  assert.equal(option.sku, review.sku);
  assert.equal(option.status, "available");
  assert.deepEqual((await buyer("history")).orders[0].reviewOptions, [option]);
  assert.deepEqual((await guest("history")).orders, []);
  await guest("review", { id, review }, 400);
  await other("review", { id, token: second.token, review }, 400);
  await buyer("review", { id, review: { ...review, sku: "LEAN-40" } }, 400);
  await buyer(
    "review",
    { id, review: { ...review, nickname: order.address.email } },
    400,
  );
  await productPage(false);

  // A receipt link works in a fresh browser without the checkout cookie.
  const result = await guest("review", {
    id,
    token,
    review: { ...review, status: "published", orderId: second.id },
  });
  assert.equal(result.reviewOptions[0].status, "pending");
  await buyer("review", { id, review }, 400);
  await guest("dashboard", {}, 403);
  await admin("login", { code: process.env.APEX_ADMIN_KEY });
  await support("login", { code: process.env.APEX_SUPPORT_KEY });
  assert.deepEqual((await support("dashboard")).reviews, []);
  const { reviews } = await admin("dashboard");
  assert.equal(reviews.length, 1);
  const [pending] = reviews;
  assert.equal(pending.orderId, id);
  assert.equal(pending.status, "pending");
  const approval = { id: pending.id, status: "published" };
  await guest("moderate-review", approval, 403);
  await support("moderate-review", approval, 403);
  await productPage(false);

  await admin("moderate-review", approval);
  assert.equal(
    (await buyer("lookup", { id })).reviewOptions[0].status,
    "published",
  );
  const entry = await productPage(true);
  assert(entry["@id"].endsWith("#review-" + pending.id));
  await productPage(false, "line");
  await admin("moderate-review", { id: pending.id, status: "rejected" });
  await productPage(false);
  await admin("moderate-review", approval);
  updateFixture(id, { refund: order.totals.total, state: "Refunded" });
  await productPage(false);
  await admin("moderate-review", approval, 400);
  console.log(
    "Verified purchase, moderation, public reviews and JSON-LD passed.",
  );
} finally {
  await new Promise((done) => server.close(done));
  await app.close();
  globalThis.relayDb?.close();
  fs.rmSync(database, { force: true });
  fs.rmdirSync(dir);
}
