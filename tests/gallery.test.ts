import assert from "node:assert/strict";
import test from "node:test";
import { importedProducts } from "../lib/imported-products";
import {
  candidates,
  requestGear,
  gearCards,
  compactCards,
} from "../lib/gear-data";
import market from "../lib/gear-market.json";
import hiddenGear from "../lib/hidden-gear.json";
import { publicContact } from "../lib/business";
import { requestPath, optionsFor } from "../lib/sourcing";
import { withGallery } from "../lib/gallery";
import existing from "../lib/existing-photo-sources.json";

test("models with people in their photos stay off all storefront surfaces", () => {
  const hidden = new Set(hiddenGear);
  for (const items of [candidates, requestGear, gearCards, compactCards]) {
    for (const { slug } of items) assert(!hidden.has(slug), slug);
  }
  for (const item of candidates) {
    for (const photo of item.photos)
      assert.doesNotMatch(photo.view, /on (model|rider)/i, item.slug);
  }
});
test("inquiry prices use exact model comparisons and stay consistent across the storefront", () => {
  const quotes = new Map(Object.entries(market.quotes));
  assert.equal(market.currency, "USD");
  assert.deepEqual(
    new Set(quotes.keys()),
    new Set([...hiddenGear, ...requestGear.map((g) => g.slug)]),
  );
  for (const gear of requestGear) {
    const sample = quotes.get(gear.slug)!;
    assert.equal(sample.length, 3);
    assert.equal(
      new Set(sample.map((q) => new URL(q.url).hostname.replace(/^www\./, "")))
        .size,
      sample.length,
    );
    assert(sample.every((q) => Number.isSafeInteger(q.cents) && q.cents > 0));
    const mean = sample.reduce((sum, q) => sum + q.cents, 0) / sample.length;
    assert.equal(gear.priceCents % 100, 99);
    assert(Math.abs(gear.priceCents - mean * 0.97) <= 50, gear.slug);
    assert(gear.priceCents < mean);
    for (const cards of [gearCards, compactCards]) {
      assert.equal(
        cards.find((c) => c.slug === gear.slug)?.priceCents,
        gear.priceCents,
      );
    }
  }
});
test("saved placeholder addresses are replaced without changing staff contact details", () => {
  const saved = {
    company: "Apex Relay",
    email: "shop@example.com",
    phone: "",
    hours: "",
    address: "123 Example Street, Anytown, USA",
  };
  const updated = publicContact(saved);
  assert.deepEqual(updated, { ...saved, address: publicContact().address });
  assert.notEqual(updated.address, saved.address);
  assert.equal(
    publicContact({ ...saved, address: "New office" }).address,
    "New office",
  );
});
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
