"use client";

import { FormEvent, useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Coins,
  CreditCard,
  Landmark,
  Ruler,
  Link2,
  LockKeyhole,
  Printer,
  Truck,
  XCircle,
} from "lucide-react";
import { CartEmpty, useStore } from "./bag";
import { isFreightItem, byId, money, picture, pathFor } from "../lib/catalog";
import { productContent } from "../lib/product-content";
import {
  Address,
  quote,
  states,
  Order,
  PaymentMode,
  CRYPTO_LIMIT_CENTS,
  type BankInstructions,
  type PaymentMethod,
  type PaymentOptions,
  delivery,
  deliveryDays,
  deliveryArea,
  supportedZip,
} from "../lib/commerce";
import type { PublicContact } from "../lib/business";
import { ContactDetails } from "./contact-details";
import { ask, message } from "./request";
import type { ReviewOption } from "../lib/reviews";
import { OrderReviews } from "./reviews";
import { sizeLabel } from "../lib/size-options";
import { deliveryWindow, downloadInvoice } from "../lib/invoice";

type Totals = Omit<ReturnType<typeof quote>, "usage">;
type Summary = Pick<
  Order,
  "id" | "created" | "state" | "tracking" | "refund" | "expires" | "payment"
> &
  Totals & {
    token: string;
    reviewOptions?: ReviewOption[];
    method?: PaymentMethod;
    invoiceSeller?: PublicContact;
    billing?: Address;
    bank?: BankInstructions;
    processing?: boolean;
  };
type History = {
  orders: Summary[];
  tickets: { id: string; topic: string; state: string }[];
};

