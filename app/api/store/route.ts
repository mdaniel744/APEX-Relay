import { catalogSource } from "../../../lib/ecom-read";
import { publicContact, businessFields } from "../../../lib/business";
import { ecomStatus, workstationSync } from "../../../lib/ecom-run";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import {
  checkoutOrigin,
  openCheckout,
  salesTaxRates,
} from "../../../lib/payments";
import {
  paymentOptions,
  bankInstructions,
  bankFingerprint,
  confirmBankReceipt,
  settledForShipping,
  canOffer,
  holdsOnly,
} from "../../../lib/payment-options";
import { CRYPTO_LIMIT_CENTS } from "../../../lib/commerce";
import { isVerified } from "../../../lib/publication";
import { applyEditorial } from "../../../lib/editorial";
import {
  audit,
  adminKey,
  notice,
  storefrontProducts,
  same,
  sign,
  staffRole,
  transact,
} from "../../../lib/storage";
import {
  cancel,
  move,
  quote,
  states,
  supportedZip,
  type Order,
} from "../../../lib/commerce";
import { feed, problems } from "../../../lib/merchant";
import { Product, byId } from "../../../lib/catalog";
import {
  moderateReview,
  reviewOptions,
  submitReview,
  submitProductReview,
} from "../../../lib/reviews";
import { candidates, requestGear } from "../../../lib/gear-data";
import { requestPath } from "../../../lib/sourcing";
const address = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.email().max(180),
  address: z.string().trim().min(3).max(180),
  extra: z.string().max(120),
  city: z.string().trim().min(2).max(90),
  zip: z.string().regex(/^\d{5}(-\d{4})?$/),
  state: z.string().refine((x) => states.includes(x)),
  country: z.literal("United States").optional(),
  company: z.string().max(100).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+() .-]{7,30}$/)
    .or(z.literal(""))
    .optional(),
});
const line = z.object({
  id: z.string().max(55),
  qty: z.number().int().min(1).max(20),
  parts: z.array(z.string().max(55)).max(3).optional(),
});
const check = z.object({
  lines: z.array(line).min(1).max(80),
  address,
  billing: address
    .extend({
      country: z.string().trim().min(2).max(90).default("United States"),
      state: z.string().trim().max(90).default(""),
      zip: z.string().trim().max(24).default(""),
    })
    .optional(),
  express: z.boolean(),
  total: z.number().int().positive(),
  key: z.uuid(),
  method: z.enum(["card", "bank", "crypto"]),
  mode: z.enum(["offline", "test", "live", "invoice"]),
  agree: z.literal(true),
});
const ticket = z.object({
  kind: z.enum(["Support", "Return", "Custom"]),
  email: z.email(),
  topic: z.string().min(2).max(180),
  body: z.string().min(4).max(3000),
});
const rate = new Map<string, { start: number; n: number }>();
const safeName = (s: unknown) =>
  typeof s === "string" ? s.trim().slice(0, 140) : "";
