import assert from "node:assert/strict";
import { createServer } from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import next from "next";
// This crawl exercises the local demo catalog, including purchasable preview
// variants. tests/indexing.mjs checks the linked, reservation-only catalog.
Object.assign(process.env, {
  APEX_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "relay-seo-")),
  APEX_ORIGIN: "",
  APEX_ECOM_STORE_ID: "",
  APEX_ECOM_ANON_KEY: "",
  APEX_ECOM_REQUIRED: "0",
  APEX_SEARCH_PREVIEW: "0",
  APEX_INVOICE_ORDERS: "false",
  DATABASE_URL: "",
  APEX_PUBLIC_STORE: "false",
  APEX_CATALOG_VERIFIED: "false",
  APEX_LIVE_PAYMENTS: "false",
  STRIPE_SECRET_KEY: "",
  STRIPE_WEBHOOK_SECRET: "",
  SALES_TAX_BPS: "{}",
});
const app = next({ dev: false, hostname: "127.0.0.1" });
await app.prepare();
const server = createServer(app.getRequestHandler());
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = "http://127.0.0.1:" + server.address().port;
const get = async (url) => {
  assert(url.startsWith(base + "/"), "Unexpected origin " + url);
  const r = await fetch(url);
  assert.equal(r.status, 200, url);
  return r.text();
};
try {
  const sitemap = await get(base + "/sitemap.xml");
  const urls = Array.from(
    sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
    (m) => m[1],
  );
  assert.equal(urls.length, new Set(urls).size);
  const audit = [],
    titles = new Set(),
    descriptions = new Set(),
    images = new Set(),
    skus = new Set();
  const imported = JSON.parse(fs.readFileSync("lib/assortment.json", "utf8"));
  const productUrls = urls.filter((url) => url.includes("/products/"));
  assert.equal(productUrls.length, 52 + imported.length);
  for (const item of imported)
    assert(productUrls.includes(base + "/products/" + item.slug), item.slug);
  for (const url of urls) {
    const html = (await get(url)).split("<script>self.__next_f")[0];
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const canonical = html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
    const desc = html.match(/<meta name="description" content="([^"]+)"/)?.[1];
    assert.equal(canonical, url, "canonical " + url);
    assert.ok(title && desc, "missing search metadata " + url);
    assert.equal(
      (html.match(/<h1[ >]/g) || []).length,
      1,
      "heading count " + url,
    );
    assert(
      !/private demo|simulated payment|demonstration|fixture inventory/i.test(
        html,
      ),
      "stale preview text " + url,
    );
    if (/\/motorcycle\/(?:helmet-styles|jackets)\/[^/]+$/.test(url)) {
      assert.doesNotMatch(
        html,
        /product:price:|"@type":"(?:Aggregate)?Offer"/,
        url,
      );
      assert.match(html, /"@type":"WebPage"/, url);
    }
    if (!url.includes("/products/")) continue;
    assert(!titles.has(title), "duplicate title " + url);
    titles.add(title);
    assert(!descriptions.has(desc), "duplicate description " + url);
    descriptions.add(desc);
    const scripts = Array.from(
      html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
      ),
      (m) => JSON.parse(m[1]),
    );
    const p = scripts.find(
      (s) => s["@type"] === "Product" || s["@type"] === "ProductGroup",
    );
    assert(
      p && scripts.some((s) => s["@type"] === "BreadcrumbList"),
      "schema " + url,
    );
    assert(
      html.includes('property="og:image"') &&
        html.includes('name="twitter:card"'),
      "social image " + url,
    );
    assert(
      html.includes("/shop?tag=") && html.includes("/guides/"),
      "links " + url,
    );
    const pictures = Array.from(
      html.matchAll(/<img [^>]*src="\/gear\/[^>]+>/g),
      (m) => m[0],
    );
    assert(pictures.length > 0, url);
    for (const i of pictures)
      assert(
        / alt="[^"]+"/.test(i) && / title="[^"]+"/.test(i),
        url + " untitled " + i,
      );
    for (const image of p.image) {
      assert.ok(/\/gear\/[a-z0-9]+-[a-z0-9-]+\.webp$/.test(image), image);
      images.add(image);
    }
    for (const v of p.hasVariant || [p]) {
      assert.equal(v.url, url + "?variant=" + encodeURIComponent(v.sku));
      assert(!skus.has(v.sku));
      skus.add(v.sku);
      assert.equal(v.offers.priceCurrency, "USD");
      assert.equal(v.offers.url, v.url);
      assert(
        [
          "https://schema.org/InStock",
          "https://schema.org/OutOfStock",
        ].includes(v.offers.availability),
      );
      assert(Number(v.offers.price) > 0);
    }
    audit.push({
      path: url.slice(base.length),
      title,
      description: desc,
      variants: (p.hasVariant || [p]).length,
      imageCount: p.image.length,
    });
  }
  for (const url of images) {
    const r = await fetch(url);
    assert.equal(r.status, 200, url);
    assert(r.headers.get("content-type").includes("image/webp"));
    await r.arrayBuffer();
  }
  assert.equal(skus.size, 206 + imported.flatMap((p) => p.variants).length);
  for (const item of imported)
    for (const variant of item.variants)
      assert(skus.has(variant.sku), variant.sku);
  fs.mkdirSync("test-output", { recursive: true });
  fs.writeFileSync(
    "test-output/seo-crawl.json",
    JSON.stringify(audit, null, 2),
  );
  console.log(
    urls.length +
      " canonical URLs, " +
      titles.size +
      " product families, " +
      skus.size +
      " unique offers and " +
      images.size +
      " named images passed.",
  );
} finally {
  server.closeAllConnections();
  server.close();
  await app.close();
}
