import { createServer } from "node:http";
import next from "next";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import catalog from "../lib/ecom-catalog.ts";
import storage from "../lib/storage.ts";

import { origin, auditIndexing } from "../deploy/indexing.mjs";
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
const storeId = randomUUID();
Object.assign(process.env, {
  APEX_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "apex-index-")),
  APEX_ECOM_STORE_ID: storeId,
  APEX_ECOM_ANON_KEY: anonFixture(),
  APEX_ORIGIN: origin,
  APEX_PUBLIC_STORE: "false",
  APEX_LIVE_PAYMENTS: "false",
  APEX_CATALOG_VERIFIED: "false",
  APEX_SEARCH_PREVIEW: "0",
  DATABASE_URL: "",
  APEX_GOOGLE_FEED: "false",
});
const { rows } = catalog.catalogPlan(storage.initial().products, storeId);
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
  const { paths, skus } = await auditIndexing(localBase, local);
  assert(paths.has("/shop?page=2"));
  for (const p of rows.product_families)
    assert(paths.has("/products/" + p.slug), p.slug);
  for (const p of rows.products) assert(skus.has(p.sku), p.sku);
} catch (error) {
  console.error(String(error).slice(0, 680));
  process.exitCode = 1;
} finally {
  server.close();
  await app.close();
  globalThis.fetch = local;
}
