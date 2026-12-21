import type { MetadataRoute } from "next";
import { origin, searchEnabled } from "../lib/publication";
import { reviewFeedEnabled } from "../lib/review-feed";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return searchEnabled()
    ? {
        rules: [
          // Merchant Center checks both landing pages and their image URLs.
          { userAgent: "Googlebot", allow: "/" },
          { userAgent: "Googlebot-Image", allow: "/" },
          {
            userAgent: "*",
            allow: reviewFeedEnabled()
              ? ["/", "/feeds/google/product-reviews.xml"]
              : "/",
            disallow: ["/api/", "/admin", "/feeds/"],
          },
        ],
        sitemap: origin() + "/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
