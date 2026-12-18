import type { MetadataRoute } from "next";
import { origin, publicStore } from "../lib/publication";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return publicStore()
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
