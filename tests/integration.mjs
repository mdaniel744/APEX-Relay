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
  staff = client(),
  stranger = client();
try {
  const health = await fetch(base + "/api/health");
  assert((await health.json()).ready);
  const offer = await fetch(
      base + "/products/lean?variant=LEAN-38&gclid=demotest",
    ),
    body = (await offer.text()).split("<script>self.__next_f")[0];
  assert(
    body.includes("LEAN-38") &&
      body.includes("1,600.00") &&
      body.includes("In stock") &&
      body.includes("application/ld+json"),
  );
  assert(offer.headers.get("x-robots-tag")?.includes("noindex"));
  assert(
    (await (await fetch(base + "/robots.txt")).text())
      .toLowerCase()
      .includes("disallow: /"),
  );
  assert(
    (await (await fetch(base + "/sitemap.xml")).text()).includes("/products/"),
  );
  assert.equal((await fetch(base + "/feeds/google/us-en.xml")).status, 404);
  assert.equal((await fetch(base + "/products/lean?variant=FAKE")).status, 404);
  const store = await (await fetch(base)).text(),
    links = [
      ...new Set(
        [...store.matchAll(/<a [^>]*href="(\/[^"]*)"/g)].map((m) => m[1]),
      ),
    ];
  for (const href of links) {
    const response = await fetch(base + href);
    assert(response.ok, "Broken " + href);
    await response.arrayBuffer();
  }
  console.log(
    "Home links, SSR variant, JSON-LD, sitemap and private feed protection passed.",
    links.length,
    "links",
  );
  await stranger("dashboard", {}, 403);
  await stranger("ecom-sync", {}, 403);
  const mapped = await fetch(
    base + "/products/bell-racing-k1-sport-sa2025-ar-019-02",
    { redirect: "manual" },
  );
  assert.equal(mapped.status, 308);
  assert.equal(
    new URL(mapped.headers.get("location"), base).pathname +
      new URL(mapped.headers.get("location"), base).search,
    "/products/bell-racing-k1-sport-sa2025?variant=AR-019-02",
  );
  await staff("login", { code: process.env.APEX_ADMIN_KEY });
  const details = {
    company: "Sample store",
    phone: "+1 (202) 555-0176",
    email: "contact@example.com",
    hours: "Weekdays 9 to 5 ET",
    address: "Test address",
  };
  await stranger("business", details, 403);
  await staff("business", { ...details, email: "bad email" }, 400);
  await staff("business", details);
  assert.deepEqual((await staff("dashboard")).business, details);
  for (const path of ["/", "/contact"]) {
    const html = await (await fetch(base + path)).text();
    assert(html.includes('href="tel:+12025550176"'));
    assert(html.includes('href="mailto:contact@example.com"'));
    assert(html.includes(details.address) && html.includes(details.hours));
  }
  await staff("business", { ...details, email: "", phone: "" });
  const updated = await (await fetch(base + "/contact")).text();
  assert(
    !updated.includes('href="mailto:contact@example.com"') &&
      !updated.includes('href="tel:+12025550176"'),
  );
  await staff("policy", {
    page: "shipping",
    text: "Updated delivery terms.\n\nTracking details\nTrack your order.",
  });
  const edited = await (await fetch(base + "/shipping")).text();
  assert(
    edited.includes("Updated delivery terms.") &&
      edited.includes("<h2>Tracking details</h2>") &&
      edited.includes("$12.95"),
  );
  console.log("Contact updates, hidden fields and editable policies passed.");
  const catalog = (await staff("dashboard")).products;
  const imported = catalog.filter((p) => p.sourceModel);
  assert.equal(imported.length, 91);
  assert.equal(new Set(imported.map((p) => p.brand)).size, 23);
  const stock = async () =>
    (await staff("dashboard")).products
      .find((p) => p.slug === "lean")
      .variants.find((v) => v.size === "38").stock;
  const n = await stock(),
    row = { sku: "LEAN-38", stock: 1, price: 1600, status: "Published" };
  await staff("import", { rows: [row, row], dry: true }, 400);
  await staff("import", { rows: [row], dry: true });
  assert.equal(n, await stock());
  await staff("change", { rows: [row] });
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
    total: 160000,
    method: "bank",
    mode: "offline",
    agree: true,
    lines: [{ id: "LEAN-38", qty: 1 }],
    key: randomUUID(),
    express: false,
  };
  assert((await customer("session")).ok);
  await customer("checkout", { ...order, total: 1 }, 400);
  await customer(
    "checkout",
    { ...order, key: randomUUID(), method: "decline" },
    400,
  );
  await customer("checkout", { ...order, method: "test" }, 400);
  await customer("checkout", { ...order, method: "stripe" }, 400);
  await customer("checkout", { ...order, agree: false }, 400);
  assert.equal(await stock(), 1);
  const [a, b] = await Promise.all([
    customer("checkout", order),
    customer("checkout", order),
  ]);
  assert.equal(a.id, b.id);
  assert.equal(a.payment, "offline");
  assert.equal(a.method, "bank");
  assert.equal(a.bank, undefined);
  await customer("checkout", { ...order, method: "crypto" }, 400);
  await staff(
    "bank-receipt",
    { id: a.id, reference: "FAKE", amount: a.total, verified: true },
    400,
  );
  await customer(
    "bank-receipt",
    { id: a.id, reference: "FAKE", amount: a.total, verified: true },
    403,
  );
  assert.equal(a.state, "Pending");
  assert.equal(a.taxPending, true);
  assert.equal(a.total, order.total);
  assert(a.expires > Date.now());
  assert.equal((await customer("history")).orders.length, 1);
  assert.equal((await stranger("history")).orders.length, 0);
  await customer("checkout", { ...order, total: order.total + 1 }, 400);
  await stranger("checkout", order, 400);
  assert.equal(await stock(), 0);
  await stranger("checkout", { ...order, key: randomUUID() }, 400);
  await stranger("lookup", { id: a.id }, 400);
  await stranger("lookup", { id: a.id, token: a.token });
  await customer(
    "ticket",
    {
      kind: "Return",
      topic: "Size exchange",
      body: "Unworn, need a different size",
      order: a.id,
      email: order.address.email,
      sku: "LEAN-38",
    },
    400,
  );
  await staff("order", { id: a.id, to: "Paid" }, 400);
  await staff("order", { id: a.id, to: "Shipped", tracking: "TEST" }, 400);
  await staff("order", { id: a.id, to: "Refund", amount: 4000 }, 400);
  await customer("resume", { id: a.id }, 400);
  await stranger("cancel", { id: a.id }, 400);
  await customer("cancel", { id: a.id });
  await customer("cancel", { id: a.id }, 400);
  assert.equal(await stock(), 1);
  const stored = await customer("lookup", { id: a.id });
  assert.equal(stored.refund, 0);
  assert.equal(stored.state, "Canceled");
  await customer("ticket", {
    kind: "Custom",
    topic: "Appointment",
    email: order.address.email,
    body: "Request fitting",
  });
  const desk = await staff("dashboard");
  assert.equal(desk.tickets.length, 1);
  assert.equal(desk.mail.length, 2);
  for (const method of ["card", "crypto", "bank"]) {
    const body = { ...order, key: randomUUID(), method };
    await customer("checkout", { ...body, mode: "live" }, 400);
    await customer("checkout", { ...body, mode: "test" }, 400);
    const result = await customer("checkout", body);
    assert.equal(result.method, method);
    assert.equal(result.payment, "offline");
    assert.equal(result.state, "Pending");
    assert(!result.bank && !result.redirect);
    assert.equal((await customer("history")).orders[0].method, method);
    assert.equal((await staff("dashboard")).orders[0].method, method);
    await customer("resume", { id: result.id }, 400);
    await customer("cancel", { id: result.id });
  }
  const buyer = client();
  await buyer("session");
  const gear = imported.find((p) => p.slug === "bell-racing-k1-sport-sa2025");
  const option = gear.variants.find((v) => v.stock);
  const testOrder = await buyer("checkout", {
    ...order,
    lines: [{ id: option.id, qty: 1 }],
    key: randomUUID(),
    total: gear.price,
  });
  assert.equal(testOrder.state, "Pending");
  assert.equal(testOrder.total, 59995);
  console.log("Imported Bell Racing K1 Sport checkout passed.");
  await buyer("cancel", { id: testOrder.id });
  const slugs = new Set(),
    ids = new Set();
  for (const p of catalog.filter((p) => p.status === "Published")) {
    assert(!slugs.has(p.slug));
    slugs.add(p.slug);
    const page = await fetch(base + "/products/" + p.slug);
    assert(page.ok, p.slug);
    const html = await page.text();
    const image = html.match(/<img[^>]+src="(\/[^"]+\.webp)[^"]*"/i)?.[1];
    assert(image, p.slug + " image");
    const response = await fetch(base + image);
    assert(response.ok, p.slug + " image");
    await response.arrayBuffer();
    for (const v of p.variants) {
      assert(!ids.has(v.id));
      ids.add(v.id);
    }
  }
  console.log(
    "Guest privacy, unpaid orders, idempotency, stock, cancellation and staff controls passed.",
    slugs.size,
    "families.",
    ids.size,
    "SKUs.",
  );
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  server.close();
  await app.close();
}
