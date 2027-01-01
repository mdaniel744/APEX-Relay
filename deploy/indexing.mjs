import assert from "node:assert/strict";
export const origin = "https://www.apexrelaysports.com";
const canonical = (html) =>
  html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
function schemasFor(html) {
  return Array.from(
    html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g),
    (m) => JSON.parse(m[1]),
  );
}
function assertNoSale(html, path) {
  assert.doesNotMatch(html, /product:price:|itemprop="offers"/, path);
  assert.doesNotMatch(
    JSON.stringify(schemasFor(html)),
    /"offers":|"@type":"(?:Aggregate)?Offer"/,
    path,
  );
}
export function checkVariantPage(html, variant, checkout) {
  const { path, sku, price } = variant;
  assert.equal(canonical(html), origin + path.split("?")[0], sku);
  assert.match(html, /<meta name="robots" content="index, follow"/, sku);
  const main = html
    .split("<main")[1]
    ?.split("</main>")[0]
    ?.replaceAll("<!-- -->", "");
  assert(main?.includes("SKU " + sku), sku + " was not selected");
  const dollars = (price / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
  assert(main.includes(dollars), sku + " missing price " + dollars);
  if (!checkout) assertNoSale(html, path);
}
export async function auditIndexing(localBase = origin, local = fetch) {
  const fetchPage = async (path, privatePage = false) => {
    const res = await local(localBase + path, {
      headers: { "user-agent": "Googlebot" },
      redirect: "manual",
      signal: AbortSignal.timeout(30000),
    });
    const text = await res.text();
    assert.equal(res.status, 200, path);
    const block = res.headers.get("x-robots-tag") || "";
    assert.equal(
      /noindex|none/i.test(block),
      privatePage,
      path + " robots header " + block,
    );
    return text.split("<script>self.__next_f")[0];
  };
  const health = JSON.parse(await fetchPage("/api/health", true));
  assert.equal(health.catalogSource, "ecom");
  assert(
    health.visibleVariants > 0 && health.visibleProducts > 0,
    "No ECOM products available",
  );
  const robots = await fetchPage("/robots.txt");
  const groups = robots
    .trim()
    .toLowerCase()
    .split(/\r?\n\s*\r?\n/);
  for (const agent of ["googlebot", "googlebot-image"]) {
    const rules = groups.filter((group) =>
      group.split(/\r?\n/).includes("user-agent: " + agent),
    );
    assert.equal(rules.length, 1, "Expected a robots.txt group for " + agent);
    assert.match(rules[0], /^allow: \/$/m, agent);
    assert.doesNotMatch(rules[0], /^disallow: *\S/m, agent);
  }
  assert(!/^Disallow: \/\s*$/im.test(robots));
  assert(robots.includes("Sitemap: " + origin + "/sitemap.xml"));
  const sitemap = await fetchPage("/sitemap.xml");
  const urls = Array.from(
    sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
    (m) => m[1],
  );
  const paths = new Set(
    urls.map((u) => {
      assert(u.startsWith(origin + "/"));
      return u.slice(origin.length);
    }),
  );
  assert.equal(paths.size, urls.length);
  for (const path of [
    "/",
    "/about",
    "/support",
    "/contact",
    "/shipping",
    "/returns",
    "/terms",
    "/privacy",
    "/accessibility",
    "/shop",
    "/brands",
  ])
    assert(paths.has(path), path);
  assert.equal(
    [...paths].filter((p) => p.startsWith("/products/")).length,
    health.visibleProducts,
    "Product count in sitemap",
  );
  // Reservations have no Offer markup. Trace every public SKU independently
  // through the same store-scoped source ECOM uses to generate the XML.
  const { checkout, variants } = JSON.parse(
    await fetchPage("/api/merchant/variants", true),
  );
  assert.equal(typeof checkout, "boolean");
  assert.equal(variants.length, health.visibleVariants);
  const bySku = new Map();
  const families = new Set();
  for (const v of variants) {
    const family = v.path.split("?")[0];
    assert.match(family, /^\/products\/[a-z0-9-]+$/);
    assert(paths.has(family), v.path);
    assert.equal(v.path, family + "?variant=" + encodeURIComponent(v.sku));
    assert(!bySku.has(v.sku), v.sku);
    assert(Number.isSafeInteger(v.price) && v.price > 0, v.sku);
    assert.equal(typeof v.available, "boolean");
    if (!checkout) assert.equal(v.available, false, v.sku);
    bySku.set(v.sku, v);
    families.add(family);
  }
  assert.equal(families.size, health.visibleProducts);
  const links = new Map();
  const offerSkus = new Set();
  const errors = [];
  for (const path of paths) {
    const html = await fetchPage(path);
    if (path === "/") {
      const head = html
        .split(/<body\b/i)[0]
        .match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1];
      const googleTags = Array.from(
        (head ?? "").matchAll(
          /<meta name="google-site-verification" content="([^"]+)"\s*\/?>/g,
        ),
        (match) => match[1],
      );
      for (const token of [
        "Z7RysG0iJs4HEqtqEg3iwLK8Qkhmv-RmgUkPXxyP6tw",
        "GwjDWzh8ZodF-WWkICtU3oqItA6VnTWRbMTUio-iimk",
      ]) {
        assert.equal(
          googleTags.filter((value) => value === token).length,
          1,
          "Expected exactly one homepage verification tag for " + token,
        );
      }
      console.log("Both Google verification tags are in the homepage head.");
    }
    assert.equal(canonical(html), origin + path, path);
    assert.match(html, /<meta name="robots" content="index, follow"/, path);
    assert.match(
      html,
      /<meta name="googlebot" content="index, follow, max-image-preview:large"/,
      path,
    );
    assert.doesNotMatch(
      html,
      /<meta name="(?:googlebot|robots)"[^>]*noindex/i,
      path,
    );
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, path);
    const footer = html.match(/<footer[^>]*>([\s\S]*?)<\/footer>/)?.[1];
    assert(
      footer?.includes("footerPolicies") &&
        footer.includes('href="/terms"') &&
        footer.includes('href="/privacy"'),
      path,
    );
    assert.doesNotMatch(
      footer,
      /href="\/admin"|staff access|reduce motion|contiguous us ground delivery/i,
    );
    const targets = new Set();
    for (const [, href] of html.matchAll(/<a\s[^>]*?href="(\/[^"]*)"/g)) {
      const u = new URL(href.replaceAll("&amp;", "&"), origin);
      const page = Number(u.searchParams.get("page"));
      targets.add(u.pathname + (page > 1 ? "?page=" + page : ""));
    }
    links.set(path, targets);
    if (/^\/motorcycle\/(?:helmet-styles|jackets)\/[^/]+$/.test(path)) {
      assertNoSale(html, path);
      const page = schemasFor(html).find((s) => s["@type"] === "WebPage");
      assert.equal(page?.url, origin + path);
      assert(page.name && page.description && page.image?.length, path);
    }
    if (path.startsWith("/products/")) {
      const schemas = schemasFor(html);
      assert(
        schemas.some((s) => s["@type"] === "BreadcrumbList"),
        path,
      );
      if (!checkout) {
        assertNoSale(html, path);
        const page = schemas.find((s) => s.url === origin + path);
        assert(page?.name && page.description && page.image?.length, path);
        assert(
          page["@type"] === "WebPage" ||
            (page["@type"] === "Product" &&
              page.aggregateRating?.reviewCount > 0),
          path,
        );
        continue;
      }
      const item = schemas.find((s) =>
        ["Product", "ProductGroup"].includes(s["@type"]),
      );
      assert(item, path);
      for (const v of item.hasVariant || [item]) {
        assert(
          [
            "https://schema.org/InStock",
            "https://schema.org/OutOfStock",
          ].includes(v.offers.availability),
          v.sku,
        );
        const row = bySku.get(v.sku);
        assert(row, v.sku);
        assert.equal(v.offers.url, origin + row.path);
        assert.equal(v.offers.priceCurrency, "USD");
        assert.equal(v.gtin, row.gtin, v.sku);
        assert.equal(v.mpn, row.mpn, v.sku);
        assert.equal(v.offers.price, (row.price / 100).toFixed(2));
        assert.equal(
          v.offers.availability === "https://schema.org/InStock",
          row.available,
          v.sku,
        );
        assert.equal(v.url, origin + path + "?variant=" + v.sku);
        assert(!offerSkus.has(v.sku));
        offerSkus.add(v.sku);
      }
    }
  }
  const privatePaths = [
    "/admin",
    "/checkout",
    "/cart",
    "/account",
    "/orders/track",
    "/returns/start",
    "/order-confirmation",
    "/compare",
    "/search",
  ];
  for (const page of privatePaths) {
    assert(!paths.has(page));
    assert.match(
      await fetchPage(page, true),
      /<meta name="robots" content="noindex/,
      page,
    );
  }
  const reached = new Set(["/"]);
  for (const p of reached)
    for (const to of links.get(p) ?? []) {
      if (paths.has(to)) reached.add(to);
      else if (!privatePaths.includes(to)) errors.push(p + " links to " + to);
    }
  assert.deepEqual(
    [...new Set(errors)].slice(0, 10),
    [],
    "broken public links",
  );
  assert.deepEqual(
    [...paths].filter((p) => !reached.has(p)),
    [],
    "unlinked public pages",
  );
  assert.equal(offerSkus.size, checkout ? health.visibleVariants : 0);
  const scanAll = localBase === origin && process.env.APEX_CHECK_OFFERS === "1";
  for (const row of scanAll ? variants : variants.slice(0, 1))
    checkVariantPage(await fetchPage(row.path), row, checkout);
  const filter = await fetchPage("/shop?available=1");
  assert.match(filter, /<meta name="robots" content="noindex, follow"/);
  assert.equal(canonical(filter), origin + "/shop");
  console.log(
    "Passed " +
      paths.size +
      " public URLs, " +
      health.visibleProducts +
      " active models, " +
      bySku.size +
      " variants and " +
      privatePaths.length +
      " non-indexed utility pages.",
  );

  return { paths, skus: new Set(bySku.keys()), bySku, checkout };
}
if (import.meta.main) await auditIndexing();
