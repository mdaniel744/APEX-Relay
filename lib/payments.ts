import Stripe from "stripe";
import { sellerTaxRates } from "./seller";
import {
  CRYPTO_LIMIT_CENTS,
  type Order,
  type PaymentMode,
  finish,
  move,
  states,
} from "./commerce";
import { type State, audit, notice, transact } from "./storage";

export function salesTaxRates(): Record<string, number> {
  try {
    const rates = {
      ...sellerTaxRates(),
      ...JSON.parse(process.env.SALES_TAX_BPS || "{}"),
    };
    return Object.fromEntries(
      states
        .filter(
          (s) =>
            Number.isInteger(rates[s]) && rates[s] >= 0 && rates[s] <= 10000,
        )
        .map((s) => [s, rates[s]]),
    );
  } catch {
    return {};
  }
}

// Only the site operator can supply a checkout return origin. Never derive it
// from the incoming Host or Origin header, even for payment retries.
export function checkoutOrigin() {
  try {
    const u = new URL(process.env.APEX_ORIGIN || "");
    if (u.username || u.password || u.pathname !== "/" || u.search || u.hash)
      return "";
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
    if (u.protocol === "https:" && !local) return u.origin;
    if (
      local &&
      process.env.APEX_LIVE_PAYMENTS !== "true" &&
      ["http:", "https:"].includes(u.protocol)
    )
      return u.origin;
  } catch {}
  return "";
}
export function paymentMode(): PaymentMode {
  const key = process.env.STRIPE_SECRET_KEY;
  if (
    !checkoutOrigin() ||
    !process.env.STRIPE_WEBHOOK_SECRET?.startsWith("whsec_")
  )
    return "offline";
  if (process.env.APEX_LIVE_PAYMENTS === "true")
    return key?.startsWith("sk_live_") &&
      process.env.APEX_CATALOG_VERIFIED === "true"
      ? "live"
      : "offline";
  return key?.startsWith("sk_test_") ? "test" : "offline";
}

export function cryptoMode(): PaymentMode {
  return process.env.APEX_CRYPTO_PROVIDER === "stripe"
    ? paymentMode()
    : "offline";
}

// Older Stripe orders predate the method field. No bank or unpaid order
// can ever be passed to the hosted checkout, even on a direct resume request.
function stripeMethod(o: Order): "card" | "crypto" {
  if (
    o.payment === "offline" ||
    (o.method !== undefined && o.method !== "card" && o.method !== "crypto")
  )
    throw Error("This order does not use Stripe checkout.");
  return o.method ?? "card";
}

function stripeClient(mode: PaymentMode) {
  if (mode === "offline" || paymentMode() !== mode)
    throw Error(
      "Stripe checkout is unavailable. Refresh your order for current payment options.",
    );
  return new Stripe(process.env.STRIPE_SECRET_KEY!, {
    timeout: 10000,
    maxNetworkRetries: 1,
  });
}

function stripeLines(o: Order): Stripe.Checkout.SessionCreateParams.LineItem[] {
  const item = (name: string, amount: number, quantity = 1) => ({
    price_data: {
      currency: "usd",
      unit_amount: amount,
      product_data: { name: name.slice(0, 180) },
    },
    quantity,
  });
  const lines = o.totals.lines.map((l) =>
    item(l.name + " · " + l.id, l.price, l.qty),
  );
  if (o.totals.shipping)
    lines.push(
      item(
        o.totals.freight
          ? "Freight delivery"
          : o.totals.express
            ? "Express delivery"
            : "Ground delivery",
        o.totals.shipping,
      ),
    );
  if (o.totals.tax) lines.push(item("Sales tax", o.totals.tax));
  return lines;
}

