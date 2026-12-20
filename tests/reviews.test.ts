import assert from "node:assert/strict";
import test from "node:test";
import { seed, type Line } from "../lib/catalog";
import { quote, type Order } from "../lib/commerce";
import {
  moderateReview,
  publicReviews,
  reviewOptions,
  reviewSummary,
  safeReviewText,
  submitReview,
} from "../lib/reviews";

const input = {
  sku: "LEAN-38",
  rating: 1,
  nickname: " Test rider ",
  body: "  The sleeves were too long for me.  ",
};

function fixture(lines: Line[] = [{ id: input.sku, qty: 1 }]) {
  const products = seed();
  const order: Order = {
    id: "AR-0123456789ABCDEF",
    owner: "session-owner",
    key: "private-key",
    requestHash: "request-fingerprint",
    address: {
      name: "Private Person",
      email: "private@example.invalid",
      address: "Street",
      extra: "",
      city: "New York",
      state: "NY",
      zip: "10001",
    },
    totals: quote(products, lines, "10001", "NY", false, { NY: 0 }),
    state: "Delivered",
    method: "card",
    payment: "live",
    intent: "pi_test_fixture",
    refund: 0,
    created: 1,
    expires: 2,
    policy: "checkout-v2",
  };
  return { order, s: { products, orders: [order] } };
}

test("legacy state has no ratings and only genuine delivered purchases qualify", () => {
  const { order, s } = fixture();
  assert.deepEqual(publicReviews(s), {});
  assert.deepEqual(reviewSummary(), {
    count: 0,
    average: 0,
    distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
  });
  assert.throws(() => submitReview(s, { ...order }, input));
  for (const change of [
    { payment: "offline" },
    { payment: "test" },
    { intent: undefined },
    { pendingIntent: "pi_pending", method: "crypto" },
    { method: "bank" },
    { refund: 1 },
    { returned: [input.sku] },
    ...["Pending", "Paid", "Shipped", "Failed", "Canceled", "Refunded"].map(
      (state) => ({ state }),
    ),
  ] satisfies Partial<Order>[]) {
    const candidate = { ...order, ...change };
    const db = { ...s, orders: [candidate] };
    assert.deepEqual(reviewOptions(db, candidate), []);
    assert.throws(() => submitReview(db, candidate, input));
  }
  order.method = "bank";
  delete order.intent;
  order.bankReceipt = { amount: 1, recordedAt: 2, referenceHash: "hash" };
  assert.throws(() => submitReview(s, order, input));
  order.bankReceipt.amount = order.totals.total;
  assert.equal(submitReview(s, order, input).status, "pending");
});

test("review text must be plain, bounded and accompanied by a whole star rating", () => {
  const { order, s } = fixture();
  for (const override of [
    ...[undefined, "5", NaN, 0, 1.5, 6].map((rating) => ({ rating })),
    { nickname: " " },
    { nickname: "x".repeat(41) },
    { nickname: "Two\nlines" },
    { nickname: "customer@example.test" },
    { title: "x".repeat(101) },
    { title: "<script>" },
    { body: "Too short" },
    { body: "x".repeat(2001) },
    { body: "My order was " + order.id },
    { body: "Contact me at 212-555-0100" },
    { body: "See https://example.com" },
    { body: "Markup <b>in a review</b>" },
    { body: "Invalid XML \u0000 body" },
    { body: "Invalid XML \uD800 body" },
  ]) {
    assert.throws(() => submitReview(s, order, { ...input, ...override }));
  }
  const r = submitReview(s, order, { ...input, title: " Fit & finish – 🏁 " });
  assert.equal(r.title, "Fit & finish – 🏁");
  assert.equal(r.nickname, "Test rider");
  assert.equal(r.body, input.body.trim());
});

