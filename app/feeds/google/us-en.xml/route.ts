import { publicStore } from "../../../../lib/publication";
import { snapshot } from "../../../../lib/storage";
import { feed } from "../../../../lib/merchant";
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
  const { products } = await snapshot();
  const xml = feed(products);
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
