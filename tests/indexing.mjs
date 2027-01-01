import { createServer } from "node:http";
import next from "next";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import catalog from "../lib/ecom-catalog.ts";
import storage from "../lib/storage.ts";
import seller from "../lib/seller.ts";

import {
  origin,
  auditIndexing,
  checkVariantPage,
} from "../deploy/indexing.mjs";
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
// Match the production tenant check. All catalog requests are served from
// in-memory fixtures below and the only network destination is loopback.
const storeId = seller.apexStoreId;
const testInvoice = process.env.APEX_TEST_INVOICE === "1";
Object.assign(process.env, {
  APEX_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "apex-index-")),
  APEX_ECOM_STORE_ID: storeId,
  APEX_ECOM_ANON_KEY: anonFixture(),
  APEX_ORIGIN: origin,
  APEX_PUBLIC_STORE: "false",
  APEX_LIVE_PAYMENTS: "false",
  APEX_INVOICE_ORDERS: String(testInvoice),
  APEX_ADMIN_KEY: randomUUID(),
  APEX_SECRET: randomUUID(),
  SALES_TAX_BPS: '{"OR":0}',
  APEX_CATALOG_VERIFIED: "false",
  APEX_SEARCH_PREVIEW: "0",
  DATABASE_URL: "",
  APEX_GOOGLE_FEED: "false",
});
const { rows, media } = catalog.catalogPlan(
  storage.initial().products,
  storeId,
);
for (const r of [...rows.products, ...rows.product_families])
  r.status = "active";
for (const r of rows.products) r.stock_quantity = 1;
const local = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input.url || input);
  if (url.hostname === "127.0.0.1") return local(input, init);
  assert.equal(url.origin, catalog.project);
  assert.equal(url.searchParams.get("store_id"), "eq." + storeId);
  assert.equal((init?.method || input.method || "GET").toUpperCase(), "GET");
  const data = rows[url.pathname.split("/").at(-1)];
  assert(data);
  return Response.json(data);
};
const app = next({ dev: false, hostname: "127.0.0.1" });
await app.prepare();
const server = createServer(app.getRequestHandler());
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const localBase = "http://127.0.0.1:" + server.address().port;

try {
  const { paths, skus, bySku, checkout } = await auditIndexing(
    localBase,
    local,
  );
  assert.equal(checkout, testInvoice);
  if (testInvoice) {
    const policy = await (await local(localBase + "/payments")).text();
    assert.match(policy, /Bank transfer by invoice/);
    const terms = await (await local(localBase + "/terms")).text();
    assert.match(terms, /Payment by invoice/);
    const shipping = await (await local(localBase + "/shipping")).text();
    assert.match(shipping.replace(/<!-- -->/g, ""), /We deliver to Oregon/);
  }
  assert(paths.has("/shop?page=2"));
  for (const p of rows.product_families)
    assert(paths.has("/products/" + p.slug), p.slug);
  for (const p of rows.products) assert(skus.has(p.sku), p.sku);

  // Exercise the SKU links exported by ECOM as well as the model URLs in the sitemap.
  const full = process.env.APEX_CHECK_OFFERS === "1";
  const offers = full ? rows.products : rows.products.slice(0, 1);
  const families = new Map(rows.product_families.map((p) => [p.id, p.slug]));
  const google = { headers: { "user-agent": "Googlebot" }, redirect: "manual" };
  for (const { slug, sku, family_id } of offers) {
    const route = "/products/" + slug;
    const res = await local(localBase + route, google);
    await res.arrayBuffer();
    assert.equal(res.status, 308, route);
    const url = new URL(res.headers.get("location"), localBase);
    assert.equal(url.origin, localBase);
    assert.equal(url.pathname, "/products/" + families.get(family_id));
    assert.equal(url.searchParams.get("variant"), sku);
    const row = bySku.get(sku);
    assert.equal(url.pathname + url.search, row.path, sku);
    const detail = await local(url, google);
    const html = (await detail.text()).split("<script>self.__next_f")[0];
    assert.equal(detail.status, 200, sku);
    assert.doesNotMatch(
      detail.headers.get("x-robots-tag") || "",
      /noindex|none/i,
    );
    assert.match(html, /<meta name="googlebot" content="index, follow/, sku);
    assert.doesNotMatch(html, /<meta name="(?:googlebot|robots)"[^>]*noindex/i);
    checkVariantPage(html, row, checkout);
  }
  const images = [...media.keys()].filter((key) => key.includes("/gear/"));
  assert(images.length > 0);
  const files = full ? images : images.slice(0, 1);
  for (const key of files) {
    const file = key
      .slice(key.indexOf("/gear/"))
      .replace(/-[a-f0-9]{16}\.webp$/, ".webp");
    const image = await local(localBase + file, {
      headers: { "user-agent": "Googlebot-Image" },
      redirect: "manual",
    });
    assert.equal(image.status, 200, file);
    assert.equal(image.headers.get("content-type"), "image/webp");
    assert.doesNotMatch(
      image.headers.get("x-robots-tag") || "",
      /noindex|noimageindex|none/i,
    );
    assert(Buffer.from(await image.arrayBuffer()).equals(media.get(key)), file);
  }
  console.log(
    "Checked",
    offers.length,
    "ECOM redirects and landing pages and",
    files.length,
    "local product images.",
  );
} catch (error) {
  console.error(String(error).slice(0, 680));
  process.exitCode = 1;
} finally {
  server.close();
  await app.close();
  globalThis.fetch = local;
}
