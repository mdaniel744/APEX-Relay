import type { MetadataRoute } from "next";
import { origin, searchEnabled } from "../lib/publication";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return searchEnabled()
    ? {
        rules: {
          userAgent: "*",
          allow: "/",
          disallow: ["/api/", "/admin", "/feeds/"],
        },
        sitemap: origin() + "/sitemap.xml",
      }
    : { rules: { userAgent: "*", disallow: "/" } };
}
