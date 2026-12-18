import { headers } from "next/headers";
import type { MetadataRoute } from "next";
import { origin } from "../lib/publication";
import { snapshot } from "../lib/storage";
import { pathFor } from "../lib/catalog";
import { productImages, sitemapPaths } from "../lib/seo";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products } = await snapshot();
  const base = origin((await headers()).get("host"));
  return [
    ...sitemapPaths(products).map((k) => ({ url: base + "/" + k })),
    ...products.map((p) => ({
      url: base + pathFor(p),
      images: productImages(p, products).map((src) => base + src),
    })),
  ];
}
