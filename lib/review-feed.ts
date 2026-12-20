import { hash, timingSafeEqual } from "node:crypto";
import { pathFor, selectOffer, type Product } from "./catalog";
import { checkGTIN } from "./channel";
import type { CatalogSource } from "./ecom-read";
import { xml } from "./merchant";
import {
  configuredOrigin,
  isVerified,
  merchantIssues,
  publicStore,
} from "./publication";
import { safeReviewText, type PublicReview } from "./reviews";

type ReviewSnapshot = {
  products: Product[];
  reviews: Record<string, PublicReview[]>;
  catalogSource: CatalogSource["mode"];
};

export function reviewFeedEnabled() {
  return (
    publicStore() &&
    process.env.APEX_REVIEW_FEED_ENABLED === "true" &&
    (process.env.APEX_REVIEW_FEED_PASSWORD?.trim().length ?? 0) >= 32
  );
}

// Merchant Center's scheduled HTTPS fetch supports a dedicated login.
// Keep credentials out of URLs, request logs and public storefront settings.
function authorized(request: Request) {
  const expected = Buffer.from(
    "apex-relay:" + process.env.APEX_REVIEW_FEED_PASSWORD,
  ).toString("base64");
  const actual =
    request.headers.get("authorization")?.replace(/^basic +/i, "Basic ") ?? "";
  return timingSafeEqual(
    hash("sha256", actual, "buffer"),
    hash("sha256", "Basic " + expected, "buffer"),
  );
}

// Drop lone surrogates and XML noncharacters while preserving valid pairs.
const escapeXml = (s: string) =>
  xml(s.replace(/[\uD800-\uDFFF\uFFFE\uFFFF]/gu, ""));

function identifier(
  key: "gtin" | "mpn" | "sku" | "brand" | "offer_id",
  value?: string,
) {
  const text = escapeXml(value ?? "");
  return text.trim() ? `<${key}s><${key}>${text}</${key}></${key}s>` : "";
}

function validReview(r: PublicReview) {
  // Reject raw moderation records even if passed here via structural typing.
  return (
    !("orderId" in r || "status" in r || "email" in r) &&
    /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(
      r.id,
    ) &&
    Number.isInteger(r.rating) &&
    r.rating >= 1 &&
    r.rating <= 5 &&
    Number.isSafeInteger(r.created) &&
    r.created > 0 &&
    r.created <= Date.now() &&
    !!r.nickname?.trim() &&
    !!r.body?.trim() &&
    [r.nickname, r.title ?? "", r.body].every(safeReviewText)
  );
}

// Full, unbiased snapshot of the same approved reviews as the
// product pages. A sold-out offer can still have legitimate historical reviews.
function reviewXml({ products, reviews }: ReviewSnapshot) {
  const origin = configuredOrigin();
  const seen = new Set<string>();
  const rows: string[] = [];
  for (const model of products) {
    const group = reviews[model.slug];
    if (
      !Array.isArray(group) ||
      !group.length ||
      !isVerified(model) ||
      merchantIssues(model).length
    )
      continue;
    for (const r of group) {
      if (r.slug !== model.slug || seen.has(r.id) || !validReview(r)) continue;
      const v = model.variants.find((variant) => variant.id === r.sku);
      if (!v?.id.trim() || /\p{Cc}|\p{Cs}|\uFFFE|\uFFFF/u.test(v.id)) continue;
      const p = selectOffer(model, v);
      const name = escapeXml(p.name);
      const brand = identifier("brand", p.brand);
      const gtin =
        p.evidence?.assigned && v.gtin && checkGTIN(v.gtin) ? v.gtin : "";
      const mpn = !brand || p.evidence?.noIdentifiers ? "" : v.mpn;
      seen.add(r.id);
      rows.push(
        `<review><review_id>${r.id}</review_id>` +
          `<reviewer><name>${escapeXml(r.nickname)}</name></reviewer>` +
          `<review_timestamp>${new Date(r.created).toISOString()}</review_timestamp>` +
          (r.title?.trim() ? `<title>${escapeXml(r.title)}</title>` : "") +
          `<content>${escapeXml(r.body)}</content>` +
          `<review_url type="group">${escapeXml(origin + pathFor(p) + "#reviews")}</review_url>` +
          `<ratings><overall min="1" max="5">${r.rating}</overall></ratings>` +
          "<products><product><product_ids>" +
          identifier("gtin", gtin) +
          identifier("mpn", mpn) +
          identifier("sku", v.id) +
          brand +
          identifier("offer_id", v.id) +
          "</product_ids>" +
          (name.trim() ? `<product_name>${name}</product_name>` : "") +
          `<product_url>${escapeXml(origin + pathFor(p, v.id))}</product_url>` +
          `</product></products><is_verified_purchase>${r.verified !== false}</is_verified_purchase></review>`,
      );
    }
  }
  if (!rows.length) return "";
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n' +
    '<feed xmlns:vc="http://www.w3.org/2007/XMLSchema-versioning" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xsi:noNamespaceSchemaLocation="http://www.google.com/shopping/reviews/schema/product/2.5/product_reviews.xsd">' +
    "<version>2.5</version><publisher><name>Apex Relay</name></publisher><reviews>" +
    rows.join("\n") +
    "</reviews></feed>"
  );
}

export async function reviewFeedResponse(
  request: Request,
  load: () => Promise<ReviewSnapshot>,
) {
  const headers = {
    "Cache-Control": "private, no-store",
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    Vary: "Authorization",
  };
  const missing = () => new Response(null, { status: 404, headers });
  if (!reviewFeedEnabled()) return missing();
  if (!authorized(request)) {
    return new Response(null, {
      status: 401,
      headers: {
        ...headers,
        "WWW-Authenticate": 'Basic realm="Apex Relay reviews", charset="UTF-8"',
      },
    });
  }
  const data = await load().catch(() => null);
  if (!data || data.catalogSource === "unavailable") {
    return new Response(null, {
      status: 503,
      headers: { ...headers, "Retry-After": "60" },
    });
  }
  const body = reviewXml(data);
  if (!body) return missing();
  return new Response(body, {
    headers: { ...headers, "Content-Type": "application/xml; charset=utf-8" },
  });
}