function validateSession(o: Order, session: Stripe.Checkout.Session) {
  const method = stripeMethod(o);
  const allowed = session.allowed_payment_method_types;
  const methods = session.payment_method_types;
  const onlyExpected = (types: string[]) =>
    types.length === 1 && types[0] === method;
  if (
    (o.method !== undefined && !allowed && !methods) ||
    ((o.method !== undefined || session.metadata?.method !== undefined) &&
      session.metadata?.method !== method) ||
    (allowed && !onlyExpected(allowed)) ||
    (methods && !onlyExpected(methods)) ||
    session.livemode !== (o.payment === "live") ||
    session.mode !== "payment" ||
    session.metadata?.order !== o.id ||
    session.client_reference_id !== o.id ||
    session.currency !== "usd" ||
    session.amount_total !== o.totals.total ||
    !session.id ||
    (o.checkoutSession && session.id !== o.checkoutSession)
  )
    throw Error("Stripe session does not match this order.");
}

// Session creation is outside the database lock. The stable order ID doubles
// as the Stripe idempotency key, including on retries after network loss.
export async function openCheckout(o: Order) {
  if (o.state !== "Pending" || o.expires <= Date.now())
    throw Error("This order is no longer awaiting payment.");
  if (o.pendingIntent)
    throw Error(
      "Payment is processing. Check the order status before retrying.",
    );
  const method = stripeMethod(o);
  if (method === "crypto") {
    if (o.payment !== cryptoMode())
      throw Error("Stablecoin checkout is unavailable.");
    if (o.totals.total > CRYPTO_LIMIT_CENTS)
      throw Error("Stablecoin checkout is limited to $10,000 per order.");
  }
  const stripe = stripeClient(o.payment);
  const base = checkoutOrigin();
  const metadata: Record<string, string> = { order: o.id };
  if (o.method !== undefined) metadata.method = method;
  let session: Stripe.Checkout.Session;
  try {
    session = o.checkoutSession
      ? await stripe.checkout.sessions.retrieve(o.checkoutSession)
      : await stripe.checkout.sessions.create(
          {
            mode: "payment",
            allowed_payment_method_types: [method],
            adaptive_pricing: { enabled: false },
            automatic_tax: { enabled: false },
            payment_intent_data: { metadata },
            customer_email: o.address.email,
            line_items: stripeLines(o),
            metadata,
            client_reference_id: o.id,
            expires_at: Math.floor(o.expires / 1000),
            success_url: base + "/order-confirmation?id=" + o.id,
            cancel_url: base + "/orders/track?id=" + o.id + "&canceled=1",
          },
          { idempotencyKey: o.id },
        );
  } catch {
    throw Error(
      "Stripe checkout could not open. Check order " +
        o.id +
        " in your order history before retrying.",
    );
  }
  validateSession(o, session);
  if (
    !session.url ||
    session.status !== "open" ||
    session.payment_status !== "unpaid" ||
    URL.parse(session.url)?.origin !== "https://checkout.stripe.com"
  )
    throw Error("The payment link is no longer open. Check your order status.");
  await transact((s) => {
    const current = s.orders.find((x) => x.id === o.id);
    if (
      !current ||
      current.state !== "Pending" ||
      current.pendingIntent ||
      current.expires <= Date.now()
    )
      throw Error("This order is no longer awaiting payment.");
    validateSession(current, session);
    current.checkoutSession = session.id;
  });
  return { id: o.id, redirect: session.url };
}

export function signedEvent(payload: string, signature: string): Stripe.Event {
  const mode = paymentMode();
  const event = stripeClient(mode).webhooks.constructEvent(
    payload,
    signature,
    process.env.STRIPE_WEBHOOK_SECRET!,
  );
  if (event.livemode !== (mode === "live"))
    throw Error("Incorrect gateway environment.");
  return event;
}

function idOf(value: string | { id: string } | null) {
  return typeof value === "string" ? value : value?.id;
}

