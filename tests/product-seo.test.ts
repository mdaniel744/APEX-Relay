import assert from "node:assert/strict";
import test from "node:test";
import { pathFor, type Product } from "../lib/catalog";
import { catalogPlan, type Table } from "../lib/ecom-catalog";
import { projectOffers, readCatalog } from "../lib/ecom-read";
import { productPageSchema, productSchema, routeMeta } from "../lib/seo";
import { initial } from "../lib/storage";

const base = "https://store.example";
const storeId = "989e25d0-e2aa-44ec-81c5-1cf0a4c321b6";
const catalog = initial().products;
const helmet = catalog.find((p) => p.slug === "bell-racing-k1-sport-sa2025")!;

function metadata(p: Product, variant?: string, canBuy = false) {
  return routeMeta(
    base,
    pathFor(p).slice(1),
    [p],
    variant ? { variant } : {},
    p,
    {},
    canBuy,
  );
}

test("ECOM models and their selectable variants have distinct search snippets and stable model canonicals", async () => {
  const { rows } = catalogPlan(catalog, storeId);
  for (const row of rows.products) {
    row.status = "active";
    row.stock_quantity = 1;
  }
  const snapshot = await readCatalog(storeId, "test", async (url) =>
    Response.json(
      rows[new URL(String(url)).pathname.split("/").at(-1) as Table],
    ),
  );
  const models = projectOffers(catalog, [], snapshot);
  const modelTitles = new Set(),
    modelDescriptions = new Set();
  const titles = new Set(),
    descriptions = new Set();
  for (const model of models) {
    const modelMeta = metadata(model);
    modelTitles.add(modelMeta.title);
    modelDescriptions.add(modelMeta.description);
    for (const v of model.variants) {
      const meta = metadata(model, v.id);
      assert.equal(meta.alternates?.canonical, base + pathFor(model));
      assert.equal(meta.openGraph?.url, base + pathFor(model, v.id));
      assert.ok(
        meta.title && meta.description && meta.description.length <= 160,
      );
      assert.equal(meta.other?.["product:price:amount"], undefined);
      titles.add(meta.title);
      descriptions.add(meta.description);
      if (v.id === "AR-019-01") {
        assert.match(String(meta.title), /54-55 cm/);
        assert.match(meta.description, /1420C01/);
      }
    }
  }
  assert.ok(models.length > 0);
  assert.equal(modelTitles.size, models.length);
  assert.equal(modelDescriptions.size, models.length);
  assert.equal(titles.size, rows.products.length);
  assert.equal(descriptions.size, rows.products.length);
});

test("a reservation page never advertises a sale or invents a rating", () => {
  const page = productSchema(helmet, catalog, base, [], false);
  assert.equal(page["@type"], "WebPage");
  assert.equal(page.url, base + pathFor(helmet));
  assert.ok(!("offers" in page) && !("aggregateRating" in page));
  const reviewed = productSchema(
    helmet,
    catalog,
    base,
    [
      {
        id: "published",
        slug: helmet.slug,
        sku: helmet.variants[0].id,
        rating: 4,
        title: "",
        nickname: "Sam",
        body: "The sizing guide helped me choose a size.",
        created: Date.UTC(2026, 3, 5),
      },
    ],
    false,
  );
  assert.equal(reviewed["@type"], "Product");
  assert.ok(
    "aggregateRating" in reviewed &&
      reviewed.aggregateRating?.ratingValue === 4,
  );
  assert.ok(!("offers" in reviewed) && !("hasVariant" in reviewed));
  const inquiry = productPageSchema(
    base,
    "motorcycle/sample",
    "Jacket",
    "Sizes",
    ["/a.jpg", "/a.jpg", "/b.jpg"],
  );
  assert.deepEqual(inquiry.image, [base + "/a.jpg", base + "/b.jpg"]);
  assert.equal(inquiry.primaryImageOfPage?.contentUrl, base + "/a.jpg");
});

test("buyable schema preserves variant measurements, expiry years and connection options", () => {
  function schema(slug: string) {
    const item = catalog.find((p) => p.slug === slug)!;
    return JSON.parse(JSON.stringify(productSchema(item, catalog, base)));
  }
  const bell = schema("bell-racing-xd7-ultra-sa2025");
  assert.equal(bell.hasVariant[0].size, "57 minus");
  assert.equal(bell.hasVariant[1].size, "57 cm");
  assert.notEqual(bell.hasVariant[0].name, bell.hasVariant[1].name);
  assert.equal(bell.hasVariant[0].offers.url, bell.hasVariant[0].url);
  assert.match(
    bell.hasVariant[0].offers.availability,
    /https:\/\/schema.org\/(InStock|OutOfStock)$/,
  );
  assert.ok(
    metadata(helmet, helmet.variants[0].id, true).other?.[
      "product:price:amount"
    ],
  );
  const headset = schema("racecom-single-radio-headset");
  assert.equal(headset.hasVariant[0].size, undefined);
  assert.equal(headset.hasVariant[0].additionalProperty.name, "Configuration");
  assert.equal(headset.variesBy, undefined);
  const harness = schema("schroth-formula-2x2-racing-harness");
  assert.equal(harness.hasVariant[0].additionalProperty.name, "Expiry year");
  assert.equal(harness.variesBy, undefined);
});
