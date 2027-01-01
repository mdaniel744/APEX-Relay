import type { Product } from "./catalog";
import type { Order } from "./commerce";

export type PublicReview = {
  id: string;
  sku: string;
  slug: string;
  nickname: string;
  rating: number;
  title: string;
  body: string;
  created: number;
  // Older reviews were all verified against an order. Guest entries opt out.
  verified?: boolean;
};
export type Review = PublicReview & {
  orderId: string;
  email?: string;
  storeId?: string;
  productPath?: string;
  productName?: string;
  status: "pending" | "published" | "rejected";
};
export type ReviewOption = {
  sku: string;
  slug: string;
  name: string;
  status: Review["status"] | "available";
};
type ReviewState = {
  products: Product[];
  orders: Order[];
  reviews?: Review[];
};

// A shipment or pending wallet authorization is not proof of delivery.
function delivered(order: Order) {
  return (
    order.state === "Delivered" &&
    (order.payment === "live" ||
      (order.payment === "invoice" &&
        order.method === "bank" &&
        !!order.invoiceSeller &&
        !!order.ecomStoreId &&
        !order.totals.taxPending)) &&
    order.refund === 0 &&
    !order.pendingIntent &&
    order.totals.total > 0 &&
    (order.method === "bank"
      ? order.bankReceipt?.amount === order.totals.total
      : !!order.intent)
  );
}

function purchased(order: Order, sku: string) {
  return (
    !order.returned?.includes(sku) &&
    order.totals.lines.some((line) => line.id === sku && line.qty > 0)
  );
}

function model(s: ReviewState, sku: string) {
  return s.products.find((p) => p.variants.some((v) => v.id === sku));
}

// Call only after checking the order owner or signed receipt in this transaction.
export function reviewOptions(s: ReviewState, order: Order): ReviewOption[] {
  if (!s.orders.includes(order) || !delivered(order)) return [];
  const options = new Map<string, ReviewOption>();
  for (const { id: sku, name } of order.totals.lines) {
    const p = model(s, sku);
    if (!p || options.has(p.slug) || !purchased(order, sku)) continue;
    const prior = s.reviews?.find(
      (r) => r.orderId === order.id && r.slug === p.slug,
    );
    options.set(p.slug, {
      sku: prior?.sku ?? sku,
      slug: p.slug,
      name,
      status: prior?.status ?? "available",
    });
  }
  return Array.from(options.values());
}

// The feed and storefront share the same privacy checks. A moderator still
// needs to screen free text for personal details such as street addresses.
export function safeReviewText(text: string): boolean {
  return (
    typeof text === "string" &&
    !/[<>\uFFFE\uFFFF]|\p{Cc}|\p{Cs}/u.test(text.replace(/[\r\n\t]/g, "")) &&
    !/\S@\S|https?:\/\/|www\.|\bAR-[A-F0-9]{8,}\b|(?:\d[ .()+-]*){10}/i.test(
      text,
    )
  );
}

function plainText(value: unknown, label: string, min: number, max: number) {
  const text = typeof value === "string" ? value.trim().normalize("NFC") : "";
  if (typeof value !== "string" || text.length < min || text.length > max)
    throw Error(label + " must be " + min + " to " + max + " characters.");
  if (!safeReviewText(text))
    throw Error(
      "Use plain text without links, contact details or order numbers.",
    );
  return text;
}

// Never trust client-provided order, moderation, model or timestamp fields.
export function submitReview(
  s: ReviewState,
  order: Order,
  input: unknown,
): Review {
  if (!s.orders.includes(order) || !delivered(order))
    throw Error("Only delivered, paid orders are eligible for reviews.");
  if (!input || typeof input !== "object") throw Error("Enter a review.");
  const fields = input as Record<string, unknown>;
  const { sku, rating } = fields;
  if (typeof sku !== "string" || !purchased(order, sku))
    throw Error("Select an item from this order.");
  const product = model(s, sku);
  if (!product) throw Error("This product is no longer available for review.");
  if (s.reviews?.some((r) => r.orderId === order.id && r.slug === product.slug))
    throw Error("You already reviewed this product for this order.");
  if (
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  )
    throw Error("Choose a rating from 1 to 5 stars.");
  const nickname = plainText(fields.nickname, "Nickname", 2, 40);
  const title = plainText(fields.title ?? "", "Review title", 0, 100);
  if (/[\r\n\t]/.test(nickname + title))
    throw Error("Keep the nickname and title on one line.");
  const review: Review = {
    id: crypto.randomUUID(),
    orderId: order.id,
    sku,
    slug: product.slug,
    rating,
    nickname,
    title,
    body: plainText(fields.body, "Review", 10, 2000),
    created: Date.now(),
    status: "pending",
  };
  (s.reviews ??= []).unshift(review);
  return review;
}