test("one review per purchased model per order, even across different sizes", () => {
  const { order, s } = fixture([
    { id: "LEAN-38", qty: 2 },
    { id: "LEAN-40", qty: 1 },
    { id: "GRIP-XL", qty: 1 },
  ]);
  const choices = () => reviewOptions(s, order);
  assert.deepEqual(
    choices().map((option) => option.sku),
    ["LEAN-38", "GRIP-XL"],
  );
  assert.throws(() => submitReview(s, order, { ...input, sku: "LEAN-36" }));
  const review = submitReview(s, order, {
    ...input,
    orderId: "other",
    status: "published",
    slug: "grip",
    created: 0,
  });
  assert.equal(review.orderId, order.id);
  assert.equal(review.slug, "lean");
  assert.equal(review.title, "");
  assert.ok(review.created > 0);
  assert.equal(choices()[0].status, "pending");
  assert.throws(() => submitReview(s, order, { ...input, sku: "LEAN-40" }));
  assert.equal(
    submitReview(s, order, { ...input, sku: "GRIP-XL" }).slug,
    "grip",
  );
  moderateReview(s, "admin", review.id, "rejected");
  assert.equal(choices()[0].status, "rejected");
  assert.throws(() => submitReview(s, order, input));
  assert.deepEqual(publicReviews(s), {});
});

test("moderation is admin-only and published reviews expose no order or customer identifiers", () => {
  const { order, s } = fixture();
  order.ecomStoreId = "store-a";
  const review = submitReview(s, order, input);
  for (const role of ["", "support", "catalog"])
    assert.throws(() => moderateReview(s, role, review.id, "published"));
  assert.throws(() => moderateReview(s, "admin", "unknown", "published"));
  assert.throws(() => moderateReview(s, "admin", review.id, "bad"));
  assert.deepEqual(publicReviews(s, "store-a"), {});
  moderateReview(s, "admin", review.id, "published");
  assert.deepEqual(publicReviews(s), {});
  assert.deepEqual(publicReviews(s, "store-b"), {});
  const visible = publicReviews(s, "store-a").lean;
  assert.deepEqual(visible, [
    {
      id: review.id,
      sku: input.sku,
      slug: "lean",
      nickname: "Test rider",
      rating: 1,
      body: input.body.trim(),
      created: review.created,
      title: "",
    },
  ]);
  assert.equal(reviewSummary(visible).average, 1);
  moderateReview(s, "admin", review.id, "rejected");
  assert.deepEqual(publicReviews(s, "store-a"), {});
});

test("refunds, returns and missing order evidence remove ratings before and after approval", () => {
  const { order, s } = fixture();
  const r = submitReview(s, order, input);
  order.refund = 1;
  assert.throws(() => moderateReview(s, "admin", r.id, "published"));
  order.refund = 0;
  moderateReview(s, "admin", r.id, "published");
  assert.equal(publicReviews(s).lean.length, 1);
  order.returned = [input.sku];
  assert.deepEqual(publicReviews(s), {});
  delete order.returned;
  order.refund = order.totals.total;
  assert.deepEqual(publicReviews(s), {});
  order.refund = 0;
  assert.deepEqual(publicReviews({ ...s, products: [] }), {});
  assert.deepEqual(publicReviews({ ...s, orders: [] }), {});
});

test("ratings use every approved purchase, sort newest first and round only the final average", () => {
  const { order, s } = fixture();
  for (const [i, rating] of [1, 5, 4, 5].entries()) {
    const buyer = { ...order, id: "order-" + i };
    s.orders.push(buyer);
    const review = submitReview(s, buyer, { ...input, rating });
    review.created = i;
    if (i < 3) moderateReview(s, "admin", review.id, "published");
  }
  const list = publicReviews(s).lean;
  assert.deepEqual(
    list.map((r) => r.rating),
    [4, 5, 1],
  );
  assert.deepEqual(reviewSummary(list), {
    count: 3,
    average: 3.3,
    distribution: { 1: 1, 2: 0, 3: 0, 4: 1, 5: 1 },
  });
});

test("the feed and display omit unsafe or invalid stored review data", () => {
  const { order, s } = fixture();
  order.method = "crypto";
  const review = submitReview(s, order, input);
  moderateReview(s, "admin", review.id, "published");
  assert.equal(publicReviews(s).lean.length, 1);
  review.body = "My email is private@example.test";
  assert.equal(safeReviewText(review.body), false);
  assert.deepEqual(publicReviews(s), {});
  review.body = "Sizing & fit\nNo personal details.";
  assert.equal(safeReviewText(review.body), true);
  review.rating = 5.5;
  assert.deepEqual(publicReviews(s), {});
});
