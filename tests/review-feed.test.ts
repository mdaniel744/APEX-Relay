import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test, { afterEach, beforeEach } from "node:test";
import { picture, seed, type Product } from "../lib/catalog";
import { reviewFeedResponse } from "../lib/review-feed";
import type { PublicReview } from "../lib/reviews";

const origin = "https://store.example";
const password = randomUUID();
const env = {
  APEX_ORIGIN: origin,
  APEX_CATALOG_VERIFIED: "true",
  APEX_PUBLIC_STORE: "true",
  APEX_REVIEW_FEED_ENABLED: "true",
  APEX_REVIEW_FEED_PASSWORD: password,
};
const saved = Object.keys(env).map((k) => [k, process.env[k]] as const);
beforeEach(() => {
  Object.assign(process.env, env);
});
afterEach(() => {
  for (const [key, old] of saved) {
    if (old === undefined) delete process.env[key];
    else process.env[key] = old;
  }
});

function request(pass: string = password) {
  const auth = Buffer.from("apex-relay:" + pass).toString("base64");
  return new Request(origin + "/feeds/google/product-reviews.xml", {
    headers: pass ? { authorization: "Basic " + auth } : {},
  });
}

function product(): Product {
  return {
    ...seed()[0],
    status: "Published",
    demo: false,
    cat: "helmets/auto/full-face",
    slug: "test-model",
    brand: "A & B",
    name: "Model <S>\uD800\uFFFF",
    photo: 1,
    variants: [
      {
        id: "SIZE/S",
        size: "S",
        stock: 0,
        gtin: "036000291452",
        mpn: "PART-S",
      },
      {
        id: "SIZE/L",
        size: "L",
        stock: 1,
        gtin: "4006381333931",
        mpn: "PART-L",
      },
    ],
    evidence: {
      assigned: true,
      sellerVerified: true,
      checkoutVerified: true,
      returnTerms: true,
      shippingVerified: true,
      eligiblePhoto: true,
      domain: origin,
      reviewedUntil: "2099-01-01",
      rightsEnd: "2099-01-01",
      width: 1024,
      height: 1024,
      bytes: 100000,
      model: "Test model",
      document: origin + "/private-doc",
      verifiedPhotoUrl: origin + picture(1),
    },
  };
}
function review(rating = 1): PublicReview {
  return {
    id: randomUUID(),
    slug: "test-model",
    sku: "SIZE/S",
    created: Date.parse("2024-03-03T09:00:00Z"),
    nickname: "A&B",
    rating,
    title: "",
    body: 'Test "text" & apostrophe\'s 🏍️',
  };
}
function fetchFeed(list: PublicReview[], p = product()) {
  return reviewFeedResponse(request(), async () => ({
    catalogSource: "ecom",
    products: [p],
    reviews: { [p.slug]: list },
  }));
}

test("guest reviews stay unverified in exports and raw contact fields are excluded", async () => {
  const publicItem = { ...review(4), verified: false };
  const privateItem = {
    ...review(5),
    email: "private@example.invalid",
    verified: false,
  };
  const xml = await (await fetchFeed([publicItem, privateItem])).text();
  assert(xml.includes("<is_verified_purchase>false</is_verified_purchase>"));
  assert(xml.includes(publicItem.id));
  assert(!xml.includes(privateItem.id) && !xml.includes(privateItem.email));
});

test("review export requires explicit opt-in, production settings and a dedicated login before any reads", async () => {
  const unexpected = async () => assert.fail("snapshot must remain unread");
  for (const key of Object.keys(env)) {
    delete process.env[key];
    const res = await reviewFeedResponse(request(), unexpected);
    assert.equal(res.status, 404, key);
    assert.equal(await res.text(), "");
    assert.match(res.headers.get("X-Robots-Tag")!, /noindex/);
    Object.assign(process.env, env);
  }
  for (const pass of ["", randomUUID()]) {
    const res = await reviewFeedResponse(request(pass), unexpected);
    assert.equal(res.status, 401);
    assert.match(res.headers.get("WWW-Authenticate")!, /^Basic /);
    assert.match(res.headers.get("Cache-Control")!, /no-store/);
  }
});

