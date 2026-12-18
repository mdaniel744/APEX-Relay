import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import Stripe from "stripe";

test("Hosted checkout reconciles against a signed callback, never the browser return", async (t) => {
  const base = "http://127.0.0.1:4547";
  const key = "sk_test_" + randomUUID();
  const secret = "whsec_" + randomUUID();
  Object.assign(process.env, {
    APEX_DATA_DIR: mkdtempSync(path.join(tmpdir(), "ar-stripe-")),
    APEX_ADMIN_KEY: randomUUID(),
    APEX_SECRET: randomUUID(),
    APEX_ORIGIN: base,
    APEX_CATALOG_VERIFIED: "false",
    APEX_CRYPTO_PROVIDER: "",
    APEX_BANK_TRANSFER_ENABLED: "false",
    APEX_LIVE_PAYMENTS: "false",
    APEX_PUBLIC_STORE: "false",
    STRIPE_SECRET_KEY: key,
    STRIPE_WEBHOOK_SECRET: secret,
    DATABASE_URL: "",
    SALES_TAX_BPS: '{"NY":500}',
  });
  const { POST } = await import("../app/api/store/route");
  const { POST: callback } = await import("../app/api/stripe/route");
  let cookie = "relay-session=" + randomUUID();
  const call = async (action: string, data: object = {}, expected = 200) => {
    const res = await POST(
      new NextRequest(base + "/api/store", {
        method: "POST",
        headers: {
          origin: base,
          host: "127.0.0.1:4547",
          cookie,
          "content-type": "application/json",
        },
        body: JSON.stringify({ action, ...data }),
      }),
    );
    const body = await res.json();
    if (action === "login")
      cookie +=
        "; " +
        res.headers
          .getSetCookie()
          .find((c) => c.startsWith("relay-staff="))
          ?.split(";")[0];
    assert.equal(res.status, expected, action + " " + (body.error || ""));
    return body;
  };
  const stripe = new Stripe(key);
  // Only the network-bound Stripe methods are stubbed. The SDK signs and
  // verifies webhook payloads locally, and order state uses an isolated DB.
  const sessions = Object.getPrototypeOf(stripe.checkout.sessions);
  let request: Stripe.Checkout.SessionCreateParams | undefined;
  const session = {
    id: "cs_test_local",
    mode: "payment",
    url: "https://checkout.stripe.com/local-test",
    livemode: false,
    currency: "usd",
    status: "open",
    payment_status: "unpaid",
    client_reference_id: "",
    metadata: { order: "", method: "card" },
    allowed_payment_method_types: ["card"],
    payment_method_types: ["card"],
    amount_total: 168000,
  };
  const create = t.mock.method(
    sessions,
    "create",
    async (
      params: Stripe.Checkout.SessionCreateParams,
      opts: Stripe.RequestOptions,
    ) => {
      request = params;
      session.client_reference_id = String(params.client_reference_id);
      session.metadata.order = String(params.metadata?.order);
      assert.equal(opts.idempotencyKey, session.metadata.order);
      return session;
    },
  );
  t.mock.method(sessions, "retrieve", async (id: string) => {
    assert.equal(id, session.id);
    return session;
  });
  const order = {
    lines: [{ id: "LEAN-38", qty: 1 }],
    method: "card",
    mode: "test",
    express: false,
    total: 168000,
    agree: true,
    key: randomUUID(),
    address: {
      email: "order@example.com",
      name: "Sample Rider",
      city: "New York",
      state: "NY",
      zip: "10001",
      address: "1 Example St",
      extra: "",
    },
  };
  await call("checkout", { ...order, method: "offline" }, 400);
  const first = await call("checkout", order);
  assert.equal(first.redirect, session.url);
  assert.equal(request?.metadata?.method, "card");
  assert.equal(first.id, session.metadata.order);
  assert.deepEqual(request?.allowed_payment_method_types, ["card"]);
  assert.equal(
    request?.success_url,
    base + "/order-confirmation?id=" + first.id,
  );
  const charged = request?.line_items?.reduce(
    (sum, line) =>
      sum + (line.price_data?.unit_amount || 0) * (line.quantity || 1),
    0,
  );
  assert.equal(charged, order.total);
  assert.equal((await call("checkout", order)).id, first.id);
  assert.equal((await call("resume", { id: first.id })).redirect, session.url);
  assert.equal(create.mock.callCount(), 1);
  await call("cancel", { id: first.id }, 400);
  const lookup = () => call("lookup", { id: first.id });
  assert.equal((await lookup()).state, "Pending");

  const payload = JSON.stringify({
    id: "evt_local",
    type: "checkout.session.completed",
    livemode: false,
    data: {
      object: {
        ...session,
        payment_intent: "pi_local",
        status: "complete",
        payment_status: "paid",
      },
    },
  });
  const signature = stripe.webhooks.generateTestHeaderString({
    payload,
    secret,
  });
  const send = async (raw: string) =>
    callback(
      new Request(base + "/api/stripe", {
        method: "POST",
        headers: { "stripe-signature": signature },
        body: raw,
      }),
    );
  assert.equal((await send(payload + " ")).status, 400);
  assert.equal((await lookup()).state, "Pending");
  assert.equal((await send(payload)).status, 200);
  assert.equal((await send(payload)).status, 200);
  assert.equal((await lookup()).state, "Paid");
  assert.equal((await lookup()).payment, "test");
  await call("resume", { id: first.id }, 400);
  await call("login", { code: process.env.APEX_ADMIN_KEY });
  await call("order", { id: first.id, to: "Shipped", tracking: "TRACK" }, 400);
  await call("order", { id: first.id, to: "Refund", amount: 100 }, 400);
  assert.equal((await call("dashboard")).mail.length, 1);
});
