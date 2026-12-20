import { publicStore } from "../../../../lib/publication";
import { snapshot } from "../../../../lib/storage";
import { feed } from "../../../../lib/merchant";
import { withGallery } from "../../../../lib/gallery";
import { paymentOptions } from "../../../../lib/payment-options";
export const dynamic = "force-dynamic";
export async function GET() {
  if (
    !publicStore() ||
    process.env.APEX_GOOGLE_FEED !== "true" ||
    !Object.values(paymentOptions()).includes("live")
  )
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  const { products, catalogSource } = await snapshot();
  if (catalogSource === "unavailable")
    return new Response(null, {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "60" },
    });
  const xml = feed(products.map((p) => withGallery(p)));
  if (!xml.includes("<item>"))
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
