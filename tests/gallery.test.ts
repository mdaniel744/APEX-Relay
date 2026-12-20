import assert from "node:assert/strict";
import test from "node:test";
import { importedProducts } from "../lib/imported-products";
import { candidates, requestGear } from "../lib/gear-data";
import { requestPath, optionsFor } from "../lib/sourcing";
import { withGallery } from "../lib/gallery";
import existing from "../lib/existing-photo-sources.json";

test("request-only models have unique paths, exact variants, and distinct photos", () => {
  const paths = new Set<string>();
  for (const gear of requestGear) {
    const path = requestPath(gear);
    assert(!paths.has(path));
    paths.add(path);
    assert(
      !(
        "observedPriceCents" in gear ||
        "source" in gear ||
        "price" in gear ||
        "stock" in gear
      ),
    );
    const source = candidates.find((row) => row.slug === gear.slug)!;
    assert(new Set(source.photos.map((p) => p.url)).size > 1, gear.slug);
    assert.equal(
      gear.variants.length,
      new Set(gear.variants.map((v) => v.color + "|" + v.size)).size,
      gear.slug,
    );
    assert.deepEqual(
      new Set(gear.colors),
      new Set(gear.variants.map((v) => v.color)),
    );
    assert.deepEqual(
      new Set(gear.sizes),
      new Set(gear.variants.map((v) => v.size)),
    );
    for (const p of gear.photos) {
      assert(
        !p.color || gear.colors.includes(p.color),
        gear.slug + " " + p.color,
      );
      assert(p.url.startsWith("https://") || p.url.startsWith("/gear/"));
    }
    for (const color of gear.colors) {
      const options = optionsFor(gear, color);
      assert(options.photos.every((p) => p.color === color));
      assert.deepEqual(
        options.sizes,
        gear.variants.filter((p) => p.color === color).map((v) => v.size),
      );
    }
  }
  assert.equal(paths.size, candidates.length);
});
test("existing galleries preserve SKUs and reject mismatched finishes", () => {
  const products = importedProducts();
  for (const row of existing) {
    const product = products.find((x) => x.slug === row.slug)!;
    assert(product, row.slug);
    const album = withGallery(product, true);
    assert((album.images?.length || 0) > 1, row.slug);
    assert.deepEqual(album.variants, product.variants);
    const other = withGallery({ ...product, color: "Unrelated finish" }, true);
    assert.deepEqual(other.images, product.images);
  }
});