function reconcileRefund(s: State, refund: Stripe.Refund, live: boolean) {
  const intent = idOf(refund.payment_intent);
  if (!intent) return;
  const o = s.orders.find((x) => x.intent === intent);
  // Refunds can race checkout.session.completed. Retry rather than discard.
  if (
    !o ||
    o.method === "bank" ||
    o.payment !== (live ? "live" : "test") ||
    refund.currency !== "usd" ||
    !refund.id.startsWith("re_") ||
    !Number.isSafeInteger(refund.amount) ||
    refund.amount < 1
  )
    throw Error("Unmatched refund.");
  if (!["succeeded", "failed", "canceled"].includes(refund.status || ""))
    return;
  const ledger = (o.refunds ??= {});
  const amount = refund.status === "succeeded" ? refund.amount : -1;
  // A failed refund can follow a success notification. Never resurrect it on replay.
  if (ledger[refund.id] === amount || ledger[refund.id] === -1) return;
  ledger[refund.id] = amount;
  const total = Object.values(ledger).reduce(
    (sum, n) => sum + Math.max(0, n),
    0,
  );
  if (total > o.totals.total) throw Error("Refund exceeds order.");
  o.beforeRefund ??= o.state;
  o.refund = total;
  o.state =
    total === o.totals.total
      ? "Refunded"
      : total
        ? "Partially refunded"
        : o.beforeRefund;
  if (!total) delete o.beforeRefund;
  audit(s, "Stripe refund " + refund.id + " " + refund.status + " / " + o.id);
  if (amount > 0) notice(s, o.address.email, o.state + " " + o.id);
}

export function reconcileEvent(s: State, event: Stripe.Event) {
  if (
    event.type === "refund.created" ||
    event.type === "refund.updated" ||
    event.type === "refund.failed"
  )
    return reconcileRefund(s, event.data.object, event.livemode);
  if (
    event.type !== "checkout.session.completed" &&
    event.type !== "checkout.session.async_payment_succeeded" &&
    event.type !== "checkout.session.async_payment_failed" &&
    event.type !== "checkout.session.expired"
  )
    return;
  const data = event.data.object;
  if (!data.metadata?.order?.startsWith("AR-")) return;
  const o = s.orders.find((x) => x.id === data.metadata!.order);
  if (!o || !o.checkoutSession || event.livemode !== data.livemode)
    throw Error("Unmatched Stripe session.");
  validateSession(o, data);
  if (o.state !== "Pending") return;
  const intent = idOf(data.payment_intent);
  if (
    (o.pendingIntent && o.pendingIntent !== intent) ||
    (intent &&
      s.orders.some(
        (x) =>
          x.id !== o.id && (x.intent === intent || x.pendingIntent === intent),
      ))
  )
    throw Error("Payment intent does not match this order.");
  const expired = event.type === "checkout.session.expired";
  if (expired || event.type === "checkout.session.async_payment_failed") {
    if (
      data.payment_status !== "unpaid" ||
      (expired
        ? data.status !== "expired" || !!o.pendingIntent
        : data.status !== "complete" || !intent)
    )
      throw Error("Invalid expiration or payment failure.");
    if (!o.ecomStoreId) move(s.products, o.totals.usage, 1);
    delete s.backup;
    delete o.pendingIntent;
    o.state = expired ? "Expired" : "Failed";
    if (!expired) notice(s, o.address.email, "Payment failed " + o.id);
  } else {
    // Wallet submission can precede settlement. A signed completion can
    // start processing, but only a paid session can release goods.
    if (
      event.type === "checkout.session.completed" &&
      o.method === "crypto" &&
      data.status === "complete" &&
      data.payment_status === "unpaid" &&
      intent
    ) {
      if (!o.pendingIntent) audit(s, "Stripe processing " + o.id);
      o.pendingIntent = intent;
      return;
    }
    if (data.status !== "complete" || data.payment_status !== "paid" || !intent)
      throw Error("Unverified settlement.");
    if (!finish(o)) return;
    delete o.pendingIntent;
    o.intent = intent;
    notice(
      s,
      o.address.email,
      (o.payment === "test" ? "Test receipt " : "Receipt ") + o.id,
    );
  }
  audit(s, "Stripe " + o.id + " " + o.state);
}
