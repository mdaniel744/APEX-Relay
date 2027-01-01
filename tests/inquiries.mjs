import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import { createServer } from "node:http";
import os from "node:os";
import path from "node:path";

// Run against the production build with a fresh workspace. No ECOM, customer
// messages, processor calls or external image requests are needed.
const data = (name) =>
  JSON.parse(
    fs.readFileSync(
      new URL("../lib/" + name + ".json", import.meta.url),
      "utf8",
    ),
  );
const hidden = new Set(data("hidden-gear"));
const published = ({ slug }) => !hidden.has(slug);
const helmets = data("helmet-candidates").filter(published);
const jackets = [...data("jacket-research"), ...data("jacket-extra")].filter(
  published,
);
const categories = [
  ["/motorcycle/jackets", jackets],
  ["/motorcycle/helmet-styles", helmets],
];
const gear = [...jackets, ...helmets];
const { quotes } = data("gear-market");
function priceFor(slug) {
  const peers = quotes[slug];
  const average = peers.reduce((sum, q) => sum + q.cents, 0) / peers.length;
  const cents = Math.round((average * 0.97 + 1) / 100) * 100 - 1;
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
  });
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "apex-inquiries-"));
Object.assign(process.env, {
  APEX_DATA_DIR: dir,
  DATABASE_URL: "",
  APEX_SECRET: randomUUID(),
  APEX_ADMIN_KEY: randomUUID(),
  APEX_SUPPORT_KEY: randomUUID(),
  APEX_CATALOG_KEY: randomUUID(),
  APEX_ECOM_STORE_ID: "",
  APEX_ECOM_ANON_KEY: "",
  APEX_ECOM_DASHBOARD_ENV: "",
  APEX_ECOM_REQUIRED: "0",
  APEX_ORIGIN: "",
  APEX_PUBLIC_EMAIL: "",
  APEX_PUBLIC_ADDRESS: "",
  APEX_PUBLIC_PHONE: "",
  APEX_PUBLIC_COMPANY: "",
  APEX_PUBLIC_HOURS: "",
  APEX_PUBLIC_STORE: "false",
  APEX_SEARCH_PREVIEW: "0",
  APEX_CATALOG_VERIFIED: "false",
  APEX_REVIEW_FEED_ENABLED: "false",
  APEX_REVIEW_FEED_PASSWORD: "",
  APEX_GOOGLE_FEED: "false",
  APEX_BANK_TRANSFER_ENABLED: "false",
  APEX_CRYPTO_PROVIDER: "",
  APEX_LIVE_PAYMENTS: "false",
  STRIPE_SECRET_KEY: "",
  STRIPE_WEBHOOK_SECRET: "",
  SALES_TAX_BPS: "{}",
  NEXT_TELEMETRY_DISABLED: "1",
});

const { default: next } = await import("next");
const app = next({ dev: false, hostname: "127.0.0.1" });
await app.prepare();
const server = createServer(app.getRequestHandler());
await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
const base = "http://127.0.0.1:" + server.address().port;

function client() {
  const jar = new Map();
  return async (action, fields = {}, status = 200) => {
    const res = await fetch(base + "/api/store", {
      method: "POST",
      headers: {
        origin: base,
        cookie: [...jar].map(([k, v]) => k + "=" + v).join("; "),
        "content-type": "application/json",
      },
      body: JSON.stringify({ action, ...fields }),
    });
    for (const cookie of res.headers.getSetCookie()) {
      const [key, value] = cookie.split(";")[0].split("=");
      jar.set(key, value);
    }
    const result = await res.json();
    assert.equal(res.status, status, action + " " + (result.error || ""));
    return result;
  };
}

async function page(route) {
  const response = await fetch(base + route, { redirect: "manual" });
  assert.equal(response.status, 200, route);
  const html = await response.text();
  // Check both rendered markup and Next's serialized client props.
  assert(
    !html.includes("observedPrice") &&
      !html.includes("revitsport.com/") &&
      !html.includes("gear-market.json"),
    "Retailer pricing exposed on " + route,
  );
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  const main = visible.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1];
  assert(main, "Missing storefront on " + route);
  const schemas = [
    ...html.matchAll(
      /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
    ),
  ].map((match) => JSON.parse(match[1]));
  return { visible, main, schemas };
}

function inquiryOnly({ main, schemas }, route) {
  assert(
    !/Buy now|href="\/checkout|Reserve for 24 hours/i.test(main),
    "Purchase controls exposed on " + route,
  );
  assert(
    !/"@type":"(?:Offer|AggregateOffer)"|"offers":/.test(
      JSON.stringify(schemas),
    ),
    "Live offer schema on " + route,
  );
}

