import { createHash, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { audit, transact, type State } from "../../../../lib/storage";
import { storefrontBinding } from "../../../../lib/ecom-run";
import { moderateReview, type Review } from "../../../../lib/reviews";

export const dynamic = "force-dynamic";
const apexStore = "1359cfac-a36c-4e62-ba46-2aae88164181";
// Only the SHA-256 verifier of the scoped, high-entropy server credential.
// The dashboard's Supabase service key never leaves ECOM.
const verifier =
  process.env.APEX_REVIEW_TOKEN_SHA256 ??
  "047fb69dfdf0a80124dc7c0a4f942338248fcb815e3ed7d79cd4fcd2bfdc4217";

function authenticated(request: Request) {
  const token = request.headers
    .get("authorization")
    ?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
  return (
    !!token &&
    /^[a-f0-9]{64}$/.test(verifier) &&
    timingSafeEqual(
      createHash("sha256").update(token).digest(),
      Buffer.from(verifier, "hex"),
    )
  );
}

const command = z.discriminatedUnion("op", [
  z.object({ storeId: z.literal(apexStore), op: z.literal("health") }).strict(),
  z
    .object({
      storeId: z.literal(apexStore),
      op: z.literal("list"),
      after: z.uuid().optional(),
    })
    .strict(),
  z
    .object({
      storeId: z.literal(apexStore),
      op: z.literal("moderate"),
      id: z.uuid(),
      expected: z.enum(["pending", "approved", "rejected"]),
      status: z.enum(["approved", "rejected", "deleted"]),
    })
    .strict(),
]);
const statusOf = (review: Review) =>
  review.status === "published" ? "approved" : review.status;
function scoped(s: State) {
  const orders = new Map(
    s.orders
      .filter((order) => order.ecomStoreId === apexStore)
      .map((order) => [order.id, order]),
  );
  const reviews = (s.reviews ?? []).filter((r) =>
    r.verified === false ? r.storeId === apexStore : orders.has(r.orderId),
  );
  return { orders, reviews };
}
function respond(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow",
      Vary: "Authorization",
    },
  });
}

export async function POST(request: Request) {
  if (!authenticated(request)) return respond({ error: "Unauthorized." }, 401);
  if (
    !request.headers.get("content-type")?.startsWith("application/json") ||
    Number(request.headers.get("content-length")) > 4096
  )
    return respond({ error: "Invalid request." }, 400);
  const parsed = command.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return respond({ error: "Invalid request." }, 400);
  const input = parsed.data;
  try {
    if (storefrontBinding()?.storeId !== apexStore)
      return respond({ error: "Wrong store." }, 403);
    if (input.op === "health") return respond({ ready: true });
    if (input.op === "list") {
      const page = await transact((s) => {
        const { reviews, orders } = scoped(s);
        const offset = input.after
          ? reviews.findIndex((r) => r.id === input.after) + 1
          : 0;
        if (input.after && !offset) return null;
        const batch = reviews.slice(offset, offset + 200);
        return {
          reviews: batch.map((r) => ({
            id: r.id,
            slug: r.slug,
            sku: r.sku,
            status: statusOf(r),
            rating: r.rating,
            created: r.created,
            name: r.nickname,
            email: r.email ?? orders.get(r.orderId)?.address.email ?? "",
            comment: [r.title, r.body].filter(Boolean).join("\n"),
            verified: r.verified !== false,
            productName:
              r.productName ??
              s.products.find((p) => p.slug === r.slug)?.name ??
              r.slug,
            productPath:
              r.productPath ??
              "/products/" + r.slug + "?variant=" + encodeURIComponent(r.sku),
          })),
          after:
            offset + batch.length < reviews.length ? batch.at(-1)?.id : null,
        };
      }, false);
      return page
        ? respond(page)
        : respond({ error: "Refresh the review list." }, 409);
    }
    const result = await transact((s) => {
      const review = scoped(s).reviews.find((r) => r.id === input.id);
      if (!review || statusOf(review) !== input.expected) return "stale";
      if (input.status === "deleted") {
        s.reviews = s.reviews!.filter((r) => r !== review);
      } else {
        try {
          moderateReview(
            s,
            "admin",
            review.id,
            input.status === "approved" ? "published" : "rejected",
          );
        } catch {
          return "ineligible";
        }
      }
      audit(s, "ECOM review " + input.status + " / " + review.id);
      return "ok";
    });
    if (result === "stale")
      return respond(
        { error: "Review changed. Refresh before trying again." },
        409,
      );
    if (result === "ineligible")
      return respond({ error: "Review is no longer eligible." }, 422);
    return respond({ ok: true });
  } catch {
    return respond({ error: "Review service temporarily unavailable." }, 503);
  }
}
