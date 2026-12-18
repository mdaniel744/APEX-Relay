import test from "node:test";
import assert from "node:assert/strict";
import Stripe from "stripe";
import { randomUUID } from "node:crypto";
import { initial } from "../lib/storage";
import { cancel, expire, move, quote, type Order } from "../lib/commerce";
import {
  cryptoMode,
  paymentMode,
  salesTaxRates,
  signedEvent,
  reconcileEvent,
} from "../lib/payments";

const gateway = {
  STRIPE_SECRET_KEY: "sk_test_" + randomUUID(),
  STRIPE_WEBHOOK_SECRET: "whsec_" + randomUUID(),
  APEX_ORIGIN: "http://127.0.0.1:4547",
  APEX_LIVE_PAYMENTS: "false",
  APEX_CATALOG_VERIFIED: "false",
  APEX_CRYPTO_PROVIDER: "",
  SALES_TAX_BPS: "{}",
};
const codec = new Stripe(gateway.STRIPE_SECRET_KEY);
test.beforeEach(() => Object.assign(process.env, gateway));

function pending() {
  const s = initial();
  const totals = quote(
    s.products,
    [{ id: "LEAN-38", qty: 1 }],
    "10001",
    "NY",
    false,
    { NY: 0 },
  );
  const o: Order = {
    id: "AR-TEST",
    owner: "holder",
    address: {
      name: "Guest",
      email: "order@example.com",
      address: "1 Test St",
      city: "New York",
      state: "NY",
      zip: "10001",
      extra: "",
    },
    created: Date.now() - 3600000,
    expires: Date.now() - 20000,
    totals,
    key: randomUUID(),
    requestHash: "request",
    payment: "test",
    checkoutSession: "cs_test_sample",
    state: "Pending",
    refund: 0,
    policy: "checkout-v1",
  };
  move(s.products, totals.usage, -1);
  s.orders.push(o);
  const session = {
    id: o.checkoutSession,
    client_reference_id: o.id,
    mode: "payment",
    metadata: { order: o.id },
    payment_method_types: ["card"],
    livemode: false,
    amount_total: totals.total,
    currency: "usd",
    payment_status: "paid",
    status: "complete",
    payment_intent: "pi_card",
  };
  return { o, s, session };
}

function signEvent(type: string, object: object, live = false) {
  const payload = JSON.stringify({
    id: "evt_" + randomUUID(),
    type,
    livemode: live,
    data: { object },
  });
  const header = codec.webhooks.generateTestHeaderString({
    payload,
    secret: gateway.STRIPE_WEBHOOK_SECRET,
  });
  return signedEvent(payload, header);
}

test("Local card tests and live mode cannot be mixed", () => {
  assert.equal(paymentMode(), "test");
  assert.equal(cryptoMode(), "offline");
  process.env.APEX_CRYPTO_PROVIDER = "stripe";
  assert.equal(cryptoMode(), "test");
  process.env.STRIPE_SECRET_KEY = "sk_live_" + randomUUID();
  assert.equal(paymentMode(), "offline");
  process.env.APEX_LIVE_PAYMENTS = "true";
  assert.equal(paymentMode(), "offline");
  process.env.APEX_ORIGIN = "https://shop.example.com";
  assert.equal(paymentMode(), "offline");
  process.env.APEX_CATALOG_VERIFIED = "true";
  assert.equal(paymentMode(), "live");
  assert.equal(cryptoMode(), "live");
  process.env.APEX_ORIGIN = "https://shop.example.com/not-a-root";
  assert.equal(paymentMode(), "offline");
  process.env.APEX_ORIGIN = "https://127.0.0.1";
  assert.equal(paymentMode(), "offline");
  assert.equal(cryptoMode(), "offline");
});

test("Tax is pending until the merchant supplies an explicit rate", () => {
  const s = initial();
  const price = () =>
    quote(
      s.products,
      [{ id: "LEAN-38", qty: 1 }],
      "10001",
      "NY",
      false,
      salesTaxRates(),
    );
  assert(price().taxPending);
  process.env.SALES_TAX_BPS = '{"NY":0}';
  assert(!price().taxPending);
  assert.equal(price().tax, 0);
  process.env.SALES_TAX_BPS = '{"NY":725,"HI":10,"WA":-1}';
  assert.deepEqual(salesTaxRates(), { NY: 725 });
  assert.equal(price().tax, 11600);
  assert.equal(price().total, 171600);
  process.env.SALES_TAX_BPS = "null";
  assert(price().taxPending);
});

test("Forged, live, unpaid, cross-session and incorrect amounts cannot settle orders", () => {
  const { s, o, session } = pending();
  const type = "checkout.session.completed";
  assert.throws(() => signedEvent("{}", "bad"));
  assert.throws(() => signEvent(type, session, true));
  for (const change of [
    { amount_total: 1 },
    { currency: "eur" },
    { id: "cs_other" },
    { payment_status: "unpaid" },
    { payment_intent: null },
    { mode: "setup" },
    { client_reference_id: "AR-OTHER" },
    { payment_method_types: ["crypto"] },
    { metadata: { order: o.id, method: "crypto" } },
  ])
    assert.throws(() =>
      reconcileEvent(s, signEvent(type, { ...session, ...change })),
    );
  assert.equal(o.state, "Pending");
  assert.equal(s.mail.length, 0);
  assert.throws(() => cancel(s.products, o));
});