function gallery(main, name) {
  const thumbs = main.match(/<div class="thumbs"[^>]*>([\s\S]*?)<\/div>/)?.[1];
  assert(thumbs, "Missing photo thumbnails for " + name);
  const urls = new Set(
    [...thumbs.matchAll(/<img\b[^>]*?\bsrc="([^"]+)"/g)].map((m) => m[1]),
  );
  assert(urls.size > 1, "Expected distinct views of " + name);
}

async function checkSelection(route, color, size) {
  const query = "?" + new URLSearchParams({ color, size });
  const filtered = await page(route.slice(0, route.lastIndexOf("/")) + query);
  assert(
    filtered.main.includes(
      'href="' + route + query.replaceAll("&", "&amp;") + '"',
    ),
    "Missing filtered variant link for " + route,
  );
  const variant = await page(route + query);
  inquiryOnly(variant, route);
  assert(
    variant.main.includes(priceFor(route.split("/").at(-1))),
    "Missing selected price " + route,
  );
  assert(
    variant.main.includes("By request") && variant.main.includes("Add to cart"),
    "Missing inquiry status on " + route,
  );
  assert(
    variant.main.includes('aria-label="Color"') &&
      variant.main.includes('aria-label="Size"'),
    "Missing selectors on " + route,
  );
  const link = variant.main.match(/href="(\/contact\?topic=[^"]+)"/)?.[1];
  assert(link, "Missing inquiry link on " + route);
  const topic = new URL(
    link.replaceAll("&#x27;", "'").replaceAll("&amp;", "&"),
    base,
  ).searchParams.get("topic");
  assert(
    topic.includes(color) && topic.includes("Size " + size),
    "Incorrect selected variant in inquiry for " + route + " received " + topic,
  );
  gallery(variant.main, route);
}

