import { snapshot } from "../../../lib/storage";
import { existingGalleries, preparedPhotos } from "../../../lib/gallery";
import { requestGear } from "../../../lib/gear-data";
export const dynamic = "force-dynamic";
export async function GET() {
  const { catalogSource, revision, products } = await snapshot();
  return Response.json(
    {
      ready: true,
      service: "apex-relay",
      version: 3,
      catalogSource,
      revision,
      visibleProducts: products.length,
      visibleVariants: products.reduce((n, p) => n + p.variants.length, 0),
      galleryImages: preparedPhotos,
      existingGalleries,
      inquiryColorsWithLocalPhotos: requestGear.reduce(
        (n, g) =>
          n +
          new Set(
            g.photos
              .filter((p) => p.url.startsWith("/gear/"))
              .map((p) => p.color),
          ).size,
        0,
      ),
      pricedVariants: products.reduce(
        (total, p) =>
          total + p.variants.filter((v) => (v.price ?? p.price) > 0).length,
        0,
      ),
      pricedInquiryModels: requestGear.filter((g) => g.priceCents > 0).length,
      inquiryModels: requestGear.length,
      inquiryVariants: requestGear.reduce((n, g) => n + g.variants.length, 0),
      inquiryModelsWithLocalGalleries: requestGear.filter(
        (g) => g.photos.filter((p) => p.url.startsWith("/gear/")).length > 1,
      ).length,
    },
    { headers: { "cache-control": "no-store" } },
  );
}
