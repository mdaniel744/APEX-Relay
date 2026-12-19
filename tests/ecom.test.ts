import test from "node:test";
import assert from "node:assert/strict";
import { initial } from "../lib/storage";
import {
  catalogPlan,
  domain,
  project,
  emptyRows,
  rowKey,
  tables,
  type Table,
  type Row,
} from "../lib/ecom-catalog";
import { ecomDestination } from "../lib/ecom-links";
import { connect, syncPlan } from "../lib/ecom-sync";

const storeId = "88a6f303-00c9-429f-aa31-e23955bd22b3";
const sampleKey = "demo-test-data-only".repeat(3);
const items = initial().products;
const plan = catalogPlan(items, storeId);
function mock() {
  const saved = emptyRows();
  const objects = new Map<string, Uint8Array>();
  const tenant = {
    name: "Apex Relay",
    id: storeId,
    domain,
    owner_user_id: "user_test",
    product_url_path: "products",
    google_content_language: "en",
    source_locale_has_prefix: false,
  };
  const writes: string[] = [];
  const request: typeof fetch = async (input, init) => {
    const url = new URL(String(input));
    assert.equal(url.origin, project);
    const pub = url.pathname.includes("/object/public/");
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("apikey"), pub ? null : sampleKey);
    assert.equal(
      headers.get("Authorization"),
      pub ? null : "Bearer " + sampleKey,
    );
    const method = init?.method || "GET";
    if (url.pathname.startsWith("/storage/")) {
      const object = url.pathname.split("/store-images/")[1];
      assert.ok(object.startsWith(storeId + "/apex-relay/"));
      const existing = objects.get(object);
      if (method === "HEAD")
        return new Response(null, { status: existing ? 200 : 404 });
      if (method === "POST") {
        assert.equal(headers.get("x-upsert"), "false");
        assert(!existing);
        objects.set(object, init?.body as Uint8Array);
        return Response.json({});
      }
      return new Response(new Uint8Array(existing!), {
        status: existing ? 200 : 404,
      });
    }
    const params = url.searchParams;
    if (url.pathname === "/rest/v1/stores") return Response.json([tenant]);
    if (url.pathname === "/rest/v1/store_members")
      return Response.json([{ store_id: storeId }]);
    const t = url.pathname.split("/").at(-1) as Table;
    assert(tables.includes(t));
    if (method === "POST") {
      const batch: Row[] = JSON.parse(String(init?.body));
      assert(batch.length <= 80);
      for (const row of batch) {
        assert.equal(row.store_id, storeId);
        assert(!saved[t].some((s) => rowKey(s) === rowKey(row)));
        if (t === "products") {
          assert(saved.brands.some((b) => b.id === row.brand_id));
          assert(saved.categories.some((c) => c.id === row.category_id));
          assert(saved.product_families.some((f) => f.id === row.family_id));
        }
        if (t === "product_seo")
          assert(saved.products.some((p) => p.id === row.product_id));
        saved[t].push(row);
      }
      writes.push(t);
      return new Response(null, { status: 201 });
    }
    assert.equal(params.get("store_id"), "eq." + storeId);
    const id = (params.get("id") || params.get("product_id"))?.slice(3);
    if (method === "PATCH") {
      const existing = saved[t].find((x) => rowKey(x) === id)!;
      const patch = JSON.parse(String(init?.body));
      for (const key in patch) assert(params.has(key));
      Object.assign(existing, patch);
      writes.push(t);
      return Response.json([existing]);
    }
    const offset = Number(params.get("offset") || 0);
    return Response.json(
      saved[t]
        .filter((r) => !id || rowKey(r) === id)
        .slice(offset, offset + 100),
    );
  };
  return { request, tenant, saved, objects, writes };
}
test("Only imported models are sent to ECOM. All dashboard links select the right size.", () => {
  const { rows, media } = plan;
  assert.deepEqual(
    tables.map((t) => rows[t].length),
    [23, 28, 91, 418, 418],
  );
  assert.equal(media.size, 114);
  for (const row of rows.products) {
    const source = items.find((p) => p.variants.some((v) => v.id === row.sku))!;
    assert(source.sourceModel);
    assert.equal(row.price, source.price / 100);
    assert.equal(row.status, "draft");
    assert.equal(row.stock_quantity, 0);
    assert.equal(row.google_sync_status, "not_synced");
    assert.equal(
      ecomDestination("products/" + row.slug, items),
      "/products/" + source.slug + "?variant=" + row.sku,
    );
  }
  assert(
    !JSON.stringify(rows).match(
      /customer_email|sourceSku|photoSource|localTestQuantity/i,
    ),
  );
});
test("ECOM preflight rejects other stores and incorrect owner assignments before writes", async () => {
  const fake = mock();
  await assert.rejects(
    connect(sampleKey, "99999999-1234-4444-bbbb-000000000000", fake.request),
    /does not match/,
  );
  fake.tenant.domain = "other-shop.example";
  await assert.rejects(
    connect(sampleKey, undefined, fake.request),
    /does not match/,
  );
  fake.tenant.domain = domain;
  fake.tenant.owner_user_id = "";
  await assert.rejects(
    connect(sampleKey, undefined, fake.request),
    /no Clerk owner/,
  );
  assert.equal(fake.writes.length, 0);
});
test("Full mock REST sync checks storage, pagination, idempotence and protects approved records", async () => {
  const fake = mock();
  const target = await connect(sampleKey, storeId, fake.request);
  const check = await syncPlan(target, plan, {}, false);
  assert.equal(fake.writes.length + fake.objects.size, 0);
  const first = await syncPlan(target, plan, {}, true);
  assert.equal(check.created, 978);
  assert.equal(first.created, check.created);
  assert.equal(fake.objects.size, 114);
  const second = await syncPlan(target, plan, first.manifest, true);
  assert.equal(second.created + second.updated + second.preserved, 0);
  const edited = catalogPlan(items, storeId);
  const [one, two, three] = fake.saved.products;
  one.status = "active";
  one.stock_quantity = 10;
  two.name = "Edited in ECOM";
  three.stock_quantity = 7;
  for (const row of edited.rows.products.slice(0, 3)) row.price = 129;
  const third = await syncPlan(target, edited, second.manifest, true);
  assert.equal(third.updated, 1);
  assert.equal(third.preserved, 3);
  assert.equal(three.price, 129);
  assert.equal(three.stock_quantity, 7);
  assert.notEqual(one.price, 129);
  assert.equal(one.status, "active");
  assert.equal(two.name, "Edited in ECOM");
  assert.equal(fake.saved.products.length, 418);
});
test("A conflicting SKU or another tenant's row stops before any media or record writes", async () => {
  const fake = mock();
  const target = await connect(sampleKey, storeId, fake.request);
  fake.saved.products.push({
    ...plan.rows.products[0],
    id: "11111111-1234-4444-abcd-000000000000",
  });
  await assert.rejects(syncPlan(target, plan, {}, true), /already uses/);
  fake.saved.products[0].store_id = "wrong";
  await assert.rejects(syncPlan(target, plan, {}, true), /mismatched tenant/);
  assert.equal(fake.writes.length + fake.objects.size, 0);
});
