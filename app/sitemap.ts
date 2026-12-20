import { headers } from "next/headers";
import type { MetadataRoute } from "next";
import { origin } from "../lib/publication";
import { snapshot } from "../lib/storage";
import { pathFor } from "../lib/catalog";
import { productImages, sitemapPaths } from "../lib/seo";
import { requestCollections, requestGear } from "../lib/gear-data";
import { requestPath } from "../lib/sourcing";
import { withGallery } from "../lib/gallery";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, catalogSource } = await snapshot();
  // Let crawlers retry instead of advertising an incomplete catalog during an outage.
  if (catalogSource === "unavailable")
    throw new Error("Catalog temporarily unavailable.");
  const base = origin((await headers()).get("host"));
  return [
    ...sitemapPaths(products).map((k) => ({ url: base + "/" + k })),
    ...requestCollections.map((k) => ({ url: base + "/" + k })),
    ...requestGear.map((g) => ({
      url: base + requestPath(g),
      images: g.photos
        .filter((image) => image.url.startsWith("/gear/"))
        .map((image) => base + image.url),
    })),
    ...products.map((p) => ({
      url: base + pathFor(p),
      images: productImages(withGallery(p), products).map(
        (src) => new URL(src, base).href,
      ),
    })),
  ];
}
