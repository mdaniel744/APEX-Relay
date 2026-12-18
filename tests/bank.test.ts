import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";

test("Bank instructions are order-bound and only a matched, cleared deposit permits fulfillment", async () => {
  const base = "https://shop.example.invalid";
  Object.assign(process.env, {
    APEX_DATA_DIR: mkdtempSync(path.join(tmpdir(), "ar-bank-")),
    APEX_ADMIN_KEY: randomUUID(),
    APEX_SECRET: randomUUID(),
    APEX_ORIGIN: base,
    APEX_CATALOG_VERIFIED: "true",
    APEX_LIVE_PAYMENTS: "true",
    APEX_PUBLIC_STORE: "true",
    APEX_BANK_TRANSFER_ENABLED: "true",
    APEX_BANK_ROUTING_NUMBER: "000000000",
    APEX_BANK_NAME: "Example Test Bank",
    APEX_BANK_BENEFICIARY: "Test Merchant",
    APEX_BANK_ACCOUNT_NUMBER: "00000001",
    APEX_BANK_NOTE: "",
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    APEX_CRYPTO_PROVIDER: "",
    DATABASE_URL: "",
    SALES_TAX_BPS: '{"NY":0}',
  });
  const { POST } = await import("../app/api/store/route");
  const { paymentOptions } = await import("../lib/payment-options");
  const { transact } = await import("../lib/storage");
  const { picture } = await import("../lib/catalog");
  const future = new Date(Date.now() + 86400000).toISOString();
  await transact((s) => {
    const p = s.products.find((p) => p.slug === "lean")!;
    p.demo = false;
    p.evidence = {
      sellerVerified: true,
      checkoutVerified: true,
      returnTerms: true,
      shippingVerified: true,
      domain: base,
      reviewedUntil: future,
      model: "Sample",
      document: base + "/doc",
      assigned: false,
      noIdentifiers: true,
      rightsEnd: future,
      width: 750,
      height: 750,
      bytes: 123456,
      eligiblePhoto: true,
      verifiedPhotoUrl: base + picture(p.photo),
    };
  });
  let cookie = "relay-session=" + randomUUID();
  const call = async (action: string, data: object = {}, expected = 200) => {
    const res = await POST(
      new NextRequest(base + "/api/store", {
        method: "POST",
        headers: {
          origin: base,
          host: new URL(base).host,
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
  const order = {
    lines: [{ id: "LEAN-38", qty: 1 }],
    method: "bank",
    mode: "live",
    express: false,
    total: 160000,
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

  assert.equal(paymentOptions().bank, "offline");
  await call("checkout", { ...order, mode: "offline" }, 400);
  process.env.APEX_BANK_ROUTING_NUMBER = "000000013";
  assert.deepEqual(paymentOptions(), {
    bank: "live",
    card: "offline",
    crypto: "offline",
  });
  await call("checkout", { ...order, method: "card", mode: "offline" }, 400);
  const first = await call("checkout", order);
  assert.equal(first.state, "Pending");
  assert.equal(first.bank.accountNumber, "00000001");
  assert.equal(first.expires - first.created, 5 * 86400000);
  const id = first.id;
  assert.equal((await call("checkout", order)).id, id);
  const lookup = () => call("lookup", { id });
  const original = cookie;
  cookie = "relay-session=" + randomUUID();
  await call("lookup", { id }, 400);
  cookie = original;
  process.env.APEX_BANK_ACCOUNT_NUMBER = "00000002";
  assert.equal((await lookup()).bank, undefined);
  process.env.APEX_BANK_ACCOUNT_NUMBER = "00000001";
  assert.equal((await lookup()).bank.accountNumber, "00000001");
  await call("cancel", { id }, 400);
  await call("resume", { id }, 400);
  const receipt = {
    id,
    amount: first.total,
    reference: "TEST-123",
    verified: true,
  };
  const ship = { id, to: "Shipped", tracking: "TRACK" };
  await call("bank-receipt", receipt, 403);
  await call("login", { code: process.env.APEX_ADMIN_KEY });
  await call("order", ship, 400);
  await call("bank-receipt", { ...receipt, verified: false }, 400);
  await call("bank-receipt", { ...receipt, amount: first.total - 1 }, 400);
  await call("bank-receipt", { ...receipt, reference: id }, 400);
  assert.equal((await lookup()).state, "Pending");
  await call("bank-receipt", receipt);
  await call("bank-receipt", receipt);
  assert.equal((await lookup()).state, "Paid");
  assert.equal((await lookup()).bank, undefined);
  const other = await call("checkout", { ...order, key: randomUUID() });
  await call(
    "bank-receipt",
    { ...receipt, id: other.id, reference: "test-123" },
    400,
  );
  await call("order", ship);
  assert.equal((await lookup()).state, "Shipped");
});
