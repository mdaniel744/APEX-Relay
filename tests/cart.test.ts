import assert from "node:assert/strict";
import test from "node:test";
import { addToCart, canCheckout, maxQty, remaining } from "../lib/cart";
import { byId, seed, type Line } from "../lib/catalog";
import { quote } from "../lib/commerce";

const item = { id: "LEAN-38", qty: 1 };
const helmet = { id: "V1-SOL-54", qty: 1 };
const models = seed();
const size = (id: string) =>
  byId(models, id)!.variants.find((v) => v.id === id)!;

test("a stale cart line no longer blocks adding a different in-stock product", () => {
  for (const stale of [
    { id: "DISCONTINUED", qty: 1 },
    { id: "LEAN-42", qty: 1 },
    { ...item, qty: size(item.id).stock + 1 },
  ]) {
    const result = addToCart([stale], [helmet], models);
    assert.ok(result.ok);
    assert.deepEqual(result.lines, [stale, helmet]);
    assert.equal(canCheckout(result.lines, models), false);
    assert.throws(() => quote(models, result.lines, "10001", "NY"));
    assert.equal(canCheckout(result.lines.slice(1), models), true);
    assert.equal(addToCart([], [stale], models).ok, false);
  }
});

test("adding the last unit succeeds once and other sizes remain independent", () => {
  const all = seed();
  const model = byId(all, item.id)!;
  const unit = model.variants.find((v) => v.id === item.id)!;
  unit.stock = 1;
  const first = addToCart([], [item], all);
  assert.ok(first.ok);
  assert.equal(remaining(first.lines, unit), 0);
  assert.equal(maxQty(first.lines, all, 0), 1);
  assert.equal(addToCart(first.lines, [item], all).ok, false);
  assert.deepEqual(first.lines, [item]);
  assert.equal(item.qty, 1);
  const alternate = model.variants.find((v) => v !== unit && v.stock > 0)!;
  const second = addToCart(first.lines, [{ id: alternate.id, qty: 1 }], all);
  assert.ok(second.ok);
  assert.equal(canCheckout(second.lines, all), true);
  assert.equal(quote(all, second.lines, "10001", "NY").lines.length, 2);
});

test("cart additions are atomic and share inventory between sets and individual pieces", () => {
  const all = seed();
  const part = { id: "GRIP-XS", qty: 1 };
  const set = {
    id: "SET-0-ONE",
    qty: 1,
    parts: ["SPRINT-S", part.id, "SHIFT-44"],
  };
  byId(all, part.id)!.variants.find((v) => v.id === part.id)!.stock = 1;
  for (const [first, second] of [
    [set, part],
    [part, set],
  ]) {
    const added = addToCart([], [first], all);
    assert.ok(added.ok);
    assert.equal(addToCart(added.lines, [helmet, second], all).ok, false);
    assert.deepEqual(added.lines, [first]);
    assert.equal(canCheckout([first, second], all), false);
    assert.equal(addToCart([], [first, second], all).ok, false);
  }
  assert.equal(addToCart([], [{ ...set, parts: [] }], all).ok, false);
});

test("line and quantity limits apply after merging duplicates", () => {
  const all = seed();
  byId(all, item.id)!.variants.find((v) => v.id === item.id)!.stock = 30;
  for (const qty of [-1, 0, 0.5, NaN, 21]) {
    const invalid = { ...item, qty };
    assert.equal(addToCart([item], [invalid], all).ok, false);
    assert.equal(canCheckout([invalid], all), false);
  }
  const result = addToCart([{ ...item, qty: 18 }], [item, item], all);
  assert.ok(result.ok);
  assert.deepEqual(result.lines, [{ ...item, qty: 20 }]);
  assert.equal(addToCart(result.lines, [item], all).ok, false);
  const full: Line[] = Array.from({ length: 80 }, (_, i) => ({
    id: "OLD-" + i,
    qty: 1,
  }));
  assert.equal(addToCart(full, [item], all).ok, false);
  assert.equal(canCheckout([], all), false);
});