const blank: Address = {
  name: "",
  email: "",
  address: "",
  extra: "",
  city: "",
  zip: "",
  state: "",
  company: "",
};
const fields = [
  ["name", "Full name", "name", 100, 2],
  ["company", "Company (optional)", "organization", 100, 0],
  ["address", "Street address", "address-line1", 180, 3],
  ["extra", "Apartment, suite, etc. (optional)", "address-line2", 120, 0],
  ["city", "City", "address-level2", 90, 2],
  ["state", "State", "address-level1", 2, 2],
  ["zip", "ZIP code", "postal-code", 10, 5],
] as const;
const zipRegex = "[0-9]{5}(-[0-9]{4})?";
function AddressForm({
  a,
  update,
  billing = false,
  regions = states,
}: {
  a: Address;
  update: (v: Address) => void;
  billing?: boolean;
  regions?: string[];
}) {
  return (
    <div className="purchase-fields">
      {fields.map(([k, label, ac, max, min]) => {
        if (billing && (k === "state" || k === "zip")) {
          const region = k === "state";
          return (
            <label className={"purchase-field-" + k} key={k}>
              {region ? "Region (optional)" : "Postal code (optional)"}
              <input
                name={"billing-" + k}
                autoComplete={"billing " + ac}
                maxLength={region ? 90 : 24}
                value={a[k]}
                onChange={(e) => update({ ...a, [k]: e.target.value })}
              />
            </label>
          );
        }
        const name = (billing ? "billing-" : "") + k;
        const complete = (billing ? "billing " : "shipping ") + ac;
        return (
          <label key={k} className={"purchase-field-" + k}>
            {label}
            {k === "state" ? (
              <select
                name={name}
                required
                autoComplete={complete}
                value={a.state}
                onChange={(e) => update({ ...a, state: e.target.value })}
              >
                <option value="">State</option>
                {regions.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            ) : (
              <input
                required={min > 0}
                minLength={min}
                maxLength={max}
                name={name}
                autoComplete={complete}
                value={a[k] || ""}
                inputMode={k === "zip" ? "numeric" : undefined}
                pattern={k === "zip" ? zipRegex : undefined}
                title={
                  k === "zip" ? "Use a five-digit ZIP or ZIP+4." : undefined
                }
                onChange={(e) => update({ ...a, [k]: e.target.value })}
              />
            )}
          </label>
        );
      })}
      {billing ? (
        <label className="purchase-field-address">
          Country or territory
          <input
            name="billing-country"
            required
            minLength={2}
            maxLength={90}
            autoComplete="billing country-name"
            value={a.country ?? ""}
            onChange={(e) => update({ ...a, country: e.target.value })}
          />
        </label>
      ) : (
        <label className="purchase-field-country">
          Country
          <input readOnly value="United States" />
        </label>
      )}
    </div>
  );
}

function AddressLines({ value: a }: { value: Address }) {
  return (
    <address>
      <strong>{a.name}</strong>
      {a.company && <span>{a.company}</span>}
      <span>{[a.address, a.extra].filter(Boolean).join(", ")}</span>
      <span>
        {[a.city, a.state].filter(Boolean).join(", ")} {a.zip}
      </span>
      <span>{a.country || "United States"}</span>
    </address>
  );
}
const cost = (n: number) => (n ? money(n) : "Free");
const shippingLabel = (v: Totals) =>
  v.freight ? "Freight" : v.express ? "Express" : "Ground";
function OrderLines({
  data,
  missingState = false,
}: {
  data: Totals;
  missingState?: boolean;
}) {
  const { all } = useStore();
  return (
    <>
      <div className="purchase-receipt">
        {data.lines.map((l, i) => {
          const p = byId(all, l.id),
            content = p && productContent(p);
          return (
            <div className="purchase-product" key={i}>
              <div className="photo">
                <img
                  src={l.image || picture(l.photo)}
                  alt={content?.imageAlt || [l.name, l.color].join(", ")}
                  title={content?.imageTitle || l.name}
                />
              </div>
              <div>
                {p ? (
                  <a href={pathFor(p, l.id)} className="strong">
                    {l.name}
                  </a>
                ) : (
                  <b>{l.name}</b>
                )}
                <small>
                  {l.color}
                  {l.size !== "One"
                    ? " · " + (p ? sizeLabel(p, l.size) : l.size)
                    : ""}
                </small>
                {l.parts.map((part, k) => (
                  <small key={k}>{part}</small>
                ))}
                <small>
                  Qty {l.qty}
                  {l.qty > 1 ? " × " + money(l.price) : ""}
                </small>
              </div>
              <b>{money(l.price * l.qty)}</b>
            </div>
          );
        })}
      </div>
      <div className="purchase-totals" aria-live="polite">
        <div>
          <span>Subtotal</span>
          <b>{money(data.subtotal)}</b>
        </div>
        <div>
          <span>{shippingLabel(data)} shipping</span>
          <b>{cost(data.shipping)}</b>
        </div>
        <div>
          <span>Sales tax</span>
          <span>
            {missingState
              ? "Enter state"
              : data.taxPending
                ? "To be confirmed"
                : money(data.tax)}
          </span>
        </div>
        <div className="purchase-total">
          <b>
            {data.taxPending ? "Before tax" : "Total"} <small>USD</small>
          </b>
          <b>{money(data.total)}</b>
        </div>
      </div>
    </>
  );
}

const paymentChoices = ["card", "bank", "crypto"] as const;
const paymentLabels = {
  card: "Credit or debit card",
  bank: "Bank transfer",
  crypto: "Cryptocurrency",
};
const paymentIcons = { card: CreditCard, bank: Landmark, crypto: Coins };
function orderMethod(o: Summary) {
  // Older hosted orders were card orders. Older reservations carried no preference.
  return (
    o.method ??
    (o.payment === "test" || o.payment === "live" ? "card" : undefined)
  );
}
function paymentName(o: Summary) {
  if (o.payment === "offline") return "Reservation";
  const method = orderMethod(o);
  return method ? paymentLabels[method] : "Payment not specified";
}
function paymentCopy(method: PaymentMethod, mode: PaymentMode) {
  if (mode === "invoice")
    return "Download your invoice after placing the order. Our team will email bank instructions separately. Payment must clear within five days. Shipping starts after confirmation.";
  if (mode === "offline") {
    const guidance = {
      bank: "Wait for confirmed bank details before transferring money.",
      card: "Card checkout is unavailable. Keep your card details private.",
      crypto: "Crypto checkout is unavailable. Do not send funds.",
    };
    return (
      "No payment is taken now. We’ll save your preference and reserve your items for 24 hours. " +
      guidance[method]
    );
  }
  if (method === "bank")
    return "Use the bank details and reference on your order confirmation. We’ll ship only after the transfer clears.";
  if (mode === "test")
    return method === "card"
      ? "Stripe test mode. Only use a test card. No real charge will be made."
      : "Stripe test mode. Do not send real cryptocurrency.";
  return method === "card"
    ? "After review, enter your payment details on Stripe."
    : "After review, choose an available stablecoin and network on Stripe.";
}
function PaymentSummary({ name }: { name: string }) {
  return (
    <div className="purchase-pay-summary" aria-live="polite">
      <span>Payment</span>
      <b>{name}</b>
    </div>
  );
}
function PaymentChoices({
  selected,
  choose,
  methods,
  publicStore,
}: {
  selected: PaymentMethod;
  choose: (method: PaymentMethod) => void;
  methods: PaymentOptions;
  publicStore: boolean;
}) {
  return (
    <div
      className="purchase-pay-choices"
      role="radiogroup"
      aria-labelledby="payment-title"
    >
      {paymentChoices.map((method) => {
        const Icon = paymentIcons[method];
        const mode = methods[method];
        if (publicStore && mode !== "live" && mode !== "invoice") return null;
        const active = selected === method;
        return (
          <label key={method} className="purchase-pay-choice">
            <input
              type="radio"
              name="payment"
              required
              value={method}
              checked={active}
              aria-label={paymentLabels[method]}
              aria-describedby={active ? "payment-hint-" + method : undefined}
              onChange={() => choose(method)}
            />
            <span className="purchase-pay-icon">
              <Icon size={21} aria-hidden="true" />
            </span>
            <span>
              <b>{paymentLabels[method]}</b>
              {active && (
                <small id={"payment-hint-" + method}>
                  {paymentCopy(method, mode)}
                </small>
              )}
            </span>
          </label>
        );
      })}
    </div>
  );
}
function TransferDetails({
  bank,
  order,
}: {
  bank: BankInstructions;
  order: Summary;
}) {
  return (
    <div className="purchase-bank">
      <h3>
        <Landmark size={20} />
        Bank transfer instructions
      </h3>
      <p>
        Send the exact USD amount and include your order number as the transfer
        reference.
      </p>
      <dl>
        <div>
          <dt>Amount</dt>
          <dd>{money(order.total)} USD</dd>
        </div>
        <div>
          <dt>Reference</dt>
          <dd>{order.id}</dd>
        </div>
        <div>
          <dt>Beneficiary</dt>
          <dd>{bank.beneficiary}</dd>
        </div>
        <div>
          <dt>Bank</dt>
          <dd>{bank.bankName}</dd>
        </div>
        <div>
          <dt>Routing number</dt>
          <dd>{bank.routingNumber}</dd>
        </div>
        <div>
          <dt>Account number</dt>
          <dd>{bank.accountNumber}</dd>
        </div>
        <div>
          <dt>Payment due</dt>
          <dd>
            {new Date(order.expires).toLocaleString("en-US", {
              month: "short",
              year: "numeric",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
              timeZoneName: "short",
            })}
          </dd>
        </div>
      </dl>
      {bank.note && <p>{bank.note}</p>}
      <p>
        We’ll confirm receipt before shipping. If you’ve already sent the
        transfer, keep your bank receipt and don’t pay again.
      </p>
    </div>
  );
}

function MethodOption({
  selected,
  select,
  price,
  type,
}: {
  selected: boolean;
  select: () => void;
  price: number;
  type: "Ground" | "Express" | "Freight";
}) {
  return (
    <label className="purchase-method">
      <input
        type="radio"
        name="delivery"
        value={type.toLowerCase()}
        checked={selected}
        onChange={select}
      />
      <span>
        <b>{type} shipping</b>
        <small>
          {type === "Ground" ? "3–7" : type === "Express" ? "2–3" : "6–12"}{" "}
          business days
        </small>
      </span>
      <b>{cost(price)}</b>
    </label>
  );
}

// Store only a digest and an opaque key so retrying a lost response cannot create a second order.
async function checkoutKey(payload: object) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(JSON.stringify(payload)),
  );
  const signature = Array.from(new Uint8Array(digest)).join("-");
  const previous = sessionStorage.getItem("relay.submit")?.split("/");
  if (previous?.[0] === signature && previous[1]) return previous[1];
  const key = crypto.randomUUID();
  sessionStorage.setItem("relay.submit", signature + "/" + key);
  return key;
}
function resumePath(id: string) {
  return "/orders/track?id=" + encodeURIComponent(id);
}