const entry = z.object({
  sku: z.string(),
  stock: z.coerce.number().int().min(0).max(5000),
  price: z.coerce.number().min(1).max(50000),
  status: z.enum(["Published", "Draft", "Review", "Suspended"]),
});
function adjust(list: Product[], x: z.infer<typeof entry>) {
  const p = byId(list, x.sku);
  if (!p) throw Error("Unknown SKU " + x.sku);
  p.variants.find((v) => v.id === x.sku)!.stock = x.stock;
  if (Math.round(x.price * 100) !== p.price) {
    p.price = Math.round(x.price * 100);
    delete p.was;
    delete p.end;
  }
  p.status = x.status;
}
const access = (o: Order) => sign("order/" + o.id + "/" + o.created);
const view = (o: Order) => ({
  id: o.id,
  created: o.created,
  lines: o.totals.lines,
  total: o.totals.total,
  subtotal: o.totals.subtotal,
  shipping: o.totals.shipping,
  freight: o.totals.freight,
  express: o.totals.express,
  tax: o.totals.tax,
  taxPending: o.totals.taxPending,
  method: o.method,
  payment: o.payment,
  processing: !!o.pendingIntent,
  bank: bankInstructions(o),
  ...(o.payment === "invoice" && {
    invoiceSeller: o.invoiceSeller,
    billing: o.billing || o.address,
  }),
  expires: o.expires,
  state: o.state,
  tracking: o.tracking,
  refund: o.refund,
  token: access(o),
});
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const methods = paymentOptions();
  const hasLive =
    Object.values(methods).includes("live") || methods.bank === "invoice";
  if (
    (origin && URL.parse(origin)?.host !== req.headers.get("host")) ||
    (hasLive && origin !== checkoutOrigin())
  )
    return new Response(null, { status: 403 });
  if (
    !req.headers.get("content-type")?.startsWith("application/json") ||
    Number(req.headers.get("content-length")) > 150000
  )
    return new Response(null, { status: 400 });
  const who =
      z.uuid().safeParse(req.cookies.get("relay-session")?.value).data ??
      randomUUID(),
    owner = sign(who),
    role = staffRole(req.cookies.get("relay-staff")?.value);
  const send = (data: unknown, staff?: string) => {
    const out = NextResponse.json(data, {
        headers: { "Cache-Control": "private,no-store" },
      }),
      options = {
        httpOnly: true,
        sameSite: "lax" as const,
        secure: hasLive || req.nextUrl.protocol === "https:",
        path: "/",
      };
    out.cookies.set("relay-session", who, { ...options, maxAge: 2592000 });
    if (staff !== undefined)
      out.cookies.set("relay-staff", staff, {
        ...options,
        maxAge: staff ? 28800 : 0,
      });
    return out;
  };
  try {
    const body = await req.json(),
      a = String(body.action);
    const key =
      (req.headers.get("x-real-ip") || (a === "login" ? "local" : owner)) +
      (a === "login"
        ? "/login"
        : a === "checkout"
          ? "/checkout"
          : a === "product-review"
            ? "/reviews"
            : "/app");
    if (rate.size >= 10000) {
      for (const [id, stats] of rate)
        if (Date.now() - stats.start > 60000) rate.delete(id);
      if (rate.size >= 10000) throw Error("Please try again in a moment.");
    }
    const stat = rate.get(key) ?? { start: Date.now(), n: 0 };
    if (Date.now() - stat.start > 60000) {
      stat.n = 0;
      stat.start = Date.now();
    }
    rate.set(key, stat);
    if (a === "product-review" && stat.n >= 8)
      return NextResponse.json(
        { error: "Please wait a minute before submitting another review." },
        {
          status: 429,
          headers: { "Retry-After": "60", "Cache-Control": "no-store" },
        },
      );
    if (++stat.n > (a === "login" ? 12 : a === "checkout" ? 20 : 350))
      throw Error("Too many requests. Try again shortly.");
    if (a === "session") return send({ ok: true });
    if (a === "product-review") {
      if (typeof body.slug !== "string" || typeof body.sku !== "string")
        throw Error("Choose a valid product.");
      if (
        !z
          .email()
          .max(254)
          .safeParse(typeof body.email === "string" ? body.email.trim() : "")
          .success
      )
        throw Error("Enter a valid email address.");
      const source = await catalogSource(true);
      if (source.mode === "unavailable")
        return NextResponse.json(
          {
            error:
              "We couldn’t confirm this product. Please try again shortly.",
          },
          { status: 503 },
        );
      const storeId = source.mode === "ecom" ? source.data.storeId : undefined;
      const gear =
        body.sku === ""
          ? requestGear.find((item) => item.slug === body.slug)
          : undefined;
      await transact((s) => {
        const model = gear
          ? undefined
          : storefrontProducts(s, source).find(
              (p) =>
                p.slug === body.slug &&
                p.variants.some((v) => v.id === body.sku),
            );
        if (!gear && !model)
          throw Error("This product is no longer available for review.");
        const target = gear
          ? {
              slug: gear.slug,
              sku: "",
              name: gear.brand + " " + gear.model,
              path: requestPath(gear),
            }
          : {
              slug: model!.slug,
              sku: body.sku,
              name: model!.name,
              path:
                "/products/" +
                model!.slug +
                "?variant=" +
                encodeURIComponent(body.sku),
            };
        const prior = s.reviews?.length ?? 0;
        const review = submitProductReview(s, target, storeId, body);
        if (s.reviews!.length > prior)
          audit(s, "Review received / " + review.id);
      });
      return send({ ok: true, status: "pending" });
    }
    if (a === "login") {
      const code = safeName(body.code),
        level = same(code, adminKey())
          ? "admin"
          : same(code, process.env.APEX_CATALOG_KEY || "")
            ? "catalog"
            : same(code, process.env.APEX_SUPPORT_KEY || "")
              ? "support"
              : "";
      if (!level) throw Error("Check your staff code.");
      const token = level + "." + (Date.now() + 28800000);
      return send({ ok: true }, token + "." + sign(token));
    }
    if (a === "logout") return send({ ok: true }, "");
    if (a === "history")
      return send(
        await transact(
          (s) => ({
            orders: s.orders
              .filter((o) => o.owner === owner)
              .map((o) => ({
                ...view(o),
                reviewOptions: reviewOptions(s, o),
              })),
            tickets: s.tickets
              .filter((t) => t.owner === owner)
              .map((t) => ({ id: t.id, topic: t.topic, state: t.state })),
          }),
          false,
        ),
      );
    if (a === "lookup" || a === "cancel" || a === "resume" || a === "review") {
      const { order: found, options } = await transact(
        (s) => {
          const o = s.orders.find((o) => o.id === body.id);
          if (
            !o ||
            (o.owner !== owner &&
              !(
                Date.now() - o.created < 2592000000 &&
                same(safeName(body.token), access(o))
              ))
          )
            throw Error(
              "Order unavailable. Open the private order link from your receipt.",
            );
          if (a === "cancel") {
            delete s.backup;
            cancel(s.products, o);
            audit(s, "Canceled " + o.id);
            notice(s, o.address.email, "Cancellation " + o.id);
          }
          if (a === "review") {
            const review = submitReview(s, o, body.review);
            audit(s, "Review received / " + review.id);
          }
          return { order: o, options: reviewOptions(s, o) };
        },
        a === "cancel" || a === "review",
      );
      if (a === "resume") {
        if (
          found.method === "bank" ||
          found.payment === "offline" ||
          found.pendingIntent ||
          !canOffer(found.payment) ||
          methods[found.method || "card"] !== found.payment ||
          origin !== checkoutOrigin()
        )
          throw Error("This order has no resumable online payment.");
        return send(await openCheckout(found));
      }
      return send({ ...view(found), reviewOptions: options });
    }
    if (a === "ticket") {
      const t = ticket.parse(body),
        id = "AR-" + randomUUID().slice(0, 8).toUpperCase();
      return send(
        await transact((s) => {
          if (t.kind === "Return") {
            const o = s.orders.find(
              (o) =>
                o.id === body.order &&
                o.owner === owner &&
                o.address.email.toLowerCase() === t.email.toLowerCase(),
            );
            if (
              !o ||
              !o.totals.lines.some((x) => x.id === body.sku) ||
              !["Paid", "Shipped", "Delivered", "Partially refunded"].includes(
                o.state,
              )
            )
              throw Error(
                "Select a paid order from this browser and enter its checkout email.",
              );
            t.topic = o.id + " · " + body.sku + " · " + t.topic;
          }
          s.tickets.unshift({
            ...t,
            id,
            created: Date.now(),
            owner,
            state: "Received",
          });
          audit(s, "New " + t.kind + " ticket " + id);
          return { id };
        }),
      );
    }
    if (a === "checkout") {
      const c = check.parse(body);
      const mode = methods[c.method];
      const hold =
        holdsOnly() &&
        c.method === "bank" &&
        mode === "offline" &&
        body.holdOnly === true &&
        origin === checkoutOrigin();
      if (c.mode !== mode || (!hold && !canOffer(mode)))
        throw Error(
          "Payment options changed. Refresh checkout before continuing.",
        );
      if (mode !== "offline" && origin !== checkoutOrigin())
        throw Error("Use the store's configured address to check out.");
      const requestHash = sign(JSON.stringify(c));
      const source = await catalogSource(true);
      const o = await transact((s) => {
        const prior = s.orders.find((x) => x.key === c.key);
        if (prior) {
          if (
            prior.owner !== owner ||
            prior.requestHash !== requestHash ||
            prior.payment !== mode ||
            prior.method !== c.method
          )
            throw Error(
              "This checkout reference has been used. Check your order history first.",
            );
          return prior;
        }
        if (source.mode === "unavailable")
          throw Error(
            "We couldn't confirm current prices and stock. Please try again shortly.",
          );
        const all = storefrontProducts(s, source),
          totals = quote(
            all,
            c.lines,
            c.address.zip,
            c.address.state,
            c.express,
            salesTaxRates(),
          );
        if (totals.total !== c.total)
          throw Error(
            "Your total changed. Refresh and review it before continuing.",
          );
        if (
          (mode === "invoice" || mode === "live") &&
          !supportedZip(c.address.zip, [c.address.state])
        )
          throw Error("Check that the ZIP code matches your delivery state.");
        if (mode === "invoice") {
          if (
            source.mode !== "ecom" ||
            c.method !== "bank" ||
            totals.taxPending
          )
            throw Error(
              "We cannot issue an invoice for this destination. Contact the store.",
            );
          for (const id of Object.keys(totals.usage)) {
            if (!byId(all, id)?.variants.find((v) => v.id === id && v.listing))
              throw Error("Please refresh the store to confirm inventory.");
          }
        }
        if (mode === "live") {
          if (totals.taxPending)
            throw Error(
              "Tax is not configured for this address. Please contact the store.",
            );
          for (const sku of Object.keys(totals.usage)) {
            const product = byId(all, sku);
            if (!product || !isVerified(product))
              throw Error(
                "An item is awaiting verification. Remove it before paying.",
              );
          }
        }
        if (
          c.method === "crypto" &&
          mode !== "offline" &&
          totals.total > CRYPTO_LIMIT_CENTS
        )
          throw Error(
            "The total exceeds the cryptocurrency checkout limit. Select another method.",
          );
        if (
          c.method === "card" &&
          mode !== "offline" &&
          totals.total > 99999999
        )
          throw Error("Order exceeds the card limit. Contact the store.");
        if (totals.freight && /p\.?\s*o\.?\s*box/i.test(c.address.address))
          throw Error("Seats require a street address.");
        if (source.mode === "local") move(all, totals.usage, -1);
        const now = Date.now();
        const order: Order = {
          ...(source.mode === "ecom"
            ? { ecomStoreId: source.data.storeId }
            : {}),
          id:
            "AR-" + randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase(),
          key: c.key,
          requestHash,
          owner,
          payment: mode,
          ...(mode === "invoice" && {
            invoiceSeller: publicContact(s.business),
          }),
          method: c.method,
          ...(c.method === "bank" && mode === "live"
            ? { bankFingerprint: bankFingerprint() }
            : {}),
          address: c.address,
          billing: c.billing,
          created: now,
          expires:
            now +
            (mode === "offline"
              ? 24 * 60
              : c.method === "bank"
                ? 5 * 24 * 60
                : 33) *
              60000,
          totals,
          refund: 0,
          state: "Pending",
          policy: hold ? "reservation-v1" : "checkout-v2",
        };
        delete s.backup;
        s.orders.unshift(order);
        if (mode === "offline" || c.method === "bank")
          notice(
            s,
            order.address.email,
            (hold ? "Item hold " : "Awaiting payment ") + order.id,
          );
        audit(s, "Pending " + c.method + " " + mode + " " + order.id);
        return order;
      });
      if (
        mode !== "offline" &&
        o.method !== "bank" &&
        o.state === "Pending" &&
        !o.pendingIntent
      )
        return send(await openCheckout(o));
      return send(view(o));
    }
    if (!role)
      return NextResponse.json(
        { error: "Staff access required" },
        { status: 403 },
      );
    if (a === "moderate-review") {
      if (role !== "admin")
        return NextResponse.json(
          { error: "Administrator access required." },
          { status: 403 },
        );
      return send(
        await transact((s) => {
          const review = moderateReview(s, role, body.id, body.status);
          audit(s, "Review " + review.status + " / " + review.id);
          return { ok: true };
        }),
      );
    }
    if (a === "ecom-sync") {
      if (role !== "admin")
        return NextResponse.json(
          { error: "Administrator access required." },
          { status: 403 },
        );
      // The server holds only the public read key. Writes run on the workstation.
      return NextResponse.json({ error: workstationSync }, { status: 409 });
    }
    if (a === "bank-receipt") {
      if (role !== "admin")
        return NextResponse.json(
          { error: "Administrator access required." },
          { status: 403 },
        );
      return send(
        await transact((s) => {
          confirmBankReceipt(s, body);
          return { ok: true };
        }),
      );
    }
    if (a === "dashboard") {
      const source = await catalogSource(role !== "support");
      return send(
        await transact((s) => {
          const liveInventory =
            role !== "support" && source.mode !== "local"
              ? storefrontProducts(s, source).flatMap((p) =>
                  p.variants.map((v) => ({
                    sku: v.id,
                    name: v.listing?.name || p.name,
                    price: v.price ?? p.price,
                    stock: v.stock,
                  })),
                )
              : undefined;
          return {
            role,
            liveInventory,
            reviews: role === "admin" ? (s.reviews ?? []) : [],
            candidates:
              role === "admin" || role === "catalog" ? candidates : [],
            products: role !== "support" ? s.products : [],
            slides: s.slides,
            policies: s.policies,
            business: publicContact(s.business),
            ecom:
              role === "admin"
                ? {
                    ...ecomStatus(),
                    source: source.mode,
                    visible: liveInventory?.length ?? 0,
                    checkedAt:
                      source.mode === "ecom"
                        ? source.data.checkedAt
                        : undefined,
                  }
                : undefined,
            orders: role !== "catalog" ? s.orders : [],
            tickets: role !== "catalog" ? s.tickets : [],
            mail: role !== "catalog" ? s.mail : [],
            events: s.events,
            audit: s.audit.slice(0, 80),
            failures: s.products.map((p) => ({
              sku: p.slug,
              issues: problems(p),
            })),
          };
        }, false),
      );
    }
    if (a === "xml" && role !== "support")
      return send({
        xml: await transact((s) => feed(s.products, true), false),
      });
    return send(
      await transact((s) => {
        if (
          [
            "change",
            "import",
            "rollback",
            "content",
            "slide",
            "policy",
            "business",
          ].includes(a) &&
          role !== "support"
        ) {
          if (a === "change" || a === "import") {
            const rows = z.array(entry).min(1).max(500).parse(body.rows),
              seen = new Set(),
              copy = structuredClone(s.products);
            for (const x of rows) {
              if (seen.has(x.sku)) throw Error("Duplicate SKU " + x.sku);
              if (
                s.orders.some(
                  (o) => o.state === "Pending" && o.totals.usage[x.sku],
                )
              )
                throw Error(
                  "Wait for active reservations on " +
                    x.sku +
                    " before changing its stock.",
                );
              seen.add(x.sku);
              adjust(copy, x);
            }
            if (body.dry) return { valid: rows.length };
            // A full-catalog rollback must never reapply a reservation after
            // a payment, cancellation, or expiry has changed its stock.
            if (s.orders.some((o) => o.state === "Pending")) delete s.backup;
            else s.backup = s.products;
            s.products = copy;
          }
          if (a === "rollback") {
            if (s.orders.some((o) => o.state === "Pending"))
              throw Error("Wait for pending reservations to settle.");
            if (!s.backup) throw Error("No previous inventory change.");
            s.products = s.backup;
            delete s.backup;
          }
          if (a === "content") {
            const p = s.products.find((x) => x.slug === body.slug);
            if (!p) throw Error("Product missing");
            p.name = z.string().trim().min(3).max(100).parse(body.name);
            p.desc = z.string().trim().min(10).max(1200).parse(body.desc);
            applyEditorial(p, body);
          }
          if (a === "slide") {
            const item = s.slides[z.number().int().min(0).max(2).parse(body.i)];
            item.title = z.string().min(3).max(45).parse(body.title);
            item.copy = z.string().min(5).max(120).parse(body.copy);
            item.cta = z.string().min(3).max(35).parse(body.cta);
          }
          if (a === "business") {
            if (role !== "admin") throw Error("Admin only");
            s.business = businessFields.parse(body);
          }
          if (a === "policy") {
            if (role !== "admin") throw Error("Admin only");
            const k = z
              .enum([
                "shipping",
                "returns",
                "terms",
                "privacy",
                "payments",
                "warranty",
                "about",
                "accessibility",
              ])
              .parse(body.page);
            s.policies[k] = z.string().min(10).max(5000).parse(body.text);
          }
        } else if (a === "order" && role === "admin") {
          delete s.backup;
          const o = s.orders.find((o) => o.id === body.id);
          if (!o) throw Error("Order unavailable");
          if (
            body.to === "Shipped" &&
            o.state === "Paid" &&
            settledForShipping(o) &&
            safeName(body.tracking)
          ) {
            o.state = "Shipped";
            o.tracking = safeName(body.tracking);
          } else if (
            body.to === "Delivered" &&
            o.state === "Shipped" &&
            settledForShipping(o)
          )
            o.state = "Delivered";
          else if (body.to === "Canceled") cancel(s.products, o);
          else
            throw Error(
              "Invalid transition, missing tracking or provider review needed.",
            );
          notice(s, o.address.email, o.state + " " + o.id);
        } else if (a === "resolve" && role !== "catalog") {
          const t = s.tickets.find((t) => t.id === body.id);
          if (t)
            t.state = z
              .enum(["Reviewing", "Approved", "Closed", "Received"])
              .parse(body.to);
        } else throw Error("Action unavailable.");
        audit(
          s,
          role +
            " / " +
            a +
            " " +
            safeName(body.id || body.slug || body.page || body.rows?.[0]?.sku),
        );
        return { ok: true };
      }),
    );
  } catch (e) {
    const message =
      e instanceof z.ZodError
        ? "Check required fields and values."
        : e instanceof Error && e.constructor === Error
          ? e.message
          : "Could not complete the request. Review your selections.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
