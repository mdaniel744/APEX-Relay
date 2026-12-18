import test from "node:test";
import assert from "node:assert/strict";
import {
  seed,
  activePrice,
  matching,
  search,
  stock,
  group,
} from "../lib/catalog";
import {
  cancel,
  expire,
  quote,
  move,
  kitValid,
  type Order,
} from "../lib/commerce";
import { validateEvidence, exampleSchema, checkGTIN } from "../lib/channel";
import { feed } from "../lib/merchant";
const single = [{ id: "LEAN-38", qty: 1 }];
test("Stock and sizes are selected at SKU level", () => {
  const ps = seed();
  assert.equal(quote(ps, single, "90210", "CA").total, 160000);
  assert.throws(() => quote(ps, [{ id: "LEAN-42", qty: 1 }], "90210", "CA"));
  assert.throws(() => quote(ps, [{ id: "LEAN-18", qty: 1 }], "90210", "CA"));
});
test("Sales revert at the end of the promotion", () => {
  const p = seed()[0];
  assert.equal(activePrice(p), 64900);
  assert.equal(activePrice(p, p.end!), 74900);
});
test("Separate sizes and inventory for a bundle", () => {
  const ps = seed(),
    p = ps.find((x) => x.slug === "set-0")!,
    l = [
      { id: "SET-0-ONE", qty: 1, parts: ["SPRINT-S", "GRIP-XL", "SHIFT-44"] },
    ];
  assert.equal(quote(ps, l, "10001", "NY").subtotal, 89900);
  ps.find((x) => x.slug === "grip")!.variants.forEach((v) => (v.stock = 0));
  assert.equal(stock(p, ps), 0);
  assert.throws(() => quote(ps, l, "10001", "NY"));
});
test("Shared components cannot be oversold", () => {
  const ps = seed(),
    p = ps.find((x) => x.slug === "grip")!;
  p.variants[0].stock = 1;
  assert.throws(() =>
    quote(
      ps,
      [
        { id: "SET-0-ONE", qty: 1, parts: ["SPRINT-S", "GRIP-XS", "SHIFT-44"] },
        { id: "GRIP-XS", qty: 1 },
      ],
      "10001",
      "NY",
    ),
  );
});
test("Unpaid cancellation releases stock only once", () => {
  const ps = seed(),
    totals = quote(ps, single, "10001", "NY");
  const o = {
    totals,
    state: "Pending",
    payment: "offline",
    refund: 0,
  } as Order;
  move(ps, totals.usage, -1);

  cancel(ps, o);
  assert.equal(o.refund, 0);
  assert.throws(() => cancel(ps, o));
  assert.equal(ps.find((x) => x.slug === "lean")!.variants[1].stock, 7);
});
test("Last unit held until reservation expires", () => {
  const ps = seed();
  ps.find((x) => x.slug === "lean")!.variants[1].stock = 1;
  const totals = quote(ps, single, "10001", "NY");
  move(ps, totals.usage, -1);
  assert.throws(() => quote(ps, single, "10001", "NY"));
  expire(ps, [{ state: "Pending", expires: 1, totals } as Order]);
  assert(quote(ps, single, "10001", "NY"));
});
test("Radio routing and cable delta", () => {
  const ps = seed(),
    kit = [
      "RADIO-0-ONE",
      "CREW-0-ONE",
      "STRAIGHT-ONE",
      "MIC-0-ONE",
      "PUSH-ONE",
    ];
  assert(kitValid(ps, kit));
  const bill = () =>
    quote(
      ps,
      kit.map((id) => ({ id, qty: 1 })),
      "10001",
      "NY",
    );
  const t = bill();
  kit[2] = "COIL-ONE";
  assert.equal(bill().total - t.total, 2500);
  kit[1] = "CREW-1-ONE";
  assert(!kitValid(ps, kit));
});
test("Fit, category cross-listing, part search", () => {
  assert.equal(matching("V1", "V2"), "Incompatible");
  assert.equal(matching("", "V2"), "Check with us");
  assert(search(seed()[0], "v1 sol 54"));
  const p = seed().find((p) => p.slug === "k-blue")!;
  assert(group(p, "helmets") && group(p, "karting"));
});
test("Delivery boundaries and exclusions", () => {
  const ps = seed(),
    rate = (n: number) =>
      quote(
        [{ ...ps[0], price: n, was: undefined }],
        [{ id: "V1-SOL-54", qty: 1 }],
        "90210",
        "CA",
      ).shipping;
  assert.equal(rate(29999), 1295);
  assert.equal(rate(30000), 0);
  assert.equal(
    quote(ps, [{ id: "BUCKET-REGULAR", qty: 1 }], "10001", "NY").shipping,
    14900,
  );
  assert.throws(() => quote(ps, single, "99501", "AK"));
});
test("No live products or identifiers from research; preview XML escapes text", () => {
  const ps = seed();
  assert(!feed(ps).includes("<item>"));
  ps[0].name = "A & B";
  const s = feed(ps, true);
  for (const t of [
    "A &amp; B",
    "<g:structured_title>",
    "<g:variant_option>",
    "<g:is_bundle>yes",
    "<g:availability>out_of_stock",
    "<g:sale_price>",
  ])
    assert(s.includes(t));
  assert(!s.includes("g:gtin"));
  assert.throws(() => feed([ps[0], ps[0]], true));
});
test("Review blocks missing proof and isolates schema examples", () => {
  const p = seed()[0];
  assert(validateEvidence(p).length > 3);
  assert.equal(checkGTIN("00000000"), false);
  const schema = exampleSchema(p);
  assert(JSON.stringify(schema).includes("V1-SOL-54"));
});
