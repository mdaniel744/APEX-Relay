import { snapshot } from "../../../lib/storage";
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
    },
    { headers: { "cache-control": "no-store" } },
  );
}