try {
  const { visible } = await page("/");
  const footer = visible.match(/<footer\b[^>]*>([\s\S]*?)<\/footer>/)?.[1];
  assert(footer?.includes('href="mailto:support@apexrelaysports.com"'));
  const address = "3620 N Pacific Hwy, Medford, OR 97501";
  assert(footer.includes(address));
  assert(
    !visible.includes("Anytown") && !visible.includes("Placeholder address"),
  );
  assert((await page("/contact")).main.includes(address));
  for (const slug of [
    "revit-tornado-4-h2o-jacket",
    "agv-k6-s-helmet",
    "alpinestars-stella-faster-v3-leather-jacket",
    "bell-mx-9-adventure-mips-helmet",
  ]) {
    assert(visible.includes(priceFor(slug)), "Missing home price for " + slug);
  }
  assert(!footer.includes('href="tel:'));
  for (const slug of hidden) {
    const category = slug.endsWith("-helmet") ? "helmet-styles" : "jackets";
    const url = "/motorcycle/" + category + "/" + slug;
    assert(!visible.includes(url), "Hidden home listing " + slug);
    const res = await fetch(base + url, { redirect: "manual" });
    await res.arrayBuffer();
    assert.equal(res.status, 404, url);
    const search = await page("/search?q=" + encodeURIComponent(slug));
    assert(!search.main.includes('href="' + url), "Hidden search hit " + slug);
  }
  for (const [route, items] of categories) {
    assert(
      visible.includes('href="' + route + '"'),
      "Missing home link to " + route,
    );
    const collection = await page(route);
    inquiryOnly(collection, route);
    assert(items.length, "Empty sourcing list for " + route);
    const cards = collection.main
      .split('<article class="gear-tile">')
      .slice(1)
      .map((c) => c.split("</article>")[0]);
    assert.equal(cards.length, items.length);
    for (const { slug } of items) {
      const url = route + "/" + slug;
      const card = cards.find((c) => c.includes('href="' + url + '"'));
      const price = priceFor(slug);
      assert(card?.includes(price), "Missing card price for " + slug);
      const detail = await page(url);
      inquiryOnly(detail, url);
      assert(
        detail.main.includes('<strong class="price">' + price + "</strong>"),
        "Missing price for " + slug,
      );
      assert(
        detail.main.includes("Add to cart") &&
          !detail.main.includes("Check availability") &&
          detail.main.includes("Estimated") &&
          detail.main.includes("cannot be reserved or paid for online"),
        "Missing request cart control or disclosure on " + slug,
      );
    }
    const sorted = await page(route + "?order=low");
    const prices = Array.from(
      sorted.main.matchAll(/<strong class="price">\$([\d.,]+)<\/strong>/g),
      (m) => Number(m[1].replaceAll(",", "")),
    );
    assert.equal(prices.length, items.length);
    assert.deepEqual(
      prices,
      [...prices].sort((a, b) => a - b),
    );
    const search = "/search?q=" + encodeURIComponent(items[0].slug);
    const result = await page(search);
    assert(result.main.includes(priceFor(items[0].slug)));
    assert(
      !(await page(search + "&max=1")).main.includes(
        'href="' + route + "/" + items[0].slug,
      ),
    );
    assert(
      (await page(search + "&min=1")).main.includes(priceFor(items[0].slug)),
    );
    assert(
      result.main.includes('href="' + route + "/" + items[0].slug),
      "Missing inquiry search result for " + route,
    );
  }

  await checkSelection(
    "/motorcycle/jackets/revit-tornado-4-h2o-jacket",
    "Sand/Black",
    "3XL",
  );
  await checkSelection(
    "/motorcycle/helmet-styles/agv-k1-s-helmet",
    "White",
    "2XL",
  );
  const invalid = await page(
    "/motorcycle/jackets/revit-tornado-4-h2o-jacket?color=Sand%2FBlack&size=bad-size",
  );
  assert(
    invalid.main.includes("Sizing%20help") &&
      !invalid.main.includes("bad-size"),
    "Invalid size entered the inquiry",
  );

  const bell = await page(
    "/products/bell-racing-k1-sport-sa2025?variant=AR-019-01",
  );
  assert(bell.main.includes("AR-019-01") && bell.main.includes("White"));
  assert(
    bell.main.includes("Add to cart"),
    "Existing inventory must remain purchasable",
  );
  gallery(bell.main, "Bell K1 Sport");
  const group = bell.schemas.find((item) => item["@type"] === "ProductGroup");
  const cached = data("gallery-cache");
  const sources = data("existing-photo-sources").find(
    (c) => c.slug === "bell-racing-k1-sport-sa2025",
  );
  const expected = sources.photos.map((p) => cached[p.url]).filter(Boolean);
  const offer = group?.hasVariant.find((item) => item.sku === "AR-019-01");
  assert(
    offer?.offers &&
      Array.isArray(offer.image) &&
      new Set(offer.image).size === 1 + expected.length &&
      expected.every((path) => offer.image.includes(base + path)),
    "Missing product offer or additional images in JSON-LD",
  );

  const admin = client(),
    support = client();
  const shopper = client();
  const requested = {
    kind: "Support",
    email: "test@example.com",
    topic: "Stock and price request · AGV K1 S Helmet + 1",
    body: [
      "Please confirm stock, final pricing and delivery for the following items.",
      "1 × AGV K1 S Helmet | White | Size 2XL | agv-k1-s-helmet",
      "2 × REV'IT! Tornado 4 H2O Jacket | Sand/Black | Size 3XL | revit-tornado-4-h2o-jacket",
    ].join("\n"),
  };
  const confirmation = await shopper("ticket", requested);
  const history = await shopper("history");
  assert(history.tickets.some((row) => row.id === confirmation.id));
  assert.deepEqual(history.orders, []);
  await client()("dashboard", {}, 403);
  await support("login", { code: process.env.APEX_SUPPORT_KEY });
  const limited = await support("dashboard");
  const received = limited.tickets.find((row) => row.id === confirmation.id);
  assert.equal(received?.state, "Received");
  assert.equal(received?.body, requested.body);
  assert.deepEqual(limited.candidates, []);
  assert.deepEqual(limited.products, []);
  await admin("login", { code: process.env.APEX_ADMIN_KEY });
  const dashboard = await admin("dashboard");
  assert.equal(dashboard.candidates.length, gear.length);
  assert.deepEqual(
    new Set(dashboard.candidates.map((c) => c.slug)),
    new Set(gear.map((c) => c.slug)),
  );
  assert(
    dashboard.candidates.every((c) => c.observedPriceCents > 0),
    "Missing staff sourcing prices",
  );
  const { xml } = await admin("xml");
  assert(
    xml.includes("<g:id>AR-019-01</g:id>"),
    "Preview feed is missing a real offer",
  );
  for (const { slug } of gear) {
    assert(
      !dashboard.products.some((p) => p.slug === slug),
      "Inquiry in stock records: " + slug,
    );
    assert(
      !xml.includes("/" + slug + "<") &&
        !xml.includes("/" + slug + "?") &&
        !xml.includes(">" + slug + "<"),
      "Inquiry in merchant preview: " + slug,
    );
  }
  for (const feed of ["us-en.xml", "product-reviews.xml"]) {
    const res = await fetch(base + "/feeds/google/" + feed);
    assert.equal(res.status, 404, feed);
    await res.arrayBuffer();
  }
  console.log(
    "Footer, " +
      gear.length +
      " inquiry listings, search, color/size links, galleries, staff access and feed isolation passed.",
  );
} catch (error) {
  process.exitCode = 1;
  throw error;
} finally {
  await new Promise((done) => server.close(done));
  await app.close();
  globalThis.relayDb?.close();
  fs.rmSync(path.join(dir, "store.sqlite"), { force: true });
  fs.rmdirSync(dir);
}
