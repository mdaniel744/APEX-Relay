import puppeteer from "puppeteer-core";
import { createServer } from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import next from "next";

// Keep E2E orders in a fresh local database even on a configured workstation.
// Explicit empty values prevent Next from loading credentials from .env.local.
Object.assign(process.env, {
  APEX_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), "relay-check-")),
  APEX_ADMIN_KEY: randomUUID(),
  APEX_SECRET: randomUUID(),
  APEX_LIVE_PAYMENTS: "false",
  APEX_BANK_TRANSFER_ENABLED: "false",
  APEX_CRYPTO_PROVIDER: "",
  APEX_PUBLIC_STORE: "false",
  APEX_GOOGLE_FEED: "false",
  APEX_CATALOG_VERIFIED: "false",
  DATABASE_URL: "",
  STRIPE_SECRET_KEY: "",
  STRIPE_WEBHOOK_SECRET: "",
  SALES_TAX_BPS: "{}",
  NEXT_TELEMETRY_DISABLED: "1",
});
const app = next({ dev: false, hostname: "127.0.0.1" });
const srv = createServer(app.getRequestHandler());
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
const base = "http://127.0.0.1:" + srv.address().port;
process.env.APEX_ORIGIN = base;
const folder = "test-output";
fs.mkdirSync(folder, { recursive: true });
let browser,
  page,
  step = "server startup";
