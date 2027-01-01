import { catalogSource } from "../../../../lib/ecom-read";
import { storefrontProducts, transact } from "../../../../lib/storage";
import { merchantOptions } from "../../../../lib/merchant-options";
import { acceptsOrders } from "../../../../lib/payment-options";
import { apexStoreId, linkedSeller } from "../../../../lib/seller";
export const dynamic = "force-dynamic";
export async function GET() {
  const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  if (!linkedSeller()) return new Response(null, { status: 404, headers });
  const source = await catalogSource();
  if (source.mode !== "ecom" || source.data.storeId !== apexStoreId)
    return new Response(null, { status: 503, headers });
  const checkout = acceptsOrders();
  const variants = await transact(
    (s) =>
      merchantOptions(storefrontProducts(s, source), apexStoreId, checkout),
    false,
  );
  if (!variants.length) return new Response(null, { status: 503, headers });
  return Response.json(
    { storeId: apexStoreId, checkout, variants },
    { headers },
  );
}
