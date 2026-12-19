import { skuPrice } from "./catalog";
import { activePrice, Product, pathFor, picture, leaves } from "./catalog";
export type Evidence = {
  bundleVerified?: boolean;
  sellerVerified: boolean;
  checkoutVerified: boolean;
  returnTerms: boolean;
  shippingVerified: boolean;
  domain: string;
  reviewedUntil: string;
  model: string;
  document: string;
  gtin?: string;
  mpn?: string;
  brand?: string;
  noIdentifiers?: boolean;
  assigned: boolean;
  rightsEnd: string;
  width: number;
  height: number;
  bytes: number;
  eligiblePhoto: boolean;
  verifiedPhotoUrl: string;
};
export function checkGTIN(s: string) {
  if (!/^(\d{8}|\d{12,14})$/.test(s) || /^0+$/.test(s)) return false;
  return (
    [...s].reverse().reduce((n, c, i) => n + Number(c) * (i % 2 ? 3 : 1), 0) %
      10 ===
    0
  );
}
export function validateEvidence(p: Product, d?: Evidence) {
  const reasons: string[] = [];
  if (p.demo) reasons.push("Supplier inventory unverified");
  if (p.status !== "Published") reasons.push("Not published");
  if (
    !d?.sellerVerified ||
    !d.checkoutVerified ||
    !d.returnTerms ||
    !d.shippingVerified ||
    !/^https:\/\//.test(d.domain)
  )
    reasons.push("Verify domain, business, payment, delivery and returns");
  if (
    !d?.model ||
    !d.document?.startsWith("https://") ||
    !(Date.parse(d.reviewedUntil) > Date.now())
  )
    reasons.push("Review manufacturer and safety evidence");
  if (
    !d?.eligiblePhoto ||
    !d.verifiedPhotoUrl?.startsWith("https://") ||
    !(Date.parse(d.rightsEnd) > Date.now()) ||
    Math.min(d.width, d.height) < 500 ||
    d.width * d.height > 64000000 ||
    d.bytes > 16000000
  )
    reasons.push("Verify the exact photo and commercial rights");
  if (
    !d ||
    (d.assigned && !checkGTIN(d.gtin || "")) ||
    (!d.assigned && !d.noIdentifiers && (!d.brand || !d.mpn)) ||
    (d.assigned && d.noIdentifiers)
  )
    reasons.push("Confirm manufacturer identifiers");
  if (p.components && !d?.bundleVerified)
    reasons.push("Review bundle contents and image");
  return reasons;
}
// For offline validation only. Never add preview markup to a live document.
export function exampleSchema(p: Product, base = "https://preview.invalid") {
  const offers = p.variants.map((v) => ({
    "@type": "Product",
    name: p.name + " " + v.size,
    sku: v.id,
    color: p.color,
    size: v.size,
    description: p.desc,
    category: leaves[p.cat],
    brand: { "@type": "Brand", name: p.brand },
    image: base + picture(p.photo),
    url: base + pathFor(p, v.id),
    offers: {
      "@type": "Offer",
      url: base + pathFor(p, v.id),
      price: (skuPrice(p, v.id) / 100).toFixed(2),
      priceCurrency: "USD",
      itemCondition: "https://schema.org/NewCondition",
      availability:
        "https://schema.org/" +
        (v.stock
          ? "InStock"
          : p.availability === "preorder"
            ? "PreOrder"
            : "OutOfStock"),
    },
  }));
  return {
    "@context": "https://schema.org",
    ...(offers.length > 1
      ? {
          "@type": "ProductGroup",
          productGroupID: p.slug,
          url: base + pathFor(p),
          name: p.name,
          variesBy: ["https://schema.org/size"],
          hasVariant: offers,
        }
      : offers[0]),
  };
}