try {
  await app.prepare();
  const executablePath = [
    process.env.CHROME_PATH,
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/usr/bin/chromium",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find((p) => p && fs.existsSync(p));
  browser = await puppeteer.launch({
    executablePath,
    headless: true,
    pipe: false,
    timeout: 25000,
    args: ["--no-first-run", "--disable-background-networking"],
  });
  page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  page.on("response", (response) => {
    const { origin, pathname } = new URL(response.url());
    if (
      origin === base &&
      response.status() >= 400 &&
      (response.status() >= 500 ||
        ["stylesheet", "script", "image", "font"].includes(
          response.request().resourceType(),
        ))
    )
      errors.push(response.status() + " " + pathname);
  });
  const noOverflow = async () => {
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    assert(extra <= 1, step + " overflows viewport by " + extra + "px");
  };
  const go = async (url) => {
    step = url;
    const r = await page.goto(base + url, { waitUntil: "networkidle2" });
    assert.equal(r.status(), 200, url);
    await page.waitForSelector("main");
    await noOverflow();
  };
  const visible = (selector) =>
    page.waitForSelector(selector, { visible: true });
  const click = async (selector) => {
    step = "Click " + selector;
    await page.locator(selector).click();
  };
  const see = async (text, scope = "main") => {
    step = "Find " + text + " in " + scope;
    await page.waitForFunction(
      (text, scope) =>
        document
          .querySelector(scope)
          ?.innerText.toLowerCase()
          .includes(text.toLowerCase()),
      {},
      text,
      scope,
    );
  };
  const finishTransitions = () =>
    page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((a) => a.effect.getTiming().duration <= 900)
          .map((a) => a.finished.catch(() => {})),
      ),
    );
  const snap = async (name) => {
    step = "Capture " + name;
    await noOverflow();
    await page.screenshot({ path: path.join(folder, name + ".png") });
  };
  const field = (name) => '#guest-checkout [name="' + name + '"]';
  const heading = (text) => see(text, "main h1");
  const drawer = 'dialog[open][aria-label="Shopping cart"]';

  await page.setViewport({ width: 1440, height: 960 });
  await go("/");
  await visible(".brandStrip");
  await snap("home");
  await page.mouse.move(12, 12);
  await page.waitForSelector('.hero[data-playing="true"]');
  await heading("connect");
  assert.equal(
    await page.$('.motionToggle, button[aria-label*="Pause"]'),
    null,
  );
  await page.hover(".hero .primary");
  await page.waitForSelector('.hero[data-playing="false"]');
  await finishTransitions();
  await snap("pit-slide");
  await click('button[aria-label="Next slide"]');
  await heading("track suit");
  await page.waitForFunction(
    () =>
      document.querySelector(".heroCopy p").getBoundingClientRect().bottom <
      document.querySelector(".heroControls").getBoundingClientRect().top,
  );
  await finishTransitions();
  await snap("suit-slide");
  await page.mouse.move(12, 12);
  await page.waitForSelector('.hero[data-playing="true"]');
  await click('button[aria-label="Next slide"]');
  await heading("Find a race");
  await page.hover('.nav a[href="/helmets"]');
  await visible('#nav-helmets .deptLinks a[href="/helmets/auto/full-face"]');
  await page.hover("#nav-helmets .menuFeature");
  await finishTransitions();
  await snap("desktop-menu");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".drop", { hidden: true });
  await page.focus('.nav a[href="/driver-gear"]');
  await page.keyboard.press("ArrowDown");
  await page.waitForSelector("#nav-driver-gear a:focus");
  await page.keyboard.press("Escape");
  await page.waitForSelector('button[aria-label="Show Driver Gear"]:focus');
  await page.keyboard.press("Enter");
  await visible("#nav-driver-gear");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".drop", { hidden: true });
  await page.hover('.nav a[href="/brands"]');
  await visible(".brandIndex");
  assert.equal(
    await page.$$eval(".brandIndex .deptLinks a", (a) => a.length),
    23,
  );
  await page.mouse.move(1, 1);
  await page.waitForSelector(".drop", { hidden: true });

  await page.setViewport({ width: 1366, height: 840 });
  await go("/");
  const names = await page.$$eval(".brandRun:first-child a", (els) =>
    els.map((el) => el.pathname),
  );
  assert.equal(new Set(names).size, 23);
  assert.deepEqual(
    await page.$$eval(".brandRun:last-child a", (els) =>
      els.map((el) => el.pathname),
    ),
    names,
  );
  await page.waitForFunction(
    () => document.querySelector(".brandStrip").scrollLeft > 10,
  );
  assert.equal(
    await page.$('footer [href="/admin"], footer .motionSetting'),
    null,
  );
  assert.deepEqual(
    await page.$$eval(".footerPolicies a", (links) =>
      links.map((a) => a.pathname),
    ),
    ["/terms", "/privacy", "/accessibility"],
  );
  assert.doesNotMatch(
    await page.$eval("footer", (f) => f.innerText),
    /staff access|reduce motion|contiguous US ground delivery/i,
  );
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.mouse.move(12, 12);
  await page.waitForSelector('.brandStrip[data-playing="true"]');
  await page.$eval(".brandStrip", (el) => {
    el.scrollLeft = el.firstElementChild.offsetWidth - 4;
  });
  await page.waitForFunction(
    () => document.querySelector(".brandStrip").scrollLeft < 100,
  );
  await page.hover(".brandStrip");
  await page.waitForSelector('.brandStrip[data-playing="false"]');
  await page.$eval(".featuredBrands", (el) =>
    el.scrollIntoView({ block: "center" }),
  );
  await page.$$eval(".brandStrip img", (imgs) =>
    Promise.all(
      imgs.map((i) => {
        i.loading = "eager";
        return i.decode();
      }),
    ),
  );
  await snap("featured-brands");
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "reduce" },
  ]);
  await page.mouse.move(1, 1);
  await page.waitForSelector('.hero[data-playing="false"]');
  await page.waitForSelector('.brandStrip[data-playing="false"]');
  await page.waitForSelector(".motionToggle", { hidden: true });
  await click('button[aria-label="Next slide"]');
  await heading("connect");
  await page.emulateMediaFeatures([]);
  const featured = await page.$$eval("main .productcard > a", (links) =>
    links.map((a) => a.pathname),
  );
  assert.equal(featured.length, 20);
  assert.equal(new Set(featured).size, 20);
  await go("/shipping");
  await see("$12.95");
  await see("$29.95");
  await see("$149.00");
  await snap("shipping");
  await go("/returns");
  await see("30 days");
  await snap("returns");
  await go("/returns/start");
  await visible('a[href*="topic=Return"]');
  await go("/contact?topic=Delivery");
  assert.equal(
    await page.$eval('input[name="topic"]', (el) => el.value),
    "Delivery",
  );
  await snap("contact");
  await page.type('main input[name="email"]', "test@example.com");
  await page.type('main input[name="reference"]', "Size M");
  await page.type("main textarea", "Can you confirm delivery times?");
  await click("main form button.primary");
  await see("Request saved");
  await go("/about");
  await heading("About Apex Relay");
  await snap("about");
  await go("/brands");
  await heading("Racing brands");
  const brandCount = await page.$$eval(".brandGrid a", (links) => links.length);
  assert(brandCount >= 23);
  await page.$$eval(".brandGrid img", (imgs) =>
    Promise.all(
      imgs.map((i) => {
        i.loading = "eager";
        return i.decode();
      }),
    ),
  );
  await snap("brand-directory");
  await click(".guideFilters button:nth-child(6)");
  await page.waitForFunction(
    () => document.querySelectorAll(".brandGrid a").length === 2,
  );
  await page.type(".brandSearch input", "Kinetic Verdict");
  await page.waitForFunction(
    () => document.querySelectorAll(".brandGrid a").length === 1,
  );
  await click(".brandGrid a");
  await heading("FLY Racing");
  await visible(
    '.productcard a[href="/products/fly-racing-kinetic-verdict-helmet"]',
  );
  assert.equal(await page.$(".modelAsk"), null);
  await click(
    '.productcard a[href="/products/fly-racing-kinetic-verdict-helmet"]',
  );
  await heading("Kinetic Verdict");
  await see("$169.95");
  await snap("fly-product");
  await click(".purchase button.primary");
  await visible(drawer);
  await see("Kinetic Verdict", drawer);
  await click(drawer + ' a[href="/cart"]');
  await visible("main .purchase-remove");
  await click('main a[href="/checkout"]');
  await visible("#guest-checkout");
  await see("Kinetic Verdict");
  await snap("new-gear-checkout");
  await go("/cart");
  await click("main .purchase-remove");
  await page.waitForSelector("main .purchase-remove", { hidden: true });
  await go("/shop");
  await visible('.productcard a[href="/products/bell-racing-k1-sport-sa2025"]');
  await snap("imported-shop");
  await go("/search?q=RS7-K");
  await see("Bell Racing", ".matchingGuides");
  await go("/brands/bell-racing");
  await snap("bell-guide");
  await page.setViewport({ width: 1440, height: 960 });

  await go("/helmets");
  await snap("collection");
  await page.select(".toolbar select", "low");
  await page.waitForFunction(
    () => new URL(location.href).searchParams.get("order") === "low",
  );
  await page.locator('.toolbar input[type="search"]').fill("sol");
  await page.waitForFunction(() => {
    const cards = document.querySelectorAll(".productcard");
    return (
      cards.length > 0 &&
      cards.length < 12 &&
      document.querySelector('.productcard a[href="/products/v1-sol"]')
    );
  });

  await go("/products/lean?variant=LEAN-38&utm_source=google");
  await see("LEAN-38");
  await see("$1,600.00");
  const seo = await page.evaluate(() => {
    const image = document.querySelector(".gallery .photo img");
    return {
      canonical: document.querySelector('link[rel="canonical"]')?.href,
      description: document.querySelector('meta[name="description"]')?.content,
      alt: image?.alt,
      title: image?.title,
      width: image?.naturalWidth,
      schema: [
        ...document.querySelectorAll('script[type="application/ld+json"]'),
      ].map((s) => JSON.parse(s.textContent)),
      tags: document.querySelectorAll(".pdp-tags a").length,
      related: document.querySelectorAll(".pdp-related a").length,
    };
  });
  assert.equal(new URL(seo.canonical).pathname, "/products/lean");
  assert(!seo.canonical.includes("utm_"));
  assert(
    seo.description?.length > 40 && seo.alt && seo.title && seo.width > 0,
    "Missing product SEO/image",
  );
  assert(
    JSON.stringify(seo.schema).includes("LEAN-38"),
    "Missing SKU in JSON-LD",
  );
  assert(seo.tags && seo.related, "Missing tags or related products");
  await snap("product");
  await click(".thumbs button:nth-child(2)");
  await page.waitForFunction(
    (title) => {
      const image = document.querySelector(".gallery .photo img");
      return (
        image?.title &&
        image.title !== title &&
        image.alt &&
        image.naturalWidth > 0
      );
    },
    {},
    seo.title,
  );
  await click('.gallery button[aria-label="Zoom product"]');
  await visible("dialog[open] img.zoomed[title][alt]");
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { hidden: true });
  await click('.pdp-tags a[href*="tag="]');
  await visible('.chips button[data-filter="tag"]');
  assert(new URL(page.url()).searchParams.get("tag"));
  await visible('.productcard a[href="/products/lean"]');
  await click('.chips button[data-filter="tag"]');
  await page.waitForFunction(
    () => !new URL(location.href).searchParams.has("tag"),
  );

  await go("/products/lean?variant=LEAN-42");
  await see("LEAN-42");
  assert.equal(
    await page.$(".purchase button.primary:enabled"),
    null,
    "Sold-out size can be added",
  );
  await go("/products/lean?variant=LEAN-38");
  await page.$$eval(".options button", (els) =>
    els.find((el) => el.innerText.trim() === "40").click(),
  );
  await see("LEAN-40");
  assert.equal(new URL(page.url()).searchParams.get("variant"), "LEAN-40");
  await click(".purchase button.primary");
  await visible(drawer);
  await see("$1,600.00", drawer);
  await snap("cart-drawer");
  await click(drawer + ' a[href="/cart"]');
  await visible('main [aria-label^="Increase quantity"]');
  assert.equal(
    await page.$eval("main .purchase-size select", (el) => el.value),
    "LEAN-40",
  );
  await click('main [aria-label^="Increase quantity"]');
  await see("$3,200.00");
  await page.reload({ waitUntil: "networkidle2" });
  await see("$3,200.00");
  await snap("cart");
  await click('main [aria-label^="Decrease quantity"]');
  await see("$1,600.00", ".purchase-total");
  await click('main a[href="/checkout"]');
  await visible("#guest-checkout");
  await snap("checkout");

  const methods = {
    card: "Credit or debit card",
    bank: "Bank transfer",
    crypto: "Cryptocurrency",
  };
  const checkUnconfiguredPayment = async () => {
    assert.equal(new URL(page.url()).origin, base);
    const unsafe = await page.$eval("main", (main) => {
      // Pending orders may only link to store pages. Never let this
      // fixture direct a user to an external gateway or wallet.
      const links = Array.from(
        main.querySelectorAll("a[href], form[action], button[formaction]"),
      );
      const invalidLink = links.some((el) => {
        const href =
          el.getAttribute("href") ??
          el.getAttribute("action") ??
          el.getAttribute("formaction");
        return (
          !href ||
          href === "#" ||
          new URL(href, location.href).origin !== location.origin
        );
      });
      const fields = Array.from(main.querySelectorAll("input, textarea"));
      const sensitive = fields.some((el) => {
        const identifiers = [
          el.name,
          el.id,
          el.placeholder,
          el.autocomplete,
          el.getAttribute("aria-label"),
        ].join(" ");
        return /\bcc-|card.?number|cvc|cvv|expiry|expiration|security.?code|wallet.?address|account.?number|routing.?number|iban|passphrase|seed.?phrase|private.?key/i.test(
          identifiers,
        );
      });
      return {
        invalidLink,
        sensitive,
        fakePayment:
          !!main.querySelector(
            'iframe, .purchase-bank, [href^="bitcoin:"], [href^="ethereum:"]',
          ) ||
          [...main.querySelectorAll("a, button")].some((el) =>
            /^(pay now|resume payment|pay with|connect wallet|send crypto|continue to stripe)/i.test(
              el.innerText.trim(),
            ),
          ),
      };
    });
    assert.deepEqual(unsafe, {
      invalidLink: false,
      sensitive: false,
      fakePayment: false,
    });
  };
  const checkout = async (method, mobile = false) => {
    const label = methods[method];
    const suffix = mobile ? "Phone" : method === "bank" ? "-bank" : "";
    const selected = field("payment") + '[value="' + method + '"]';
    await visible("#guest-checkout");
    const choices = await page.$$eval(
      '#guest-checkout input[name="payment"][type="radio"]',
      (els) =>
        els
          .filter((el) => !el.disabled)
          .map((el) => el.value)
          .sort(),
    );
    assert.deepEqual(choices, Object.keys(methods).sort());
    for (const caption of Object.values(methods))
      await see(caption, "#guest-checkout");
    assert.doesNotMatch(
      await page.$eval("#guest-checkout", (el) => el.innerText),
      /simulated|test order|test outcome/i,
    );
    for (const [name, value] of Object.entries({
      email: "driver@example.com",
      name: "Racer Example",
      address: "100 Example Avenue",
      city: "New York",
      zip: "10001",
    }))
      await page.locator(field(name)).fill(value);
    await page.select(field("state"), "NY");
    if (method === "card") {
      await click(field("same"));
      await visible(field("billing-name"));
      await click(field("same"));
      await click(field("delivery") + '[value="express"]');
      await see("$1,629.95");
      await click(field("delivery") + '[value="ground"]');
      await page.waitForFunction(
        () =>
          !document
            .querySelector("#guest-checkout")
            .innerText.includes("$1,629.95"),
      );
    }
    // Exercise an actual change even when this order uses the default option.
    await click(
      field("payment") +
        (method === "bank" ? '[value="card"]' : '[value="bank"]'),
    );
    await click(selected);
    await visible(selected + ":checked");
    await see("No payment is taken now", "#guest-checkout");
    await checkUnconfiguredPayment();
    await page.$eval(selected, (el) =>
      (el.closest("section") || el).scrollIntoView({
        block: "center",
        behavior: "instant",
      }),
    );
    await snap("payment-" + method);

    const review = async () => {
      await click("#review-order");
      await visible("#place-order");
      await see(label, ".purchase-pay-selected");
      await see(label, ".purchase-pay-summary");
      await see(mobile ? "$161.95" : "$1,600.00", ".purchase-total");
      await checkUnconfiguredPayment();
    };
    await review();
    await click("#change-payment");
    await visible(selected + ":checked");
    assert.equal(await page.$eval(field("zip"), (el) => el.value), "10001");
    await review();
    await click(field("agree"));
    await snap("review" + suffix);
    await click("#place-order");
    await heading("Order received");
    await see("Awaiting payment");
    await see("No payment has been taken");
    await see(label, ".purchase-pay-summary");
    await checkUnconfiguredPayment();
    await see(mobile ? "$161.95" : "$1,600.00", ".purchase-total");
    const url = new URL(page.url());
    assert.equal(url.pathname, "/order-confirmation");
    const id = url.searchParams.get("id");
    assert.match(id, /^AR-[A-Z0-9-]+$/);
    await snap("receipt" + suffix);
    await page.reload({ waitUntil: "networkidle2" });
    await see(id);
    await see("Awaiting payment");
    await see(label, ".purchase-pay-summary");
    await go("/account");
    await see(id);
    const orderLink = 'main a.purchase-history[href*="' + id + '"]';
    assert.equal(
      (await page.$$(orderLink)).length,
      1,
      "Duplicate order in history",
    );
    await see(label, orderLink);
    await see("Awaiting payment", orderLink);
    await click(orderLink);
    await page.waitForFunction(() => location.pathname === "/orders/track");
    await see("Awaiting payment");
    await see(label, ".purchase-pay-summary");
    await checkUnconfiguredPayment();
    await page.$$eval("main button", (els) =>
      els.find((b) => /cancel order/i.test(b.innerText)).click(),
    );
    await click("#confirm-cancel");
    await heading("Order canceled");
    await go("/cart");
    await see("empty");
    return id;
  };
  const desktopOrder = await checkout("card");
  await go("/products/lean?variant=LEAN-40");
  await click(".pdp-buy-now");
  const bankOrder = await checkout("bank");
  assert.notEqual(desktopOrder, bankOrder);
  console.log(
    "Desktop product, tags, quantity, checkout, order history and cancellation passed.",
  );

  await go("/products/set-0");
  const components = await page.$$(".pdp-parts select");
  assert.equal(components.length, 3);
  for (const [index, sku] of ["SPRINT-M", "GRIP-S", "SHIFT-41"].entries()) {
    await components[index].select(sku);
  }
  await visible(".purchase button.primary:enabled");
  await go("/communications/kit-builder");
  await page.select(".split label:nth-of-type(4) select", "coil");
  await see("$765.00");
  await snap("kit");
  await go("/admin");
  await page.type("input[name=code]", process.env.APEX_ADMIN_KEY);
  await click("form .primary");
  await visible(".admin");
  await snap("staff");
  await click("::-p-text(ECOM)");
  await see("Product sync");
  await see("No verified sync yet");
  await snap("ecom");
  await click("::-p-text(Business details)");
  await page.type('main input[name="email"]', "orders@example.com");
  await page.type('main input[name="phone"]', "+1 (202) 555-0176");
  await click("main form button.secondary");
  await see("Saved.");
  await go("/contact");
  await visible('main a[href="mailto:orders@example.com"]');
  await visible('footer a[href="tel:+12025550176"]');

  await page.setViewport({
    width: 390,
    height: 844,
    isMobile: true,
    hasTouch: true,
  });
  await go("/");
  await snap("mobile");
  await page.waitForFunction(
    () =>
      document.querySelector(".slideMeter").getBoundingClientRect().width > 10,
  );
  assert.equal(await page.$(".motionToggle"), null);
  // Use a continuous drag. Chromium can consume the next tap to stop a
  // synthetic fling when touchStart and touchEnd are a single frame apart.
  const finger = await page.touchscreen.touchStart(302, 233);
  for (let step = 1; step <= 12; step++)
    await finger.move(302 - 11 * step, 233);
  await finger.end();
  await heading("connect");
  // Wait until the swipe transition settles before synthesizing a separate tap.
  await page.waitForFunction(
    () =>
      getComputedStyle(document.querySelector('.backdrop[data-current="true"]'))
        .opacity === "1",
  );
  await snap("mobile-pit");
  await page.tap('[aria-label="Previous slide"]');
  await heading("Find a race");
  await page.tap('button[aria-label="Open menu"]');
  await visible(".mobileShop");
  await finishTransitions();
  await snap("mobile-navigation");
  await page.tap('[data-dept="motorcycle"]');
  await visible('.mobileSub a[href="/motorcycle/helmets"]');
  await finishTransitions();
  await snap("mobile-department");
  await page.tap(".deptBack");
  await visible('[data-dept="motorcycle"]');
  await page.tap('[data-dept="communications"]');
  await visible('.mobileSub a[href="/communications/kit-builder"]');
  await page.tap('dialog[open] [aria-label="Close dialog"]');
  await page.waitForSelector(".mobileShop", { hidden: true });
  await page.tap('button[aria-label="Next slide"]');
  await heading("connect");
  await go("/driver-gear");
  await snap("collectionPhone");
  await click(".toolbar button.mobile");
  await visible("dialog[open] .controls");
  await click('dialog[open] .controls input[type="checkbox"]');
  await page.keyboard.press("Escape");
  await page.waitForSelector("dialog[open]", { hidden: true });
  assert(new URL(page.url()).searchParams.has("available"));
  await go("/products/v1-sol");
  await snap("productPhone");
  await page.select(".pdp-interface select", "ocean");
  await see("Incompatible interface");
  await click(".purchase button.primary");
  await visible(drawer);
  await snap("drawerPhone");
  await click(drawer + ' a[href="/cart"]');
  await visible("main .purchase-remove");
  await snap("cartPhone");
  await click(".purchase-remove");
  await see("empty");
  await go("/products/grip?variant=GRIP-M");
  await click(".pdp-buy-now");
  await visible("#guest-checkout");
  await see("$149.00");
  await see("$12.95");
  await snap("checkoutPhone");
  const mobileOrder = await checkout("crypto", true);
  assert.equal(new Set([desktopOrder, bankOrder, mobileOrder]).size, 3);
  await go("/account");
  for (const [id, label] of [
    [desktopOrder, methods.card],
    [bankOrder, methods.bank],
    [mobileOrder, methods.crypto],
  ]) {
    const row = 'a.purchase-history[href*="' + id + '"]';
    await see(label, row);
    await see("Canceled", row);
  }
  await snap("payment-history");
  console.log(
    "All three payment choices preserved through review, unpaid receipt, tracking and cancellation.",
  );

  for (const [name, url] of Object.entries({
    kitPhone: "/communications/kit-builder",
    customPhone: "/motorcycle/custom",
  })) {
    await go(url);
    await snap(name);
  }
  for (const [width, height] of [
    [360, 800],
    [768, 1024],
    [1024, 768],
    [844, 390],
  ]) {
    await page.setViewport({ width, height });
    await go("/");
    await snap("home-" + width);
    await go("/brands");
    await go("/brands/io-port");
    await go("/shop");
    await go("/products/v1-sol");
  }
  assert.deepEqual(errors, []);
  console.log(
    "Mobile filters, cart removal, Buy now, unpaid checkout and responsive checks passed.",
  );
} catch (error) {
  console.error("E2E failed at:", step, error);
  if (page && !page.isClosed()) {
    console.error(
      await page
        .evaluate(() => ({
          path: location.pathname,
          heading: document.querySelector("main h1")?.innerText,
          alerts: [...document.querySelectorAll('[role="alert"]')].map(
            (el) => el.innerText,
          ),
          invalid: [
            ...document.querySelectorAll("input:invalid, select:invalid"),
          ].map((el) => el.name),
        }))
        .catch(() => "Page closed"),
    );
    await page
      .screenshot({ path: path.join(folder, "failure.png") })
      .catch(() => {});
  }
  process.exitCode = 1;
} finally {
  if (browser) await browser.close();
  srv.closeAllConnections();
  srv.close();
  await app.close();
}