export function Checkout({
  methods,
  publicStore,
  taxRates = {},
}: {
  methods: PaymentOptions;
  publicStore: boolean;
  taxRates?: Record<string, number>;
}) {
  const { cart, all, ready, save, holdsOnly, requestCount, regions } =
    useStore();
  const [selected, choose] = useState<PaymentMethod>(() =>
    publicStore
      ? (paymentChoices.find(
          (method) =>
            methods[method] === "live" || methods[method] === "invoice",
        ) ?? "bank")
      : methods.card === "offline"
        ? "bank"
        : "card",
  );
  const mode = methods[selected];
  const hosted = selected !== "bank" && mode !== "offline";
  const PaymentIcon = paymentIcons[selected];
  const unavailableMethod =
    publicStore && !holdsOnly && mode !== "live" && mode !== "invoice";
  const [a, addr] = useState<Address>(blank),
    [b, bill] = useState<Address>(blank),
    [same, toggle] = useState(true),
    [express, fast] = useState(false),
    [error, fail] = useState(""),
    [busy, setBusy] = useState(false),
    [reviewed, review] = useState(""),
    [pending, setPending] = useState("");
  const heading = useRef<HTMLHeadingElement>(null),
    submitting = useRef(false);
  const cartSignature = JSON.stringify(cart);
  useEffect(() => {
    let active = true;
    function restore() {
      setPending("");
      try {
        const raw = sessionStorage.getItem("relay.pending");
        if (!raw) return;
        const prior = JSON.parse(raw);
        if (!prior?.id || prior.cart !== cartSignature) return;
        ask<Summary>("lookup", { id: prior.id })
          .then((o) => {
            if (!active) return;
            if (o.state === "Pending") setPending(prior.id);
            else sessionStorage.removeItem("relay.pending");
          })
          .catch(() => {});
      } catch {}
    }
    function onShow(e: PageTransitionEvent) {
      if (!e.persisted) return;
      setBusy(false);
      submitting.current = false;
      restore();
    }
    restore();
    window.addEventListener("pageshow", onShow);
    return () => {
      active = false;
      window.removeEventListener("pageshow", onShow);
    };
  }, [cartSignature]);
  if (!ready) return <p role="status">Loading cart…</p>;
  if (!cart.length)
    return requestCount ? (
      <section className="purchase-shell stack">
        <h1>Stock confirmation needed</h1>
        <p>
          Your selections are saved. Request pricing and availability from your
          cart before ordering.
        </p>
        <a className="primary" href="/cart">
          Return to cart
        </a>
      </section>
    ) : (
      <CartEmpty />
    );
  if (unavailableMethod)
    return (
      <section className="purchase-shell stack">
        <h1>Ordering is temporarily unavailable</h1>
        <p>
          Your items are saved in this browser. Contact customer care for help
          with availability. No payment or order has been taken.
        </p>
        <div className="row wrapitems">
          <a className="primary" href="/contact?topic=Order">
            Contact customer care
          </a>
          <a className="under" href="/cart">
            Return to cart
          </a>
        </div>
      </section>
    );
  const isFreight = cart.some((l) => isFreightItem(byId(all, l.id)));
  const expedited = !isFreight && express;
  let totals: Totals | undefined,
    reason = "";
  const validZip = /^\d{5}(-\d{4})?$/.test(a.zip);
  try {
    // Show shipping for the cart before an address is entered. Do not quote any tax until a state is chosen.
    totals = quote(
      all,
      cart,
      validZip ? a.zip : "10001",
      a.state || "NY",
      expedited,
      a.state ? taxRates : {},
    );
  } catch (e) {
    reason = message(e);
  }
  const unavailableTax =
    (mode === "live" || mode === "invoice") &&
    !!a.state &&
    !!totals?.taxPending;
  const overCryptoLimit =
    selected === "crypto" &&
    hosted &&
    !!totals &&
    totals.total > CRYPTO_LIMIT_CENTS;
  const unavailable = unavailableMethod || unavailableTax || overCryptoLimit;
  const signature = JSON.stringify([
    cart,
    totals?.total,
    expedited,
    selected,
    mode,
  ]);
  const reviewing = !!reviewed && reviewed === signature;
  function changeStage(value: string, focusPayment = false) {
    fail("");
    review(value);
    requestAnimationFrame(() => {
      if (focusPayment) {
        document
          .querySelector<HTMLInputElement>(
            '#guest-checkout input[name="payment"]:checked',
          )
          ?.focus({ preventScroll: true });
        document
          .getElementById("payment-title")
          ?.scrollIntoView({ block: "start" });
        return;
      }
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "start" });
    });
  }
  async function pay(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!totals || busy || submitting.current || unavailable || pending) return;
    if (!reviewing) {
      if (!regions.includes(a.state) || !supportedZip(a.zip, [a.state])) {
        fail("Check that the ZIP code matches your delivery state.");
        return;
      }
      if (!validZip) {
        fail("Enter a five-digit ZIP code or ZIP+4.");
        return;
      }
      if (a.phone?.trim() && !/^[0-9+() .-]{7,30}$/.test(a.phone.trim())) {
        fail("Check the phone number or leave it blank.");
        return;
      }
      if (
        [a, ...(same ? [] : [b])].some(
          (x) =>
            x.name.trim().length < 2 ||
            x.address.trim().length < 3 ||
            x.city.trim().length < 2,
        )
      ) {
        fail("Enter a full name, street address and city for each address.");
        return;
      }
      if (!same && (b.country?.trim().length ?? 0) < 2) {
        fail("Enter your billing country or territory.");
        return;
      }
      if (isFreight && /p\.?\s*o\.?\s*box/i.test(a.address)) {
        fail(
          "Freight delivery needs a street address. Please replace the PO box.",
        );
        return;
      }
      changeStage(signature);
      return;
    }
    const agreed = new FormData(e.currentTarget).get("agree") === "on";
    if (!agreed) return;
    submitting.current = true;
    setBusy(true);
    fail("");
    const payload = {
      address: {
        ...a,
        email: a.email.trim(),
        phone: a.phone?.trim() || undefined,
      },
      billing: same ? undefined : { ...b, email: a.email.trim() },
      total: totals.total,
      lines: cart,
      express: expedited,
      method: selected,
      mode,
      agree: agreed,
      holdOnly: holdsOnly,
    };
    try {
      if (localStorage.getItem("relay.bag") !== cartSignature)
        throw Error(
          "Your cart changed. Review your items before placing the order.",
        );
      const key = await checkoutKey(payload);
      await ask("session");
      const data = await ask<{ id: string; redirect?: string }>("checkout", {
        ...payload,
        key,
      });
      if (!data.id)
        throw Error(
          "We could not confirm this order. Check your orders before retrying.",
        );
      if (hosted && data.redirect) {
        sessionStorage.setItem(
          "relay.pending",
          JSON.stringify({ id: data.id, cart: cartSignature }),
        );
        window.location.assign(data.redirect);
        return;
      }
      sessionStorage.removeItem("relay.submit");
      if (localStorage.getItem("relay.bag") === cartSignature) save([]);
      window.location.replace(
        "/order-confirmation?id=" + encodeURIComponent(data.id),
      );
    } catch (ex) {
      fail(message(ex));
      setBusy(false);
      submitting.current = false;
    }
  }
  return (
    <section className="purchase-shell">
      <div className="purchase-title">
        <h1 tabIndex={-1} ref={heading}>
          {holdsOnly
            ? reviewing
              ? "Review your reservation"
              : "Reserve for 24 hours"
            : reviewing
              ? "Review your order"
              : "Guest checkout"}
        </h1>
        <div aria-label="Checkout progress" className="purchase-steps">
          <a href="/cart">Cart</a>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            disabled={busy}
            aria-current={reviewing ? undefined : "step"}
            onClick={() => changeStage("")}
          >
            Delivery
          </button>
          <span aria-hidden="true">/</span>
          <span aria-current={reviewing ? "step" : undefined}>Review</span>
        </div>
      </div>
      {holdsOnly && (
        <p className="note">
          This is a free 24-hour hold. Online purchases are temporarily
          unavailable. We will release the items automatically when the hold
          ends. Please do not send money.
        </p>
      )}
      {pending && (
        <p className="note">
          You have an order awaiting payment for these items.{" "}
          <a className="under" href={resumePath(pending)}>
            Return to payment
          </a>
        </p>
      )}
      {requestCount > 0 && (
        <p className="note">
          Items marked “By request” are saved in{" "}
          <a className="under" href="/cart">
            your cart
          </a>{" "}
          and excluded from this total.
        </p>
      )}
      <form id="guest-checkout" className="purchase-layout" onSubmit={pay}>
        <div className="purchase-steps-content">
          {reviewing ? (
            <>
              <section>
                <div className="row spread">
                  <h2>Contact & delivery</h2>
                  <button
                    type="button"
                    className="under"
                    disabled={busy}
                    onClick={() => changeStage("")}
                  >
                    Edit details
                  </button>
                </div>
                <p>
                  {a.email}
                  {a.phone && (
                    <>
                      <br />
                      {a.phone}
                    </>
                  )}
                </p>
                <div className="purchase-review">
                  <div>
                    <b>Ship to</b>
                    <AddressLines value={a} />
                  </div>
                  <div>
                    <b>Bill to</b>
                    {same ? (
                      <p>Same as delivery address</p>
                    ) : (
                      <AddressLines value={b} />
                    )}
                  </div>
                </div>
                {totals && (
                  <div className="purchase-method">
                    <Truck size={20} />
                    <b>{shippingLabel(totals)} shipping</b>
                    <b>{cost(totals.shipping)}</b>
                  </div>
                )}
              </section>
              {!holdsOnly && (
                <section>
                  <div className="row spread">
                    <h2>Payment method</h2>
                    <button
                      hidden={
                        publicStore &&
                        Object.values(methods).filter(
                          (m) => m === "live" || m === "invoice",
                        ).length <= 1
                      }
                      id="change-payment"
                      type="button"
                      className="under"
                      disabled={busy}
                      onClick={() => changeStage("", true)}
                    >
                      Change
                    </button>
                  </div>
                  <div className="purchase-pay-selected">
                    <span className="purchase-pay-icon">
                      <PaymentIcon size={21} aria-hidden="true" />
                    </span>
                    <div>
                      <b>{paymentLabels[selected]}</b>
                      <small>{paymentCopy(selected, mode)}</small>
                    </div>
                  </div>
                </section>
              )}
            </>
          ) : (
            <>
              <section>
                <h2>Contact</h2>
                <div className="purchase-fields">
                  <label className="purchase-field-email">
                    Email address
                    <input
                      value={a.email}
                      onChange={(e) => addr({ ...a, email: e.target.value })}
                      name="email"
                      required
                      type="email"
                      autoComplete="email"
                      maxLength={180}
                    />
                  </label>
                  <label className="purchase-field-phone">
                    Phone (optional)
                    <input
                      type="tel"
                      value={a.phone || ""}
                      autoComplete="tel"
                      minLength={7}
                      maxLength={30}
                      name="phone"
                      onChange={(e) => addr({ ...a, phone: e.target.value })}
                    />
                  </label>
                </div>
              </section>
              <section>
                <h2>Delivery address</h2>
                <small>
                  Delivery to {deliveryArea(regions)}.{" "}
                  {regions.length < states.length && (
                    <>
                      Outside this area?{" "}
                      <a href="/contact?topic=Delivery" className="under">
                        Ask about delivery
                      </a>
                      .
                    </>
                  )}
                </small>
                <AddressForm a={a} update={addr} regions={regions} />
                <label className="check">
                  <input
                    name="same"
                    type="checkbox"
                    checked={same}
                    onChange={(e) => toggle(e.target.checked)}
                  />
                  Use delivery address for billing
                </label>
                {!same && (
                  <>
                    <h3>Billing address</h3>
                    <AddressForm a={b} update={bill} billing />
                  </>
                )}
              </section>
              {totals && (
                <section>
                  <h2>Delivery method</h2>
                  <div className="orderPolicies row wrapitems">
                    <a
                      className="under"
                      href="/shipping"
                      target="_blank"
                      rel="noopener"
                    >
                      Shipping & delivery
                    </a>
                    <a
                      className="under"
                      href="/returns"
                      target="_blank"
                      rel="noopener"
                    >
                      Returns & refunds
                    </a>
                  </div>
                  <MethodOption
                    selected={!expedited}
                    select={() => fast(false)}
                    price={delivery(totals.subtotal, isFreight, false)}
                    type={isFreight ? "Freight" : "Ground"}
                  />
                  {!isFreight && (
                    <MethodOption
                      selected={expedited}
                      select={() => fast(true)}
                      price={delivery(totals.subtotal, false, true)}
                      type="Express"
                    />
                  )}
                </section>
              )}
              {!holdsOnly && (
                <section>
                  <h2 id="payment-title">Payment method</h2>
                  <PaymentChoices
                    selected={selected}
                    methods={methods}
                    choose={(method) => {
                      choose(method);
                      fail("");
                    }}
                    publicStore={publicStore}
                  />
                </section>
              )}
            </>
          )}
        </div>
        <aside className="purchase-summary">
          <div className="row spread">
            <h2>{holdsOnly ? "Estimated cost" : "Order summary"}</h2>
            <a className="under" href="/cart">
              Edit cart
            </a>
          </div>
          {totals ? (
            <OrderLines data={totals} missingState={!a.state} />
          ) : (
            <p className="error" role="alert">
              {reason}
            </p>
          )}
          {!holdsOnly && <PaymentSummary name={paymentLabels[selected]} />}
          {overCryptoLimit && (
            <p className="error" role="alert">
              Cryptocurrency payments are limited to {money(CRYPTO_LIMIT_CENTS)}{" "}
              USD per order, including shipping and tax. Select a different
              payment method or edit your cart.
            </p>
          )}
          {unavailableTax && (
            <p role="alert" className="error">
              We can’t confirm tax for this delivery address. Your cart is
              saved.{" "}
              <a className="under" href="/support">
                Contact support
              </a>
            </p>
          )}
          {reviewed && !reviewing && (
            <p role="alert">Your cart changed. Please review it again.</p>
          )}
          {reviewing && (
            <label className="check purchase-consent">
              <input type="checkbox" required name="agree" />
              <span>
                {holdsOnly ? (
                  "I understand this is a free reservation and no payment will be taken."
                ) : mode === "invoice" && totals ? (
                  <>
                    I agree to the{" "}
                    <a
                      className="under"
                      href="/terms"
                      target="_blank"
                      rel="noopener"
                    >
                      terms of sale
                    </a>{" "}
                    and will pay {money(totals.total)} USD by{" "}
                    <a
                      className="under"
                      href="/payments"
                      target="_blank"
                      rel="noopener"
                    >
                      bank transfer
                    </a>
                    . Payment must clear within five days of placing my order.
                  </>
                ) : (
                  <>
                    I’ve checked the items, sizes, delivery address and{" "}
                    {totals?.taxPending ? "amount before tax" : "order total"}.
                  </>
                )}
              </span>
            </label>
          )}
          {error && (
            <div className="error" role="alert">
              {error}{" "}
              <a className="under" href="/account">
                Check your orders
              </a>
            </div>
          )}
          <button
            type="submit"
            className="primary full"
            id={reviewing ? "place-order" : "review-order"}
            disabled={busy || !totals || unavailable || !!pending}
          >
            {reviewing && hosted && <LockKeyhole size={17} />}
            {busy
              ? "Submitting…"
              : holdsOnly
                ? reviewing
                  ? "Reserve for 24 hours"
                  : "Review reservation"
                : !reviewing
                  ? "Review order"
                  : !hosted
                    ? "Place order"
                    : "Continue to Stripe"}
            {(!reviewing || !hosted) && <ArrowRight size={17} />}
          </button>
          {reviewing ? (
            <button
              type="button"
              className="arrow"
              disabled={busy}
              onClick={() => changeStage("")}
            >
              <ArrowLeft size={16} />
              Back to delivery
            </button>
          ) : (
            <small>
              {holdsOnly
                ? "You can cancel your hold at any time."
                : "Review your details before placing your order."}
            </small>
          )}
        </aside>
      </form>
    </section>
  );
}

