import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import Stripe from "stripe";
import { CRYPTO_LIMIT_CENTS, type Order, quote, move } from "../lib/commerce";

test("Opt-in stablecoin checkout supports only crypto, binds one session and disallows bank handoffs", async (t) => {
  const key = "sk_test_" + randomUUID();
  Object.assign(process.env, {
    APEX_DATA_DIR: mkdtempSync(path.join(tmpdir(), "ar-crypto-")),
    APEX_SECRET: randomUUID(),
    APEX_ORIGIN: "http://127.0.0.1:4547",
    APEX_CATALOG_VERIFIED: "false",
    APEX_LIVE_PAYMENTS: "false",
    APEX_PUBLIC_STORE: "false",
    APEX_CRYPTO_PROVIDER: "",
    STRIPE_SECRET_KEY: key,
    STRIPE_WEBHOOK_SECRET: "whsec_" + randomUUID(),
    DATABASE_URL: "",
  });
  const { transact } = await import("../lib/storage");
  const { openCheckout } = await import("../lib/payments");
  const o = await transact((s) => {
    const totals = quote(
      s.products,
      [{ id: "LEAN-38", qty: 1 }],
      "10001",
      "NY",
      false,
      { NY: 0 },
    );
    move(s.products, totals.usage, -1);
    const order: Order = {
      id: "AR-CHECKOUT",
      owner: randomUUID(),
      key: randomUUID(),
      requestHash: "order",
      address: {
        name: "Customer",
        email: "payment@example.com",
        address: "1 Example St",
        extra: "",
        city: "New York",
        state: "NY",
        zip: "10001",
      },
      payment: "test",
      method: "crypto",
      state: "Pending",
      policy: "checkout-v1",
      totals,
      created: Date.now(),
      expires: Date.now() + 33 * 60000,
      refund: 0,
    };
    s.orders.push(order);
    return order;
  });
  const session = {
    id: "cs_test_local",
    mode: "payment",
    url: "https://checkout.stripe.com/synthetic",
    status: "open",
    payment_status: "unpaid",
    livemode: false,
    amount_total: o.totals.total,
    currency: "usd",
    client_reference_id: o.id,
    metadata: { order: o.id, method: "crypto" },
    allowed_payment_method_types: ["crypto"],
    payment_method_types: ["crypto"],
  };
  const sessions = Object.getPrototypeOf(new Stripe(key).checkout.sessions);
  const create = t.mock.method(
    sessions,
    "create",
    async (
      params: Stripe.Checkout.SessionCreateParams,
      options: Stripe.RequestOptions,
    ) => {
      assert.equal(options.idempotencyKey, o.id);
      assert.deepEqual(params.allowed_payment_method_types, ["crypto"]);
      assert.equal(params.metadata?.method, "crypto");
      assert.equal(params.payment_intent_data?.metadata?.method, "crypto");
      return session;
    },
  );
  const retrieve = t.mock.method(sessions, "retrieve", async (id: string) => {
    assert.equal(id, session.id);
    return session;
  });

  await assert.rejects(openCheckout(o), /unavailable/);
  process.env.APEX_CRYPTO_PROVIDER = "stripe";
  await assert.rejects(openCheckout({ ...o, method: "bank" }), /does not use/);
  await assert.rejects(
    openCheckout({ ...o, method: "bank", payment: "live" }),
    /does not use/,
  );
  await assert.rejects(
    openCheckout({
      ...o,
      totals: { ...o.totals, total: CRYPTO_LIMIT_CENTS + 1 },
    }),
    /limited/,
  );
  assert.equal(create.mock.callCount(), 0);

  assert.equal((await openCheckout(o)).redirect, session.url);
  const saved = await transact((s) => s.orders[0], false);
  assert.equal(saved.checkoutSession, session.id);
  assert.equal((await openCheckout(saved)).redirect, session.url);
  assert.equal(create.mock.callCount(), 1);
  assert.equal(retrieve.mock.callCount(), 1);
  session.payment_method_types = ["card"];
  await assert.rejects(openCheckout(saved), /does not match/);
  session.payment_method_types = ["crypto"];
  session.url = "https://unrelated.example.org";
  await assert.rejects(openCheckout(saved), /no longer open/);
  await assert.rejects(
    openCheckout({ ...saved, pendingIntent: "pi_processing" }),
    /processing/,
  );
});