test("Delayed signed settlement never releases stock; duplicate delivery issues one receipt", () => {
  const { s, o, session } = pending();
  expire(s.products, s.orders);
  assert.equal(o.state, "Pending");
  const paid = signEvent("checkout.session.completed", session);
  reconcileEvent(s, paid);
  reconcileEvent(s, paid);
  assert.equal(o.state, "Paid");
  assert.equal(o.intent, "pi_card");
  assert.equal(s.mail.length, 1);
  assert.throws(() => cancel(s.products, o));
  const r = {
    id: "re_first",
    payment_intent: o.intent,
    currency: "usd",
    amount: 100,
    status: "succeeded",
  };
  reconcileEvent(s, signEvent("refund.created", r));
  reconcileEvent(s, signEvent("refund.updated", r));
  assert.equal(o.refund, 100);
  assert.equal(o.state, "Partially refunded");
  reconcileEvent(
    s,
    signEvent("refund.created", {
      ...r,
      id: "re_second",
      amount: o.totals.total - 100,
    }),
  );
  assert.equal(o.state, "Refunded");
  reconcileEvent(s, signEvent("refund.failed", { ...r, status: "failed" }));
  reconcileEvent(s, signEvent("refund.updated", r));
  assert.equal(o.refund, o.totals.total - 100);
  assert.equal(o.state, "Partially refunded");
});

test("Stripe expiry releases stock exactly once", () => {
  const { s, o, session } = pending();
  const line = s.products
    .find((p) => p.slug === "lean")!
    .variants.find((v) => v.id === "LEAN-38")!;
  const count = line.stock;
  const event = signEvent("checkout.session.expired", {
    ...session,
    status: "expired",
    payment_status: "unpaid",
    payment_intent: null,
  });
  reconcileEvent(s, event);
  reconcileEvent(s, event);
  assert.equal(o.state, "Expired");
  assert.equal(line.stock, count + 1);
});

test("Overdue offline requests release inventory exactly once without generating a refund", () => {
  const { s, o } = pending();
  delete o.checkoutSession;
  o.payment = "offline";
  const line = s.products
    .find((p) => p.slug === "lean")!
    .variants.find((v) => v.id === "LEAN-38")!;
  const count = line.stock;
  expire(s.products, s.orders);
  expire(s.products, s.orders);
  assert.equal(o.state, "Expired");
  assert.equal(o.refund, 0);
  assert.equal(line.stock, count + 1);
});

function pendingCrypto() {
  const { s, o, session } = pending();
  o.method = "crypto";
  const wallet = {
    ...session,
    metadata: { order: o.id, method: "crypto" },
    payment_method_types: ["crypto"],
    allowed_payment_method_types: ["crypto"],
    payment_intent: "pi_stablecoin",
  };
  return { s, o, wallet };
}

test("Only a signed stablecoin payment on the expected session and intent settles a wallet order", () => {
  const { o, s, wallet } = pendingCrypto();
  const complete = "checkout.session.completed";
  for (const change of [
    { metadata: { order: o.id, method: "card" } },
    { metadata: { order: o.id } },
    { allowed_payment_method_types: ["card"] },
    { payment_method_types: ["card", "crypto"] },
    {
      payment_method_types: undefined,
      allowed_payment_method_types: undefined,
    },
  ])
    assert.throws(() =>
      reconcileEvent(s, signEvent(complete, { ...wallet, ...change })),
    );
  const submitted = signEvent(complete, {
    ...wallet,
    payment_status: "unpaid",
  });
  reconcileEvent(s, submitted);
  reconcileEvent(s, submitted);
  expire(s.products, s.orders);
  assert.equal(o.state, "Pending");
  assert.equal(o.pendingIntent, wallet.payment_intent);
  assert.equal(s.mail.length, 0);
  const success = "checkout.session.async_payment_succeeded";
  assert.throws(() =>
    reconcileEvent(
      s,
      signEvent(success, { ...wallet, payment_intent: "pi_other" }),
    ),
  );
  assert.throws(() =>
    reconcileEvent(
      s,
      signEvent(success, { ...wallet, payment_status: "unpaid" }),
    ),
  );
  const paid = signEvent(success, wallet);
  reconcileEvent(s, paid);
  reconcileEvent(s, paid);
  reconcileEvent(s, submitted);
  assert.equal(o.state, "Paid");
  assert.equal(o.intent, wallet.payment_intent);
  assert.equal(o.pendingIntent, undefined);
  assert.equal(s.mail.length, 1);
});

test("Failed delayed wallet payment restores inventory once and cannot be replayed", () => {
  const { o, s, wallet } = pendingCrypto();
  const line = s.products
    .find((p) => p.slug === "lean")!
    .variants.find((v) => v.id === "LEAN-38")!;
  const count = line.stock;
  const submitted = { ...wallet, payment_status: "unpaid" };
  reconcileEvent(s, signEvent("checkout.session.completed", submitted));
  const failed = signEvent("checkout.session.async_payment_failed", submitted);
  reconcileEvent(s, failed);
  reconcileEvent(s, failed);
  reconcileEvent(
    s,
    signEvent("checkout.session.async_payment_succeeded", wallet),
  );
  assert.equal(o.state, "Failed");
  assert.equal(o.pendingIntent, undefined);
  assert.equal(o.intent, undefined);
  assert.equal(line.stock, count + 1);
  assert.equal(s.mail.length, 1);
});

test("A signed Stripe event cannot settle a bank transfer", () => {
  const { s, o, session } = pending();
  o.method = "bank";
  assert.throws(() =>
    reconcileEvent(s, signEvent("checkout.session.completed", session)),
  );
  assert.equal(o.state, "Pending");
});