function statusName(o: Summary) {
  if (o.state === "Pending" && o.processing) return "Payment processing";
  if (o.state === "Pending")
    return o.payment === "offline"
      ? "Reserved · no payment taken"
      : "Awaiting payment";
  return o.state;
}
function statusTitle(o: Summary, done: boolean) {
  switch (o.state) {
    case "Canceled":
      return "Order canceled";
    case "Expired":
      if (o.payment === "invoice") return "Payment deadline passed";
      return "Reservation expired";
    case "Failed":
      return "Payment failed";
    case "Pending":
      if (o.payment === "offline") return "Reservation received";
      if (o.payment === "invoice") return "Order confirmed";
      return o.method === "bank"
        ? "Order received"
        : done || o.processing
          ? "Checking payment"
          : "Payment pending";
    case "Paid":
      return o.payment === "test"
        ? "Test payment confirmed"
        : "Order confirmed";
    default:
      return "Order details";
  }
}
const orderDate = (ms: number, time = false) =>
  new Date(ms).toLocaleString("en-US", {
    dateStyle: "medium",
    ...(time ? { timeStyle: "short" } : {}),
  });

export function Orders({
  params,
  done = false,
}: {
  params: Record<string, string>;
  done?: boolean;
}) {
  const [o, set] = useState<Summary>(),
    [h, history] = useState<History>(),
    [err, fail] = useState(""),
    [query, type] = useState(params.id || ""),
    [confirming, confirmCancel] = useState(false),
    [processing, processOrder] = useState(false),
    [copied, copy] = useState(false),
    [refreshKey, refresh] = useState(0);
  const { cart, ready, save } = useStore();
  const id = params.id,
    token = params.token;
  useEffect(() => {
    let active = true,
      delay: ReturnType<typeof setTimeout> | undefined;
    async function load(attempt: number) {
      try {
        if (!id) {
          const result = await ask<History>("history");
          if (active) history(result);
          return;
        }
        const result = await ask<Summary>("lookup", { id, token });
        if (!active) return;
        if (
          result.state === "Pending" &&
          result.method === "bank" &&
          (result.payment === "live" || result.payment === "invoice")
        ) {
          const remaining = result.expires - Date.now();
          if (remaining <= 0) {
            result.bank = undefined;
            result.state = "Expired";
          } else
            delay = setTimeout(() => {
              // Suppress old instructions even if the subsequent lookup fails.
              set((current) =>
                current?.id === id && current.state === "Pending"
                  ? { ...current, bank: undefined, state: "Expired" }
                  : current,
              );
              confirmCancel(false);
              load(0);
            }, remaining + 100);
        }
        set(result);
        if (
          result.state === "Pending" &&
          result.payment !== "offline" &&
          result.method !== "bank" &&
          (done || result.processing) &&
          attempt < 8
        )
          delay = setTimeout(() => load(attempt + 1), 3000);
      } catch (e) {
        if (active) fail(message(e));
      }
    }
    fail("");
    load(0);
    return () => {
      active = false;
      clearTimeout(delay);
    };
  }, [id, token, done, refreshKey]);
  useEffect(() => {
    if (!ready || !o || o.state === "Pending") return;
    try {
      const pending = JSON.parse(
        sessionStorage.getItem("relay.pending") || "null",
      );
      if (pending?.id !== o.id) return;
      // An older order receipt must never remove a newer cart.
      if (
        ["Paid", "Shipped", "Delivered"].includes(o.state) &&
        pending.cart === JSON.stringify(cart) &&
        localStorage.getItem("relay.bag") === pending.cart
      )
        save([]);
      sessionStorage.removeItem("relay.pending");
      sessionStorage.removeItem("relay.submit");
    } catch {}
  }, [ready, o, cart, save]);
  async function act(operation: "resume" | "cancel") {
    if (!o || processing) return;
    processOrder(true);
    fail("");
    try {
      const data = await ask<Summary & { redirect?: string }>(operation, {
        id: o.id,
        token: o.token,
      });
      if (data.redirect) {
        window.location.assign(data.redirect);
        return;
      }
      set(data);
      confirmCancel(false);
    } catch (ex) {
      fail(message(ex));
    }
    processOrder(false);
  }
  const pending = o?.state === "Pending",
    invoice = o?.payment === "invoice",
    bankTransfer = o?.method === "bank" && (o.payment === "live" || invoice),
    offline = o?.payment === "offline";
  const path = o
    ? resumePath(o.id) + "&token=" + encodeURIComponent(o.token)
    : "";
  const actionsError = err ? (
    <p className="error" role="alert">
      {err}{" "}
      <button
        type="button"
        className="under"
        onClick={() => refresh((n) => n + 1)}
      >
        Refresh
      </button>
    </p>
  ) : null;
  if (!o && id && !err) return <p role="status">Loading order…</p>;
  if (!o)
    return (
      <section className="narrow stack purchase-track">
        <h1>Your orders</h1>
        <p>
          Track an order from this browser or use the private link from your
          order confirmation.
        </p>
        <form className="row" action="/orders/track">
          <input
            name="id"
            required
            placeholder="Order number"
            aria-label="Order number"
            maxLength={40}
            value={query}
            onChange={(e) => type(e.target.value.trim().toUpperCase())}
          />
          <button className="primary">Track</button>
        </form>
        {actionsError}
        {id && (
          <a className="under" href="/account">
            Back to orders
          </a>
        )}
        {h?.orders.length ? (
          <div>
            {h.orders.map((v) => (
              <a
                key={v.id}
                className="purchase-history"
                href={resumePath(v.id)}
              >
                <div>
                  <b>{v.id}</b>
                  <small>
                    {orderDate(v.created)} · {statusName(v)}{" "}
                    {v.payment === "test" ? "· Test" : ""}
                  </small>
                  <small>{paymentName(v)}</small>
                  {v.reviewOptions?.some(
                    (item) => item.status === "available",
                  ) && <small className="under">Review your gear</small>}
                </div>
                <b>{money(v.total)}</b>
                <ArrowRight size={17} />
              </a>
            ))}
          </div>
        ) : (
          h && <p>No orders placed from this browser yet.</p>
        )}
        {!!h?.tickets.length && (
          <div>
            <h2>Service requests</h2>
            {h.tickets.map((t) => (
              <div className="purchase-history" key={t.id}>
                <span>
                  {t.topic}
                  <small>{t.id}</small>
                </span>
                <b>{t.state}</b>
              </div>
            ))}
          </div>
        )}
        <a className="arrow" href="/shop">
          Browse equipment <ArrowRight size={17} />
        </a>
      </section>
    );
  return (
    <section className="purchase-shell">
      <div className="purchase-layout">
        <div className="purchase-confirm stack">
          <div aria-live="polite">
            {pending ? (
              <Clock3 size={40} className="accent" />
            ) : ["Canceled", "Expired", "Failed"].includes(o.state) ? (
              <XCircle size={40} />
            ) : (
              <CheckCircle2 size={40} className="available" />
            )}
            <h1>{statusTitle(o, done)}</h1>
            <p>
              <b>{o.id}</b> · {orderDate(o.created, true)}
            </p>
          </div>
          <div className="purchase-status">
            <h2>{statusName(o)}</h2>
            {o.payment === "test" && (
              <p>Stripe test order. No real payment has been taken.</p>
            )}
            {invoice && o.invoiceSeller && (
              <div className="stack">
                {pending && (
                  <p>
                    Download your invoice below and save the private tracking
                    link. Our team will email bank transfer instructions
                    separately. Use <b>{o.id}</b> as your reference. Payment
                    must clear by <b>{orderDate(o.expires, true)}</b>. If you’ve
                    paid, wait for confirmation and do not send a second
                    transfer.
                  </p>
                )}
                {pending && <p>Estimated delivery in {deliveryWindow(o)}.</p>}
                <div className="row wrapitems">
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => downloadInvoice(o)}
                  >
                    Download invoice
                  </button>
                  <a
                    className="under"
                    href={
                      "mailto:" +
                      o.invoiceSeller.email +
                      "?subject=" +
                      encodeURIComponent("Invoice " + o.id)
                    }
                  >
                    Invoice help
                  </a>
                </div>
              </div>
            )}
            {pending && offline && (
              <p>
                No payment has been taken. Your items are reserved until{" "}
                <b>{orderDate(o.expires, true)}</b>. This hold expires
                automatically. Please do not transfer funds.
              </p>
            )}
            {pending &&
              bankTransfer &&
              !invoice &&
              (o.bank && !o.taxPending ? (
                <TransferDetails bank={o.bank} order={o} />
              ) : (
                <p>
                  Bank instructions are unavailable.{" "}
                  <a
                    className="under"
                    href={
                      "/support?topic=" +
                      encodeURIComponent("Transfer for " + o.id)
                    }
                  >
                    Contact support
                  </a>{" "}
                  before transferring any money.
                </p>
              ))}
            {pending &&
              !offline &&
              !bankTransfer &&
              (o.processing ? (
                <p>
                  Stripe is confirming the payment. Please don’t send another
                  payment. Check back here for the result.
                </p>
              ) : (
                <p>
                  {params.canceled === "1"
                    ? "You left checkout before payment was confirmed."
                    : "The payment provider has not confirmed this order yet."}{" "}
                  Refresh the status before trying again.
                </p>
              ))}
            {o.tracking && (
              <p>
                Shipment tracking number <b>{o.tracking}</b>
              </p>
            )}
            {!!o.refund && (
              <p>
                Refunded <b>{money(o.refund)}</b>
              </p>
            )}
            {o.state === "Canceled" && (
              <p>This unpaid order has been canceled and its items released.</p>
            )}
            {o.state === "Failed" && (
              <p>
                Payment failed and the reserved items have been released. No
                further payment will be attempted for this order.{" "}
                <a href="/cart" className="under">
                  Return to cart
                </a>
              </p>
            )}
            {o.state === "Expired" &&
              (bankTransfer ? (
                <p>
                  The transfer deadline has passed. Please do not send money for
                  this order. If you’ve already transferred funds, contact
                  support with your order reference.
                </p>
              ) : (
                <p>
                  We’ve released the items. You can place a new order for items
                  still in stock.
                </p>
              ))}
            {pending && !offline && (
              <div className="row wrapitems">
                {!bankTransfer && !o.processing && (
                  <button
                    type="button"
                    disabled={processing}
                    className="primary"
                    onClick={() => act("resume")}
                  >
                    Resume payment <ArrowRight size={17} />
                  </button>
                )}
                <button
                  type="button"
                  disabled={processing}
                  className="under"
                  onClick={() => refresh((n) => n + 1)}
                >
                  Refresh status
                </button>
              </div>
            )}
          </div>
          {actionsError}
          <OrderReviews key={o.id} order={o} />
          <div className="purchase-share">
            <h3>Keep this order handy</h3>
            <p>
              Save the{" "}
              <a href={path} className="under">
                private tracking link
              </a>{" "}
              to check this order from another device for 30 days. Keep it
              private.
            </p>
            <div className="row wrapitems">
              <button
                type="button"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(
                      window.location.origin + path,
                    );
                    copy(true);
                  } catch {
                    fail(
                      "Use the private tracking link above to open or copy the address.",
                    );
                  }
                }}
              >
                <Link2 size={16} />
                {copied ? "Link copied" : "Copy link"}
              </button>
              <button type="button" onClick={() => window.print()}>
                <Printer size={16} />
                Print order
              </button>
            </div>
          </div>
          <div className="row wrapitems">
            <a href="/account" className="under">
              All orders
            </a>
            <a
              href={"/support?topic=" + encodeURIComponent("Order " + o.id)}
              className="under"
            >
              Contact support
            </a>
            {["Paid", "Shipped", "Delivered", "Partially refunded"].includes(
              o.state,
            ) && (
              <a href="/returns/start" className="under">
                Request a return
              </a>
            )}
            {pending && (offline || invoice) && !confirming && (
              <button
                type="button"
                className="under"
                onClick={() => confirmCancel(true)}
              >
                Cancel order
              </button>
            )}
          </div>
          {pending && (offline || invoice) && confirming && (
            <div className="note stack">
              <b>Cancel this order and release all reserved items?</b>
              {invoice && (
                <p>If you already sent funds, contact customer care instead.</p>
              )}
              <div className="row wrapitems">
                <button
                  id="confirm-cancel"
                  className="secondary"
                  type="button"
                  disabled={processing}
                  onClick={() => act("cancel")}
                >
                  Yes, cancel order
                </button>
                <button
                  className="under"
                  type="button"
                  disabled={processing}
                  onClick={() => confirmCancel(false)}
                >
                  Keep order
                </button>
              </div>
            </div>
          )}
          <a className="arrow" href="/shop">
            Continue shopping <ArrowRight size={17} />
          </a>
        </div>
        <aside className="purchase-summary">
          <h2>Order summary</h2>
          <OrderLines data={o} />
          {!offline && <PaymentSummary name={paymentName(o)} />}
        </aside>
      </div>
    </section>
  );
}
export function Contact({
  supportPage = false,
  mode,
  topic,
  details,
}: {
  mode: string;
  supportPage?: boolean;
  topic?: string;
  details: PublicContact;
}) {
  const custom = mode === "Custom",
    returns = mode === "Return",
    [orders, list] = useState<Summary[]>([]),
    [loading, load] = useState(returns),
    [pending, send] = useState(false),
    [subject, write] = useState(topic?.slice(0, 180) || ""),
    [id, set] = useState(""),
    [answer, done] = useState(""),
    [err, fail] = useState(""),
    [step, next] = useState(0),
    [material, make] = useState("Cowhide"),
    [style, shape] = useState("One piece"),
    [vest, ready] = useState("Standard cut");
  useEffect(() => {
    if (returns)
      ask<History>("history")
        .then((r) =>
          list(
            r.orders.filter((o) =>
              ["Paid", "Delivered", "Shipped", "Partially refunded"].includes(
                o.state,
              ),
            ),
          ),
        )
        .catch((e) => fail(message(e)))
        .finally(() => load(false));
  }, [returns]);
  const config = [material, style, vest].join(" / ");
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    fail("");
    send(true);
    try {
      const t = await ask("ticket", {
        ...fields,
        kind: mode,
        topic: custom ? config : fields.topic,
        body: custom
          ? "Fitting appointment requested. " + fields.body
          : fields.reference
            ? "Order or product reference " +
              fields.reference +
              "\n\n" +
              fields.body
            : fields.body,
      });
      done(t.id);
    } catch (e) {
      fail(message(e));
    } finally {
      send(false);
    }
  }
  return (
    <div className="split contactPage">
      <div className="stack">
        <div className="eyebrow">
          <i />
          Apex Relay / {custom ? "Custom equipment" : "Customer care"}
        </div>
        <h1>
          {custom
            ? "Made to measure"
            : returns
              ? "Start a return"
              : supportPage
                ? "Help & support"
                : "Contact us"}
        </h1>
        <p>
          {custom
            ? "Pick your preferred construction and request a fitting. A quote covers your individual configuration. No deposit or purchase is required."
            : returns
              ? "Select a paid order placed from this browser and describe the item’s condition."
              : supportPage
                ? "Check delivery times, track an order or start a return below. For equipment questions, include the model and size so we can check compatibility."
                : "Need help choosing a helmet, matching a headset to your radio or checking a delivery? Tell us what you’re looking for and include the model or order number if you have it."}
        </p>
        {supportPage && (
          <p>
            For a problem with your equipment, review the{" "}
            <a className="under" href="/warranty">
              warranty information
            </a>{" "}
            before contacting us. For an exchange, check the{" "}
            <a className="under" href="/returns">
              return conditions and deadlines
            </a>
            .
          </p>
        )}
        {custom && (
          <>
            <img
              src={picture(20)}
              width="250"
              alt="White and red motorcycle racing suit"
              title="Motorcycle racing suit fitting"
            />
            <p>
              Fitting follows the quote. Review the design before production.
              Request changes before production starts. Confirm fit remedies and
              delivery timing with the fitter before approval. An air vest is
              always separate.
            </p>
          </>
        )}
        {!custom && (
          <>
            <ContactDetails details={details} />
            <div className="contactShortcuts">
              <a href="/orders/track">
                <Truck />
                Track an order
                <ArrowRight />
              </a>
              {returns ? (
                <a href="/returns">
                  <ArrowLeft />
                  Read the return policy
                  <ArrowRight />
                </a>
              ) : (
                <a href="/returns/start">
                  <ArrowLeft />
                  Start a return
                  <ArrowRight />
                </a>
              )}
              <a href="/shipping">
                <Clock3 />
                Delivery times & rates
                <ArrowRight />
              </a>
              <a href="/fit-guides">
                <Ruler />
                Sizing & fit guides
                <ArrowRight />
              </a>
            </div>
          </>
        )}
        <p className="note">
          Follow the status of your request in{" "}
          <a className="under" href="/account">
            Your orders
          </a>{" "}
          on this browser. Leave out payment details and private measurements.
        </p>
      </div>
      {answer ? (
        <div className="box stack" role="status">
          <CheckCircle2 />
          <h2>Request saved</h2>
          <p>Reference {answer}</p>
          <a className="under" href="/account">
            View requests
          </a>
        </div>
      ) : returns && !orders.length ? (
        <div className="box stack" role="status">
          {loading ? (
            <p>Checking orders in this browser…</p>
          ) : (
            <>
              <h2>Can’t find your order?</h2>
              <p>
                {err || "There are no eligible orders in this browser."} You can
                still request a return. Include the checkout email, order
                number, item and condition so we can look it up.
              </p>
              <a href="/contact?topic=Return%20request" className="primary">
                Contact us about a return <ArrowRight size={18} />
              </a>
            </>
          )}
        </div>
      ) : (
        <form className="box stack" onSubmit={submit}>
          {!custom && <h2>{returns ? "Return details" : "Send a message"}</h2>}
          {!custom && !returns && (
            <div className="suggestions" aria-label="Suggested subjects">
              {[
                "Product fit",
                "Order status",
                "Delivery",
                "Return request",
                "Product fault",
              ].map((name) => (
                <button
                  type="button"
                  aria-pressed={name === subject}
                  key={name}
                  onClick={() => write(name)}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
          {custom && (
            <>
              <h3>
                {
                  [
                    "1 / Suit material",
                    "2 / Construction",
                    "3 / Vest allowance",
                    "4 / Fitting request",
                  ][step]
                }
              </h3>
              {step === 0 && (
                <select
                  aria-label="Material"
                  value={material}
                  onChange={(e) => make(e.target.value)}
                >
                  <option>Cowhide</option>
                  <option>Kangaroo leather</option>
                </select>
              )}
              {step === 1 && (
                <select
                  aria-label="Style"
                  value={style}
                  onChange={(e) => shape(e.target.value)}
                >
                  <option>One piece</option>
                  <option>Two piece</option>
                </select>
              )}
              {step === 2 && (
                <select
                  aria-label="Vest"
                  value={vest}
                  onChange={(e) => ready(e.target.value)}
                >
                  <option>Standard cut</option>
                  <option>Vest-ready cut</option>
                </select>
              )}
              <p>{config}</p>
              <div className="row">
                {step > 0 && (
                  <button type="button" onClick={() => next(step - 1)}>
                    Back
                  </button>
                )}
                {step < 3 && (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => next(step + 1)}
                  >
                    Continue <ArrowRight />
                  </button>
                )}
              </div>
            </>
          )}
          {(!custom || step === 3) && (
            <>
              {returns && (
                <>
                  <label>
                    Order
                    <select
                      name="order"
                      required
                      value={id}
                      onChange={(e) => set(e.target.value)}
                    >
                      <option value="">Select order</option>
                      {orders.map((o) => (
                        <option key={o.id}>{o.id}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Item
                    <select name="sku" required>
                      {orders
                        .find((o) => o.id === id)
                        ?.lines.map((l, i) => (
                          <option key={i} value={l.id}>
                            {l.name} · {l.size}
                          </option>
                        ))}
                    </select>
                  </label>
                </>
              )}
              <label>
                Email
                <input
                  type="email"
                  autoComplete="email"
                  name="email"
                  required
                />
              </label>
              {!custom && !returns && (
                <label>
                  Order number or product model (optional)
                  <input name="reference" maxLength={125} />
                </label>
              )}
              {!custom && (
                <label>
                  {returns ? "Reason and condition" : "Subject"}
                  <input
                    name="topic"
                    required
                    minLength={2}
                    maxLength={180}
                    value={subject}
                    onChange={(e) => write(e.target.value)}
                  />
                </label>
              )}
              <label>
                {custom
                  ? "Preferred appointment time"
                  : returns
                    ? "Describe the issue and preferred remedy"
                    : "How can we help?"}
                <textarea
                  name="body"
                  required
                  minLength={4}
                  rows={5}
                  maxLength={2600}
                />
              </label>
              <button className="primary" disabled={pending}>
                {pending
                  ? "Sending…"
                  : custom
                    ? "Request a quote"
                    : returns
                      ? "Request return"
                      : "Send request"}{" "}
                <ArrowRight />
              </button>
            </>
          )}
          {err && (
            <p role="alert" className="error">
              {err}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
