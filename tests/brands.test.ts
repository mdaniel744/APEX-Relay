import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { brandFor, brandPath, brands, matchingBrands } from "../lib/brands";
import { leaves, titleFor } from "../lib/catalog";
import { routeMeta, sitemapPaths } from "../lib/seo";

test("Each guide has a unique, crawlable brand URL and a local WebP mark", async () => {
  const paths = sitemapPaths([]);
  const names = new Set(),
    slugs = new Set(),
    descriptions = new Set();
  for (const brand of brands) {
    const path = brandPath(brand.name);
    assert.match(brand.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert(!names.has(brand.name) && !slugs.has(brand.slug));
    slugs.add(brand.slug);
    names.add(brand.name);
    assert.equal(brandFor(path), brand);
    assert.equal(titleFor(path), brand.name);
    assert(paths.includes(path));
    assert.equal(brand.logo, "/brands/" + brand.slug + ".webp");
    const mark = await sharp("public" + brand.logo).metadata();
    assert.equal(mark.format, "webp");
    assert(mark.width >= 100 && mark.height > 20);
    const meta = routeMeta("https://example.com", path, [], {});
    assert.equal(meta.alternates?.canonical, "https://example.com/" + path);
    assert.equal(meta.description, brand.description);
    assert(!descriptions.has(meta.description));
    descriptions.add(meta.description);
    assert(!meta.other?.["product:price:amount"]);
  }
  assert.equal(brandPath("Vector"), "brands/vector");
  assert.equal(brandFor("brands/unknown"), undefined);
});
test("Guide models stay separate from priced products and map to equipment types", () => {
  for (const brand of brands) {
    assert(brand.models.length);
    assert.equal(
      new Set(brand.models.map((m) => m.name)).size,
      brand.models.length,
    );
    for (const model of brand.models) {
      assert.deepEqual(Object.keys(model).sort(), [
        "category",
        "detail",
        "name",
      ]);
      assert(
        Object.hasOwn(leaves, model.category) ||
          model.category === "motorcycle/helmets",
      );
      assert(matchingBrands(model.name).includes(brand));
    }
  }
});
test("Search keeps car, kart and off-road results distinct", () => {
  const slugs = (q: string, dept = "") =>
    matchingBrands(q, dept).map((b) => b.slug);
  assert.deepEqual(slugs("fly formula", "motorcycle"), ["fly-racing"]);
  assert.deepEqual(slugs("RS7-K", "karting"), ["bell-racing"]);
  assert.deepEqual(slugs("RS7-K", "motorcycle"), []);
  assert.deepEqual(slugs("HJC", "karting"), []);
  assert.deepEqual(slugs("g force rookie"), ["g-force"]);
  assert.deepEqual(slugs("trac com v4"), ["racecom"]);
  assert.deepEqual(slugs("I/O Port"), ["io-port"]);
});
