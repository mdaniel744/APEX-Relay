import {
  delivery,
  deliveryArea,
  deliveryRegions,
  states,
  supportedZip,
} from "../lib/commerce";
import { publicContact, storeSchema } from "../lib/business";
import assert from "node:assert/strict";
import test from "node:test";
import { initial } from "../lib/storage";
import { catalogPlan, type Table } from "../lib/ecom-catalog";
import { projectOffers, readCatalog } from "../lib/ecom-read";
import { identifiersFor, merchantOptions } from "../lib/merchant-options";
import { checkGTIN } from "../lib/channel";
import { apexStoreId } from "../lib/seller";
import verified from "../lib/verified-parts.json";

test("exact identifiers survive ECOM projection and variant options distinguish every configuration", async () => {
  const products = initial().products;
  const { rows } = catalogPlan(products, apexStoreId);
  for (const row of rows.products) {
    row.status = "active";
    row.stock_quantity = 1;
  }
  const snapshot = await readCatalog(apexStoreId, "test", async (url) =>
    Response.json(
      rows[new URL(String(url)).pathname.split("/").at(-1) as Table],
    ),
  );
  const items = projectOffers(products, [], snapshot);
  const variants = merchantOptions(items, apexStoreId, true);
  assert.equal(variants.length, 418);
  const parts = Object.values(verified).flatMap((m) =>
    Object.values(m.options),
  );
  const codes = variants.flatMap((v) => (v.gtin ? [v.gtin] : []));
  assert.equal(codes.length, parts.filter((p) => "gtin" in p).length);
  assert.ok(codes.length >= 31 && codes.every(checkGTIN));
  assert.equal(new Set(codes).size, codes.length);
  assert.equal(variants.filter((v) => v.mpn).length, parts.length);
  assert.equal(
    variants.find((v) => v.sku === "AR-051-01")?.gtin,
    "090127403839",
  );
  const special = variants.filter((v) => v.variantOption);
  assert.equal(special.length, 12);
  assert.equal(new Set(special.map((v) => v.groupTitle)).size, 5);
  assert.ok(special.every((v) => v.groupTitle && !v.size));
  assert.equal(
    new Set(special.map((v) => JSON.stringify([v.groupTitle, v.variantOption])))
      .size,
    12,
  );
  assert.deepEqual(special.find((v) => v.sku === "AR-073-01")?.variantOption, {
    name: "Expiry year",
    value: "2031",
  });
  assert.ok(
    merchantOptions(items, apexStoreId, false).every((v) => !v.available),
  );
});

test("an identifier cannot transfer to an unmatched option or override conflicting ECOM data", () => {
  const p = initial().products.find((p) => p.slug === "hans-iii-quick-click")!;
  const v = p.variants[0];
  assert.equal(identifiersFor(p, v, "Red", {}).gtin, undefined);
  for (const mpn of ["MPN-A13B", "HS-QUICK-AB12", "AR-019-01"]) {
    assert.equal(identifiersFor(p, v, "Red", { mpn }).mpn, undefined);
    assert.equal(identifiersFor(p, v, p.color, { mpn }).mpn, "DK14237411SFI");
  }
  assert.equal(
    identifiersFor(p, { ...v, size: "L" }, p.color, {}).mpn,
    undefined,
  );
  assert.deepEqual(identifiersFor(p, v, p.color, { mpn: "NEW-PART" }), {
    mpn: "NEW-PART",
    gtin: undefined,
  });
  assert.deepEqual(identifiersFor(p, v, p.color, { gtin: "12345678" }), {
    mpn: undefined,
    gtin: undefined,
  });
  assert.equal(
    identifiersFor(p, v, p.color, { mpn: v.id }).mpn,
    "DK14237411SFI",
  );
});

test("a live purchase offers only configured destinations with matching public rates", () => {
  const regions = deliveryRegions(
    { bank: "invoice", card: "offline", crypto: "offline" },
    { OR: 0, CA: -1, HI: 0 },
  );
  assert.deepEqual(regions, ["OR"]);
  assert.equal(deliveryArea(regions), "Oregon");
  assert.ok(supportedZip("97501-1111", regions));
  assert.ok(!supportedZip("10001", regions));
  assert.equal(
    deliveryRegions(
      { bank: "offline", card: "offline", crypto: "offline" },
      {},
    ),
    states,
  );
  assert.equal(delivery(29999, false, false), 1295);
  assert.equal(delivery(30000, false, false), 0);
  assert.equal(delivery(30000, false, true), 2995);
  assert.equal(delivery(30000, true, false), 14900);
});
test("store markup follows public seller details and defers to a staff-edited returns page", () => {
  const base = "https://www.apexrelaysports.com";
  const details = {
    ...publicContact(),
    company: "Test retailer",
    phone: "+1 555 555 0100",
  };
  const schema = storeSchema(base, details);
  assert.equal(schema.legalName, details.company);
  assert.equal(schema.contactPoint.telephone, details.phone);
  assert.equal(schema.hasMerchantReturnPolicy.merchantReturnDays, 30);
  assert.equal(
    storeSchema(base, details, true).hasMerchantReturnPolicy.merchantReturnDays,
    undefined,
  );
  assert.equal(
    storeSchema(base, { ...details, address: "New office" }).address,
    "New office",
  );
});
