import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { seed } from "../lib/catalog";
import { importedProducts } from "../lib/imported-products";
import { migrateCatalog } from "../lib/import-catalog";
import type { State } from "../lib/storage";
import type { Order } from "../lib/commerce";

const dir = mkdtempSync(path.join(tmpdir(), "relay-migration-"));
Object.assign(process.env, {
  DATABASE_URL: "",
  APEX_DATA_DIR: dir,
  APEX_ORIGIN: "",
  APEX_CATALOG_VERIFIED: "false",
  APEX_PUBLIC_STORE: "false",
  APEX_LIVE_PAYMENTS: "false",
});

test("Fresh local catalogs prioritize the imports and keep legacy SKUs usable", async () => {
  const { initial, published } = await import("../lib/storage");
  const state = initial();
  const assortment = importedProducts();
  assert(assortment.length > 0);
  assert.deepEqual(
    state.products.slice(0, assortment.length).map((p) => p.slug),
    assortment.map((p) => p.slug),
  );
  const ids = state.products.flatMap((p) => p.variants.map((v) => v.id));
  assert.equal(new Set(ids).size, ids.length);
  assert(ids.includes("LEAN-38"));
  const shop = published(state);
  for (const product of assortment)
    assert(
      shop.some((p) => p.slug === product.slug),
      product.slug,
    );
  try {
    process.env.APEX_LIVE_PAYMENTS = "true";
    assert.equal(published(state).length, 0);
  } finally {
    process.env.APEX_LIVE_PAYMENTS = "false";
  }
});

test("First read upgrades an existing SQLite catalog atomically without resetting orders or inventory", async () => {
  const { initial, transact } = await import("../lib/storage");
  const prior: State = {
    ...initial(),
    products: seed(),
    audit: ["prior edit"],
  };
  delete prior.importedCatalogVersion;
  prior.products[0].price = 19900;
  prior.products[0].variants[0].stock = 0;
  prior.products[0].editorial = { title: "Existing title" };
  prior.policies.shipping = "Edited shipping terms";
  prior.orders.push({ id: "existing", state: "Paid" } as Order);
  const db = new DatabaseSync(path.join(dir, "store.sqlite"));
  try {
    db.exec(
      "CREATE TABLE workspace(id INTEGER PRIMARY KEY, payload TEXT NOT NULL)",
    );
    db.prepare("INSERT INTO workspace VALUES(1,?)").run(JSON.stringify(prior));
    const read = (): State =>
      JSON.parse(
        String(
          db.prepare("SELECT payload FROM workspace WHERE id=1").get()!.payload,
        ),
      );
    assert.throws(
      () =>
        transact(() => {
          throw Error("cancel");
        }),
      /cancel/,
    );
    assert.deepEqual(read(), prior);
    await transact((s) => {
      s.policies.shipping = "temporary";
    }, false);
    const after = read();
    assert.equal(
      after.products.length,
      prior.products.length + importedProducts().length,
    );
    assert.deepEqual(
      after.products.slice(-prior.products.length),
      prior.products,
    );
    assert.deepEqual(after.orders, prior.orders);
    assert.deepEqual(after.policies, prior.policies);
    assert.deepEqual(after.audit.slice(1), prior.audit);
    await transact((s) => {
      s.products[0].variants[0].stock = 0;
      s.products[0].status = "Suspended";
    });
    await transact((s) => s.products.length);
    const final = read();
    assert.equal(final.products.length, after.products.length);
    assert.equal(final.products[0].variants[0].stock, 0);
    assert.equal(final.products[0].status, "Suspended");
    assert.deepEqual(final.audit, after.audit);
  } finally {
    db.close();
  }
});

test("Repeated imports preserve manual edits, SKU ownership and the previous rollback snapshot", async () => {
  const { initial } = await import("../lib/storage");
  const state = initial();
  delete state.importedCatalogVersion;
  const [edited, conflict, added] = importedProducts();
  edited.status = "Suspended";
  edited.price = 999;
  const other = { ...conflict, slug: "existing-owner" };
  state.products = [edited, other];
  state.backup = structuredClone(state.products);
  assert(migrateCatalog(state));
  assert.equal(
    state.products.find((p) => p.slug === edited.slug),
    edited,
  );
  assert(!state.products.some((p) => p.slug === conflict.slug));
  assert(state.audit[0].includes(conflict.slug));
  const active = state.products.find((p) => p.slug === added.slug)!;
  const backup = state.backup.find((p) => p.slug === added.slug)!;
  assert.deepEqual(active, backup);
  active.variants[0].stock += 1;
  assert.notEqual(active.variants[0].stock, backup.variants[0].stock);
  assert.equal(migrateCatalog(state), false);
});
