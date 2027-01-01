import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { apexStoreId } from "../lib/seller";
import { invoiceHtml } from "../lib/invoice";
import { publicReviews, reviewOptions } from "../lib/reviews";

test("ECOM invoices, international billing, merchant availability and receipt controls", async () => {
  const base = "https://www.apexrelaysports.com";
  const anon =
    [
      { alg: "HS256", typ: "JWT" },
      {
        iss: "supabase",
        ref: "wizrktgdocaemfkzlkxp",
        role: "anon",
        nonce: randomUUID(),
      },
    ]
      .map((p) => Buffer.from(JSON.stringify(p)).toString("base64url"))
      .join(".") +
    "." +
    Buffer.from(randomUUID()).toString("base64url");
  Object.assign(process.env, {
    APEX_DATA_DIR: mkdtempSync(path.join(tmpdir(), "apex-invoice-")),
    APEX_ADMIN_KEY: randomUUID(),
    APEX_SECRET: randomUUID(),
    APEX_ORIGIN: base,
    APEX_ECOM_STORE_ID: apexStoreId,
    APEX_ECOM_ANON_KEY: anon,
    APEX_PUBLIC_STORE: "false",
    APEX_CATALOG_VERIFIED: "false",
    APEX_LIVE_PAYMENTS: "false",
    APEX_INVOICE_ORDERS: "true",
    DATABASE_URL: "",
    SALES_TAX_BPS: '{"NY":500}',
    STRIPE_SECRET_KEY: "",
  });
  const { POST } = await import("../app/api/store/route");
  const { GET } = await import("../app/api/merchant/variants/route");
  const { initial, transact } = await import("../lib/storage");
  const { catalogPlan, project } = await import("../lib/ecom-catalog");
  const { paymentOptions, canOffer } = await import("../lib/payment-options");
  const { rows } = catalogPlan(initial().products, apexStoreId);
  rows.products.forEach((r) => {
    r.status = "active";
    r.stock_quantity = 1;
  });
  const real = globalThis.fetch;
  globalThis.fetch = async (input) => {
    const u = new URL(String(input));
    assert.equal(u.origin, project);
    assert.equal(u.searchParams.get("store_id"), "eq." + apexStoreId);
    return Response.json(
      rows[u.pathname.split("/").at(-1) as keyof typeof rows],
    );
  };
  try {
    const variants = async () => {
      const res = await GET();
      assert.equal(res.status, 200);
      return (await res.json()).variants as {
        id: string;
        sku: string;
        size?: string;
        system?: string;
        available: boolean;
        mpn?: string;
        category?: string;
        gender?: string;
        ageGroup?: string;
      }[];
    };
    const all = await variants();
    assert.equal(all.length, 418);
    assert.equal(new Set(all.map((x) => x.id)).size, 418);
    assert.ok(all.every((x) => x.available));
    assert.equal(
      all.filter((x) => x.sku.startsWith("AR-019-") && x.mpn).length,
      6,
    );
    const shoes = all.filter((x) => x.category === "187");
    assert.equal(shoes.length, 60);
    assert.ok(shoes.every((x) => x.size && x.gender && x.ageGroup && x.system));
    assert.ok(all.every((x) => !x.size?.startsWith("Expiry")));
    assert.deepEqual(paymentOptions(), {
      bank: "invoice",
      card: "offline",
      crypto: "offline",
    });
    assert.equal(canOffer("offline"), false);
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
    const sku = "AR-019-01";
    const available = async () =>
      (await variants()).find((v) => v.sku === sku)?.available;
    const address = {
      name: "Customer Test",
      email: "customer@example.com",
      address: "1 Test Way",
      extra: "",
      state: "OR",
      zip: "97501",
      city: "Medford",
    };
    const billing = {
      ...address,
      city: "Montréal",
      address: "6 rue <script>alert(1)</script>",
      country: "Canada",
      state: "Québec",
      zip: "H2X 1Y4",
    };
    const order = {
      address,
      billing,
      key: randomUUID(),
      lines: [{ id: sku, qty: 1 }],
      express: false,
      total: 59995,
      method: "bank",
      mode: "invoice",
      agree: true,
    };
    await call("checkout", { ...order, method: "card", mode: "offline" }, 400);
    await call("checkout", { ...order, address: billing }, 400);
    await call("checkout", { ...order, total: 1 }, 400);
    await call("checkout", { ...order, agree: false }, 400);
    await call(
      "checkout",
      { ...order, address: { ...address, zip: "10001" } },
      400,
    );
    await call(
      "checkout",
      { ...order, address: { ...address, state: "CA", zip: "90210" } },
      400,
    );
    const o = await call("checkout", order);
    assert.equal(o.payment, "invoice");
    assert.equal(o.state, "Pending");
    assert.equal(o.expires - o.created, 5 * 24 * 60 * 60 * 1000);
    assert.equal(o.taxPending, false);
    assert.equal(o.tax, 0);
    assert.equal(o.total, 59995);
    assert.equal(o.billing.country, "Canada");
    assert.equal(o.bank, undefined);
    assert.equal((await call("checkout", order)).id, o.id);
    assert.equal(
      await transact(
        (s) =>
          s.mail.filter(
            (m) => m.to === address.email && m.subject.includes(o.id),
          ).length,
        false,
      ),
      1,
    );
    const html = invoiceHtml(o);
    assert.ok(!html.includes("<script>"));
    assert.ok(
      html.includes("Canada") &&
        html.includes("$599.95") &&
        html.includes("3-7 business days"),
    );
    assert.equal(await available(), false);
    await call("checkout", { ...order, key: randomUUID() }, 400);
    await call("cancel", { id: o.id });
    assert.equal(await available(), true);
    const exp = await call("checkout", { ...order, key: randomUUID() });
    await transact((s) => {
      s.orders.find((x) => x.id === exp.id)!.expires = Date.now() - 1;
    });
    const expired = await call("lookup", { id: exp.id });
    assert.equal(expired.state, "Expired");
    assert.doesNotMatch(invoiceHtml(expired), /Payment must clear/);
    assert.equal(await available(), true);
    const paid = await call("checkout", { ...order, key: randomUUID() });
    await call("login", { code: process.env.APEX_ADMIN_KEY });
    await call("order", { id: paid.id, to: "Shipped", tracking: "TEST" }, 400);
    const receipt = {
      id: paid.id,
      amount: paid.total,
      reference: "TEST ONLY 234",
      verified: true,
    };
    await call("bank-receipt", { ...receipt, amount: 1 }, 400);
    await call("bank-receipt", { ...receipt, id: exp.id }, 400);
    await call("bank-receipt", receipt);
    const settled = await call("lookup", { id: paid.id });
    assert.equal(settled.state, "Paid");
    assert.deepEqual(settled.reviewOptions, []);
    assert.doesNotMatch(invoiceHtml(settled), /Payment must clear/);
    await call("order", { id: paid.id, to: "Shipped", tracking: "TEST" });
    const shipped = await call("lookup", { id: paid.id });
    assert.equal(shipped.state, "Shipped");
    assert.deepEqual(shipped.reviewOptions, []);
    await call("order", { id: paid.id, to: "Delivered" });
    const delivered = await call("lookup", { id: paid.id });
    assert.equal(delivered.state, "Delivered");
    assert.equal(delivered.reviewOptions[0].sku, sku);
    assert.equal(delivered.reviewOptions[0].status, "available");
    const reviewed = await call("review", {
      id: paid.id,
      review: {
        sku,
        rating: 3,
        nickname: "Racer",
        body: "The helmet fit true to size.",
      },
    });
    assert.equal(reviewed.reviewOptions[0].status, "pending");
    await transact((s) => {
      const sale = s.orders.find((x) => x.id === paid.id)!;
      const entry = s.reviews!.find((r) => r.orderId === paid.id)!;
      assert.equal(entry.status, "pending");
      assert.deepEqual(publicReviews(s, apexStoreId), {});
      entry.status = "published";
      assert.equal(publicReviews(s, apexStoreId)[entry.slug][0].rating, 3);
      assert.deepEqual(publicReviews(s, "unrelated"), {});
      for (const change of [
        { invoiceSeller: undefined },
        { ecomStoreId: undefined },
        { bankReceipt: undefined },
        { bankReceipt: { ...sale.bankReceipt!, amount: 1 } },
        { refund: 1 },
        { totals: { ...sale.totals, taxPending: true } },
      ]) {
        const bad = { ...sale, ...change };
        const changed = { ...s, orders: [bad] };
        assert.deepEqual(reviewOptions(changed, bad), []);
        assert.deepEqual(publicReviews(changed, apexStoreId), {});
      }
    }, false);
    assert.equal(await available(), false);
    assert.ok(!JSON.stringify(await variants()).includes("Customer Test"));
    process.env.APEX_INVOICE_ORDERS = "false";
    const hold = {
      ...order,
      mode: "offline",
      key: randomUUID(),
      lines: [{ id: "AR-019-02", qty: 1 }],
    };
    await call("checkout", hold, 400);
    const held = await call("checkout", { ...hold, holdOnly: true });
    assert.equal(held.invoiceSeller, undefined);
    assert.equal(held.expires - held.created, 24 * 60 * 60 * 1000);
    await call(
      "bank-receipt",
      { ...receipt, id: held.id, reference: "TEST HOLD 123" },
      400,
    );
    await call("cancel", { id: held.id });
    assert.ok((await variants()).every((v) => !v.available));
  } finally {
    globalThis.fetch = real;
  }
});
