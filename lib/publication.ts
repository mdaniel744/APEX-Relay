import { picture, type Product } from "./catalog";
import { validateEvidence } from "./channel";

export function configuredOrigin() {
  try {
    const url = new URL(process.env.APEX_ORIGIN || "");
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.pathname === "/" &&
      !url.search &&
      !url.hash &&
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    )
      return url.origin;
  } catch {}
  return "";
}
const storefrontUrl = "https://www.apexrelaysports.com";

// Search visibility is independent of accepting live payments or exporting a merchant feed.
// Only the linked loopback preview mirrors the production URLs for SEO checks.
function searchPreview() {
  return (
    process.env.APEX_LOCAL_PREVIEW === "1" &&
    process.env.APEX_SEARCH_PREVIEW === "1"
  );
}
export function searchEnabled() {
  return (
    publicStore() ||
    searchPreview() ||
    (configuredOrigin() === storefrontUrl &&
      !!process.env.APEX_ECOM_STORE_ID?.trim())
  );
}
export function origin(host?: string | null) {
  if (searchPreview()) return storefrontUrl;
  const local =
    host && /^(?:127\.0\.0\.1|localhost|\[::1\])(?::\d{1,5})?$/.test(host)
      ? host
      : "";
  return configuredOrigin() || "http://" + (local || "127.0.0.1:4547");
}
export function catalogVerified() {
  return process.env.APEX_CATALOG_VERIFIED === "true";
}
export function publicStore() {
  return (
    !!configuredOrigin() &&
    catalogVerified() &&
    process.env.APEX_PUBLIC_STORE === "true"
  );
}
export function requiresVerifiedCatalog() {
  return publicStore() || process.env.APEX_LIVE_PAYMENTS === "true";
}

export function publicationIssues(p: Product) {
  const d = p.evidence;
  const issues = new Set<string>();
  for (const v of p.variants) {
    const evidence = d && { ...d, brand: p.brand, gtin: v.gtin, mpn: v.mpn };
    for (const issue of validateEvidence(p, evidence)) issues.add(issue);
  }
  if (d) {
    if (
      !configuredOrigin() ||
      d.domain !== configuredOrigin() ||
      d.verifiedPhotoUrl !== configuredOrigin() + picture(p.photo)
    )
      issues.add("Confirm seller domain and matching product image URL");
    if (
      d.assigned &&
      new Set(p.variants.map((v) => v.gtin)).size !== p.variants.length
    )
      issues.add("Each size must have its own identifier");
  }
  if (!p.variants.length || p.price <= 0)
    issues.add("Check price and variants");
  return [...issues];
}
export function isVerified(p: Product) {
  return (
    catalogVerified() &&
    !p.demo &&
    !!p.evidence &&
    publicationIssues(p).length === 0
  );
}
export function merchantIssues(p: Product) {
  const reasons = publicationIssues(p);
  if (
    /^(driver-gear|karting|motorcycle)\//.test(p.cat) &&
    (!p.ageGroup || !p.gender)
  )
    reasons.push("Review age group and gender for apparel");
  return reasons;
}
