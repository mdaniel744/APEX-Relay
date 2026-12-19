import { test } from "node:test";
import assert from "node:assert/strict";
import sharp from "sharp";
import { brands, brandPath } from "../lib/brands";
import { quote } from "../lib/commerce";
import { group, picture, search, leaves } from "../lib/catalog";
import { importedProducts } from "../lib/imported-products";
import { productContent } from "../lib/product-content";
import { merchantIssues } from "../lib/publication";
import rows from "../lib/assortment.json";

test("Each researched model has a real local product, named photograph, price and checkout option", async () => {
  const items = importedProducts();
  const keys = new Set(items.map((p) => p.brand + "/" + p.sourceModel));
  const skuSet = new Set<string>();
  const titles = new Set<string>();
  assert.equal(items.length, 91);
  assert.equal(new Set(items.map((p) => p.brand)).size, 23);
  assert.equal(new Set(items.map((p) => p.photo)).size, items.length);
  for (const brand of brands)
    for (const model of brand.models)
      assert(keys.has(brand.name + "/" + model.name), model.name);
  for (const p of items) {
    const row = rows.find((r) => r.slug === p.slug)!;
    assert(
      row.source.startsWith("https://") &&
        row.photoSource.startsWith("https://"),
    );
    assert(
      Object.hasOwn(leaves, p.cat) &&
        group(p, p.cat) &&
        group(p, brandPath(p.brand)) &&
        group(p, "shop"),
    );
    assert(search(p, p.sourceModel!), p.slug);
    const copy = productContent(p);
    assert(!titles.has(copy.metaTitle));
    titles.add(copy.metaTitle);
    assert(copy.tags.includes(p.brand) && copy.imageAlt && copy.imageTitle);
    const file = picture(p.photo);
    assert.equal(file, "/gear/" + p.slug + ".webp");
    const img = await sharp("public" + file).metadata();
    assert.equal(img.format, "webp");
    assert(Math.max(img.width, img.height) >= 260);
    assert(p.price > 0 && p.variants.some((v) => v.stock > 0));
    assert(merchantIssues(p).length);
    for (const v of p.variants) {
      assert(!skuSet.has(v.id));
      skuSet.add(v.id);
      const run = () => quote(items, [{ id: v.id, qty: 1 }], "10001", "NY");
      if (!v.stock) {
        assert.throws(run);
        continue;
      }
      const cart = run();
      assert.equal(cart.lines[0].id, v.id);
      assert.equal(cart.subtotal, p.price);
      assert.equal(
        cart.freight,
        p.cat === "vehicle-safety/seats" && p.sourceModel !== "Seat Back Brace",
      );
    }
  }
  assert.equal(skuSet.size, 418);
});
