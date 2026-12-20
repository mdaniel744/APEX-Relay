import { test } from "node:test";
import assert from "node:assert/strict";
import { searchOffer } from "../lib/catalog";
import { importedProducts } from "../lib/imported-products";
import { sizeLabel } from "../lib/size-options";

test("Bell minus and regular helmet sizes retain distinct stock and links", () => {
  const bell = importedProducts().find(
    (p) => p.slug === "bell-racing-xd7-ultra-sa2025",
  )!;
  const minus = bell.variants.find((v) => v.size === "57-")!;
  const regular = bell.variants.find((v) => v.size === "57")!;
  assert.equal(sizeLabel(bell, minus.size), "57 minus");
  assert.equal(sizeLabel(bell, regular.size), "57 cm");
  minus.stock = 0;
  const soldOut = searchOffer(bell, minus.id.toLowerCase())!;
  assert.equal(soldOut.selectedSku, minus.id);
  assert.deepEqual(soldOut.variants, [minus]);
  assert.equal(searchOffer(bell, regular.id)?.selectedSku, regular.id);
  assert.ok(regular.stock > 0);
});