test("export preserves every rating and the purchased offer even when sold out", async () => {
  const reviews = [1, 2, 3, 4, 5].map(review);
  reviews[4].title = "A & B";
  const res = await fetchFeed([...reviews, reviews[0]]);
  assert.equal(res.status, 200);
  assert.equal(
    res.headers.get("Content-Type"),
    "application/xml; charset=utf-8",
  );
  assert.match(res.headers.get("Cache-Control")!, /private, no-store/);
  assert.match(res.headers.get("X-Robots-Tag")!, /noindex/);
  const body = await res.text();
  assert.match(
    body,
    /<version>2\.5<\/version><publisher><name>Apex Relay<\/name><\/publisher><reviews>/,
  );
  assert.equal(body.match(/<review>/g)?.length, 5);
  for (const r of reviews) {
    assert.ok(body.includes("<review_id>" + r.id + "</review_id>"));
    assert.ok(
      body.includes('<overall min="1" max="5">' + r.rating + "</overall>"),
    );
  }
  assert.equal(body.match(/<title>/g)?.length, 1);
  for (const fragment of [
    "<review_timestamp>2024-03-03T09:00:00.000Z</review_timestamp>",
    "<reviewer><name>A&amp;B</name></reviewer>",
    "<title>A &amp; B</title>",
    "<content>Test &quot;text&quot; &amp; apostrophe&apos;s 🏍️</content>",
    '<review_url type="group">' +
      origin +
      "/products/test-model#reviews</review_url>",
    "<gtin>036000291452</gtin>",
    "<mpn>PART-S</mpn>",
    "<sku>SIZE/S</sku>",
    "<brand>A &amp; B</brand>",
    "<offer_id>SIZE/S</offer_id>",
    "<product_name>Model &lt;S&gt;</product_name>",
    "<product_url>" +
      origin +
      "/products/test-model?variant=SIZE%2FS</product_url>",
    "<is_verified_purchase>true</is_verified_purchase>",
  ])
    assert.ok(body.includes(fragment), fragment);
  assert.doesNotMatch(
    body,
    /SIZE\/L|PART-L|4006381333931|private-doc|transaction_id|reviewer_id/,
  );
  assert.ok(!body.includes(password));
});

test("never infers a GTIN or exports stale identifiers", async () => {
  const p = product();
  p.evidence!.assigned = false;
  const mpnOnly = await (await fetchFeed([review()], p)).text();
  assert.ok(mpnOnly.includes("<mpn>PART-S</mpn>"));
  assert.doesNotMatch(mpnOnly, /gtin/);
  p.evidence!.noIdentifiers = true;
  const none = await (await fetchFeed([review()], p)).text();
  assert.ok(none.includes("<sku>SIZE/S</sku>"));
  assert.doesNotMatch(none, /gtin|mpn/);
});

test("empty, unverified or malformed data cannot produce a feed", async () => {
  const p = product();
  const internal = { ...review(), orderId: "private", status: "pending" };
  const invalid = [
    internal,
    review(0),
    review(6),
    review(1.5),
    { ...review(), sku: "unknown" },
    { ...review(), slug: "elsewhere" },
    { ...review(), id: "order-number" },
    { ...review(), created: NaN },
    { ...review(), title: "https://spam.example" },
    { ...review(), nickname: "person@example.com" },
    { ...review(), body: "Injected </content>" },
  ];
  assert.equal((await fetchFeed([])).status, 404);
  assert.equal((await fetchFeed(invalid)).status, 404);
  assert.equal((await fetchFeed([review()], { ...p, demo: true })).status, 404);
  assert.equal(
    (await fetchFeed([review()], { ...p, status: "Draft" })).status,
    404,
  );
  p.variants[0].gtin = "000000000000";
  assert.equal((await fetchFeed([review()], p)).status, 404);
});

test("failed reads return a retryable response without exporting partial data", async () => {
  const offline = await reviewFeedResponse(request(), async () => ({
    catalogSource: "unavailable",
    products: [],
    reviews: {},
  }));
  assert.equal(offline.status, 503);
  assert.equal(offline.headers.get("Retry-After"), "60");
  const failed = await reviewFeedResponse(request(), async () => {
    throw Error("internal database message");
  });
  assert.equal(failed.status, 503);
  assert.match(failed.headers.get("X-Robots-Tag")!, /noindex/);
  assert.equal(await failed.text(), "");
});
