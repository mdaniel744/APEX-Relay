import { headers } from "next/headers";
import type { MetadataRoute } from "next";
import { origin } from "../lib/publication";
import { snapshot } from "../lib/storage";
import { pathFor } from "../lib/catalog";
import { productImages, sitemapPaths } from "../lib/seo";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, catalogSource } = await snapshot();
  // Let crawlers retry instead of advertising an incomplete catalog during an outage.
  if (catalogSource === "unavailable")
    throw new Error("Catalog temporarily unavailable.");
  const base = origin((await headers()).get("host"));
  return [
    ...sitemapPaths(products).map((k) => ({ url: base + "/" + k })),
    ...products.map((p) => ({
      url: base + pathFor(p),
      images: productImages(p, products).map((src) => new URL(src, base).href),
    })),
  ];
}
