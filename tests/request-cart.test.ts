import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Bag, Context, type Store } from "../app/bag";
import { GearDetail } from "../app/gear-detail";
import { money, seed, type Line } from "../lib/catalog";
import { canCheckout, validLine } from "../lib/cart";
import { quote } from "../lib/commerce";
import { requestGear, requestModels } from "../lib/gear-data";
import { requestPath } from "../lib/sourcing";
import {
  addRequestLine,
  quantityLimit,
  requestKey,
  requestLimit,
  requestLines,
  requestMessage,
  resolveRequests,
  type RequestLine,
} from "../lib/request-cart";

const jacket = {
  slug: "revit-tornado-4-h2o-jacket",
  color: "Sand/Black",
  size: "3XL",
};
const helmet = { slug: "agv-k1-s-helmet", color: "White", size: "2XL" };
const selections = requestGear.flatMap(({ slug, variants }) =>
  variants.map(({ color, size }) => ({ slug, color, size })),
);

test("all 567 public gear selections survive cart storage and link to the exact finish and size", () => {
  assert.equal(new Set(selections.map(requestKey)).size, 567);
  for (const choice of selections) {
    const saved = addRequestLine([], choice);
    const resolved = resolveRequests(
      JSON.parse(JSON.stringify(saved)),
      requestModels,
    );
    assert.deepEqual(requestLines(resolved), [{ ...choice, qty: 1 }]);
    const gear = requestGear.find((g) => g.slug === choice.slug)!;
    const [row] = resolved;
    const url = new URL(row.link, "https://www.apexrelaysports.com");
    assert.equal(url.pathname, requestPath(gear));
    assert.equal(url.searchParams.get("color"), choice.color);
    assert.equal(url.searchParams.get("size"), choice.size);
    assert.equal(row.model.priceCents, gear.priceCents);
    assert.equal(
      row.image,
      gear.photos.find((p) => p.color === choice.color)?.url,
    );
    assert.equal(validLine(row), false);
    assert.equal(validLine(saved[0]), false);
  }
});

test("invalid, stale or forged request data cannot supply a price, image, link or order SKU", () => {
  const clean = { ...jacket, qty: 2 };
  const junk = [
    null,
    false,
    "invalid",
    { id: "LEAN-38", qty: 1 },
    { ...clean, slug: "LEAN-38" },
    { ...clean, slug: "withdrawn-model" },
    { ...clean, color: "Unknown" },
    { ...clean, size: "XS" }, // XS exists on Black/Anthracite only.
    { ...clean, size: "" },
    { ...clean, size: [jacket.size] },
  ];
  assert.deepEqual(resolveRequests(junk, requestModels), []);
  assert.deepEqual(resolveRequests(clean, requestModels), []);
  for (const qty of [null, "2", 0, -1, 1.5, NaN, Infinity, quantityLimit + 1])
    assert.deepEqual(resolveRequests([{ ...clean, qty }], requestModels), []);
  const forged = {
    ...clean,
    id: "LEAN-38",
    sku: "LEAN-38",
    parts: ["LEAN-38"],
    model: { priceCents: 1 },
    priceCents: 1,
    link: "/checkout",
    image: "untrusted",
  };
  const resolved = resolveRequests([forged, clean], requestModels);
  assert.deepEqual(resolved, resolveRequests([clean], requestModels));
  assert.deepEqual(requestLines(resolved), [clean]);
  assert.equal(validLine(resolved[0]), false);
});

test("only identical selections merge, and line and quantity limits are independent", () => {
  const otherSize = { ...jacket, size: "XL" };
  const otherColor = { ...jacket, color: "Silver/Black" };
  const rows = [jacket, otherSize, otherColor, helmet].reduce<RequestLine[]>(
    addRequestLine,
    [],
  );
  const next = addRequestLine(rows, jacket);
  assert.deepEqual(
    next.map((r) => r.qty),
    [2, 1, 1, 1],
  );
  assert.equal(rows[0].qty, 1);
  const full = selections.slice(0, requestLimit).map((s) => ({ ...s, qty: 1 }));
  assert.equal(addRequestLine(full, full[0])[0].qty, 2);
  assert.throws(() => addRequestLine(full, selections[requestLimit]));
  assert.throws(() =>
    addRequestLine([{ ...helmet, qty: quantityLimit }], helmet),
  );
});

test("the longest valid request fits the support ticket body with exact item details", () => {
  const selected = selections
    .map((s) => {
      const [item] = resolveRequests(
        [{ ...s, qty: quantityLimit }],
        requestModels,
      );
      return { item, length: requestMessage([item]).length };
    })
    .sort((a, b) => b.length - a.length)
    .map(({ item }) => item);
  const resolved = resolveRequests(selected, requestModels);
  assert.equal(resolved.length, requestLimit);
  const body = requestMessage(resolved);
  assert.ok(body.length <= 3000);
  for (const { model, size, color, qty } of resolved)
    assert.ok(
      body.includes(
        [qty + " × " + model.name, color, "Size " + size, model.slug].join(
          " | ",
        ),
      ),
    );
});

function store(cart: Line[]): Store {
  const requests = resolveRequests([{ ...helmet, qty: 2 }], requestModels);
  return {
    all: seed(),
    requests,
    requestCount: 2,
    cart,
    compare: [],
    warning: "",
    ready: true,
    regions: ["OR"],
    holdsOnly: true,
    inventoryUnavailable: false,
    addRequest() {},
    saveRequests: () => true,
    add() {},
    save() {},
    open() {},
    pick() {},
  };
}

test("helmets and jackets explain the cart request before checkout", () => {
  for (const { slug, color, size } of [jacket, helmet]) {
    const gear = requestGear.find((g) => g.slug === slug)!;
    const html = renderToStaticMarkup(
      createElement(
        Context.Provider,
        { value: store([]) },
        createElement(GearDetail, {
          gear,
          initialColor: color,
          initialSize: size,
        }),
      ),
    );
    assert.match(
      html,
      /<button[^>]*aria-describedby="request-terms"[^>]*>[^]*?Add to cart\s*<\/button>/,
    );
    assert.match(html, /id="request-terms">[^<]*stock[^<]*price[^<]*delivery/i);
    assert.match(html, /Estimated/);
    assert.doesNotMatch(html, /Check availability|href="\/checkout"|Buy now/);
  }
});

function renderBag(cart: Line[], drawer: boolean) {
  return renderToStaticMarkup(
    createElement(
      Context.Provider,
      { value: store(cart) },
      createElement(Bag, drawer ? { close() {} } : {}),
    ),
  );
}

test("the cart page and drawer keep request estimates outside order totals and checkout", () => {
  const estimate = money(
    requestModels.find((m) => m.slug === helmet.slug)!.priceCents * 2,
  );
  const order = [{ id: "LEAN-38", qty: 1 }];
  assert.equal(canCheckout(order, seed()), true);
  const subtotal = money(quote(seed(), order, "10001", "NY").subtotal);
  for (const drawer of [false, true]) {
    const requests = renderBag([], drawer);
    assert.match(requests, /Request stock and price/);
    assert.ok(requests.includes(estimate));
    assert.doesNotMatch(
      requests,
      /Your cart is empty|href="\/checkout"|Reserve for 24 hours/,
    );
    const mixed = renderBag(order, drawer);
    assert.match(mixed, /href="\/checkout"/);
    assert.ok(mixed.includes(estimate));
    const summary = mixed
      .split(drawer ? "purchase-mini-base" : "purchase-totals")
      .at(-1)!;
    assert.ok(summary.includes(subtotal));
    assert.ok(!summary.includes(estimate));
  }
});