export type ReviewTarget = {
  slug: string;
  sku: string;
  name: string;
  path: string;
};
export function submitProductReview(
  s: ReviewState,
  target: ReviewTarget,
  storeId: string | undefined,
  fields: Record<string, unknown>,
): Review {
  const rating = fields.rating;
  if (
    typeof rating !== "number" ||
    !Number.isInteger(rating) ||
    rating < 1 ||
    rating > 5
  )
    throw Error("Choose a rating from 1 to 5 stars.");
  const nickname = plainText(fields.name, "Name", 1, 80);
  if (/[\r\n\t]/.test(nickname)) throw Error("Keep your name on one line.");
  const body = plainText(fields.comment, "Comment", 1, 2000);
  const email =
    typeof fields.email === "string" ? fields.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+$/.test(email))
    throw Error("Enter a valid email address.");
  const now = Date.now();
  // Make network retries idempotent without revealing the previous review's status.
  const prior = s.reviews?.find(
    (r) =>
      r.verified === false &&
      r.storeId === storeId &&
      r.slug === target.slug &&
      r.email === email &&
      r.body === body &&
      r.rating === rating &&
      now - r.created < 86400000,
  );
  if (prior) return prior;
  const review: Review = {
    id: crypto.randomUUID(),
    orderId: "",
    verified: false,
    storeId,
    slug: target.slug,
    sku: target.sku,
    productName: target.name,
    productPath: target.path,
    created: now,
    email,
    nickname,
    body,
    rating,
    title: "",
    status: "pending",
  };
  (s.reviews ??= []).unshift(review);
  return review;
}

function guestEligible(review: Review) {
  return (
    review.verified === false &&
    !review.orderId &&
    !!review.email &&
    !!review.nickname.trim() &&
    !!review.body.trim() &&
    [review.nickname, review.body, review.title].every(safeReviewText) &&
    Number.isInteger(review.rating) &&
    review.rating >= 1 &&
    review.rating <= 5
  );
}

function eligible(order: Order | undefined, review: Review, product?: Product) {
  return (
    !!order &&
    delivered(order) &&
    purchased(order, review.sku) &&
    product?.slug === review.slug &&
    Number.isInteger(review.rating) &&
    review.rating >= 1 &&
    review.rating <= 5 &&
    [review.nickname, review.title, review.body].every(safeReviewText)
  );
}

export function moderateReview(
  s: ReviewState,
  role: string,
  id: unknown,
  status: unknown,
): Review {
  if (role !== "admin") throw Error("Administrator access required.");
  if (status !== "published" && status !== "rejected")
    throw Error("Choose publish or reject.");
  const review = s.reviews?.find((r) => r.id === id);
  if (!review) throw Error("Review not found.");
  if (status === "published") {
    const order = s.orders.find((o) => o.id === review.orderId);
    if (
      review.verified === false
        ? !guestEligible(review)
        : !eligible(order, review, model(s, review.sku))
    )
      throw Error("This purchase is no longer eligible for a review.");
  }
  review.status = status;
  return review;
}

// Recheck the original purchase on every read. Later refunds must also
// disappear from aggregate scores and structured data.
export function publicReviews(
  s: ReviewState,
  storeId?: string,
): Record<string, PublicReview[]> {
  if (!s.reviews?.length) return {};
  const orders = new Map(
    s.orders.filter((o) => o.ecomStoreId === storeId).map((o) => [o.id, o]),
  );
  const models = new Map<string, Product>();
  for (const p of s.products) for (const v of p.variants) models.set(v.id, p);
  const groups = new Map<string, PublicReview[]>();
  for (const r of s.reviews) {
    if (
      r.status !== "published" ||
      (r.verified === false
        ? r.storeId !== storeId || !guestEligible(r)
        : !eligible(orders.get(r.orderId), r, models.get(r.sku)))
    )
      continue;
    const { id, sku, slug, rating, nickname, title, body, created } = r;
    const list = groups.get(slug) ?? [];
    list.push({
      id,
      sku,
      slug,
      rating,
      nickname,
      title,
      body,
      created,
      ...(r.verified === false ? { verified: false } : {}),
    });
    groups.set(slug, list);
  }
  for (const list of groups.values())
    list.sort((a, b) => b.created - a.created);
  return Object.fromEntries(groups);
}

export function reviewSummary(
  list: readonly Pick<PublicReview, "rating">[] = [],
) {
  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  for (const { rating } of list) {
    distribution[rating]++;
    sum += rating;
  }
  const count = list.length;
  return {
    count,
    average: count ? Math.round((sum * 10) / count) / 10 : 0,
    distribution,
  };
}
