import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Context, type Store } from "../app/bag";
import { Detail } from "../app/product";
import { addToCart } from "../lib/cart";
import {
  byId,
  seed,
  selectOffer,
  type Product,
  type Variant,
} from "../lib/catalog";
import {
  colorOptions,
  galleryPhotos,
  variantForColor,
} from "../lib/product-options";

function option(color: string, size: string, stock: number): Variant {
  const id = color.toLowerCase() + "-" + size;
  return {
    id,
    stock,
    size,
    price: color === "Black" ? 39000 : 41000,
    listing: {
      name: "Track gear",
      slug: id,
      color,
      desc: "Test product",
      editorial: {},
      images: ["/" + id + "-front.webp", "/" + id + "-side.webp"],
      imageViews: ["Front", "Side"],
    },
  };
}
function fixture() {
  return {
    ...byId(seed(), "LEAN-38")!,
    variants: [
      option("Black", "38", 1),
      option("Black", "40", 1),
      option("White", "38", 0),
      option("White", "40", 2),
      option("Blue", "42", 0),
      option("Red", "42", 2),
    ],
  };
}

test("color swatches use that color's sizes, photos, prices and stock", () => {
  const p = fixture();
  const { current, choices } = colorOptions(p, p.variants[2]);
  assert.equal(choices.length, 4);
  assert.deepEqual(
    current.variants.map((v) => v.id),
    ["white-38", "white-40"],
  );
  assert.equal(current.name, "White");
  assert.equal(current.image, "/white-38-front.webp");
  assert(current.available);
  assert(!choices[2].available);
  const soldOut = variantForColor(current, "38");
  const available = variantForColor(current, "40");
  assert.equal(addToCart([], [{ id: soldOut.id, qty: 1 }], [p]).ok, false);
  assert.equal(addToCart([], [{ id: available.id, qty: 1 }], [p]).ok, true);
  assert.equal(selectOffer(p, available).price, 41000);
  assert.equal(variantForColor(choices[3], "38").size, "42");
});

test("gallery captions follow the selected offer and omit repeated or blank URLs", () => {
  const p = fixture();
  const white = selectOffer(p, p.variants[3]);
  const photos = galleryPhotos(
    { ...white, images: [...white.images!, "", white.images![0]] },
    "White racing suit",
    "White gear",
  );
  assert.deepEqual(
    photos.map((x) => x.src),
    ["/white-40-front.webp", "/white-40-side.webp"],
  );
  assert.equal(photos[1].alt, "White racing suit, Side");
  assert.equal(photos[0].title, "White gear · Front");
});

function render(p: Product, id: string) {
  const store: Store = {
    all: [p],
    cart: [],
    requestCount: 0,
    requests: [],
    addRequest() {},
    saveRequests() {
      return true;
    },
    compare: [],
    ready: true,
    inventoryUnavailable: false,
    regions: ["OR"],
    holdsOnly: false,
    warning: "",
    save() {},
    add() {},
    open() {},
    pick() {},
  };
  return renderToStaticMarkup(
    createElement(
      Context.Provider,
      { value: store },
      createElement(Detail, { p, id, reviews: [] }),
    ),
  );
}

test("a direct SKU link renders its own color, sizes and gallery on the server", () => {
  const p = fixture();
  const available = render(p, "white-40");
  assert.match(available, /Color · White/);
  assert.match(available, /SKU white-40/);
  assert.match(available, /\$410\.00/);
  assert.match(available, /src="\/white-40-side.webp"/);
  assert.match(available, /Add to cart/);
  assert.doesNotMatch(available, />42<|\/black-38-side.webp/);
  assert.match(render(p, "white-38"), /Out of stock/);
  assert.doesNotMatch(render(p, "white-38"), /Add to cart/);
});

test("single-color demo models retain their original sizes and directional photos", () => {
  const demo = byId(seed(), "LEAN-38")!;
  const { current, choices } = colorOptions(demo, demo.variants[0]);
  assert.equal(choices.length, 1);
  assert.deepEqual(current.variants, demo.variants);
  const html = render(demo, "LEAN-38");
  assert.match(html, /Front view/);
  assert.match(html, /Rear view/);
  assert.match(html, /SKU LEAN-38/);
});
