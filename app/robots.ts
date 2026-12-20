import type { MetadataRoute } from "next";
import { origin, searchEnabled } from "../lib/publication";
import { reviewFeedEnabled } from "../lib/review-feed";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return searchEnabled()
    ? {
        rules: {
          userAgent: "*",
          allow: reviewFeedEnabled()
            ? ["/", "/feeds/google/product-reviews.xml"]
            : "/",
          disallow: ["/api/", "/admin", "/feeds/"],
        },
        sitemap: origin() + "/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
