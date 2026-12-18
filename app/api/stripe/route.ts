import {
  paymentMode,
  reconcileEvent,
  signedEvent,
} from "../../../lib/payments";
import { transact } from "../../../lib/storage";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  if (paymentMode() === "offline") return new Response(null, { status: 404 });
  const signature = req.headers.get("stripe-signature");
  if (!signature || Number(req.headers.get("content-length")) > 1000000)
    return new Response(null, { status: 400 });
  let event;
  try {
    event = signedEvent(await req.text(), signature);
  } catch {
    return new Response(null, { status: 400 });
  }
  try {
    await transact((s) => reconcileEvent(s, event));
    return Response.json({ ok: true });
  } catch {
    // Provider retries also cover delayed settlement and database failures.
    return new Response(null, { status: 503 });
  }
}
