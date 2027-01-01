import { ArrowRight, ChevronRight, Truck, Package, Timer } from "lucide-react";
import { money, titleFor } from "../lib/catalog";
import { salesTaxRates } from "../lib/payments";
import {
  delivery,
  deliveryDays,
  freeGroundMinimum,
  deliveryArea,
  deliveryRegions,
  states,
} from "../lib/commerce";
import { policies } from "../lib/info";
import { ContactDetails } from "./contact-details";
import type { PublicContact } from "../lib/business";
import {
  customerCheckout,
  paymentOptions,
  holdsOnly,
} from "../lib/payment-options";

function Rates() {
  const options = [
    [
      "Ground",
      Truck,
      delivery(0, false, false),
      "Free on orders of " +
        money(freeGroundMinimum).replace(".00", "") +
        " or more before tax, excluding freight.",
    ],
    [
      "Express",
      Timer,
      delivery(0, false, true),
      "Optional for parcel orders, including orders that qualify for free ground.",
    ],
    [
      "Freight",
      Package,
      delivery(0, true, false),
      "One charge per order containing a racing seat. Street address required.",
    ],
  ] as const;
  return (
    <section
      className="rates"
      aria-label="Shipping rates and estimated delivery"
    >
      {options.map(([name, Icon, price, note]) => (
        <div key={name}>
          <h2>
            <Icon size={20} />
            {name}
          </h2>
          <strong>{money(price)}</strong>
          <b>{deliveryDays[name]} business days</b>
          <p>{note}</p>
        </div>
      ))}
    </section>
  );
}

const actions: Record<string, [string, string, string, string]> = {
  about: ["Shop equipment", "/shop", "Explore brands", "/brands"],
  shipping: [
    "Track an order",
    "/orders/track",
    "Ask about delivery",
    "/contact?topic=Delivery",
  ],
  returns: [
    "Start a return",
    "/returns/start",
    "Report a problem",
    "/contact?topic=Damaged%20or%20incorrect%20item",
  ],
  payments: [
    "Your orders",
    "/account",
    "Payment help",
    "/contact?topic=Payment",
  ],
  warranty: [
    "Report a fault",
    "/contact?topic=Product%20fault",
    "Returns & refunds",
    "/returns",
  ],
};
const links = [
  "contact",
  "shipping",
  "returns",
  "payments",
  "warranty",
  "about",
  "terms",
  "privacy",
  "accessibility",
];
function currentPayments() {
  if (holdsOnly())
    return "You can reserve available equipment free of charge for 24 hours. Online purchases are temporarily unavailable.\n\nReservations\nA reservation does not complete a purchase. We release the items automatically when it expires. Please do not send money. Contact customer care if you need help.";
  const methods = paymentOptions();
  const list = [
    methods.bank === "invoice" &&
      "Bank transfer by invoice\nPlace your order in US dollars and download the invoice on the confirmation page. Our team will send transfer instructions separately to your checkout email. Include your order number as the reference. Payment must clear within five days. Check the deadline on your order and contact us if you have a question before transferring funds.",
    methods.bank === "live" &&
      "Bank transfer\nUse the account details on your private order confirmation page. Include your order number as the reference. Payment must clear before the deadline on your order.",
    methods.card === "live" &&
      "Credit or debit card\nAfter order review, continue to the secure payment page to complete your purchase.",
    methods.crypto === "live" &&
      "Cryptocurrency\nUse the secure payment provider’s page and check the currency, amount and network before paying.",
  ].filter(Boolean);
  if (!list.length)
    return "Online ordering is temporarily unavailable. Contact customer care about existing orders or product availability. Do not send funds.";
  return [
    "Check your final total in US dollars, including shipping and applicable tax, before placing your order.",
    ...list,
    ...policies.payments.split("\n\n").slice(1),
  ].join("\n\n");
}
export function CarePage({
  k,
  override,
  contact,
}: {
  k: string;
  override?: string;
  contact: PublicContact;
}) {
  const about = k === "about";
  const methods = paymentOptions();
  const regions = deliveryRegions(methods, salesTaxRates());
  const title = titleFor(k);
  const custom =
    k === "payments" && customerCheckout()
      ? currentPayments()
      : override?.trim();
  const [intro, ...blocks] = (custom || policies[k]).split(/\r?\n\s*\n/);
  const [primary, url, secondary, link] = actions[k] || [
    "Contact us",
    "/contact?topic=" + encodeURIComponent(title),
    "Your requests",
    "/account",
  ];
  return (
    <article className="carePage">
      <div className={about ? "careIntro aboutBanner" : "careIntro"}>
        {about && <img src="/story0.webp" alt="" />}
        <div>
          <div className="eyebrow">
            <i />
            {about ? "Motorsport equipment" : "Customer care"}
          </div>
          <h1>{title}</h1>
          <p>{intro}</p>
          <div className="row wrapitems">
            <a className="primary" href={url}>
              {primary}
              <ArrowRight size={18} />
            </a>
            <a className="under" href={link}>
              {secondary}
            </a>
          </div>
        </div>
      </div>
      <div className="careLayout">
        <div className="careBody">
          {k === "shipping" && (
            <>
              <section className="careText">
                <h2>Delivery area</h2>
                <p>
                  We deliver to {deliveryArea(regions)}.{" "}
                  {regions.length < states.length && (
                    <>
                      For other destinations,{" "}
                      <a className="under" href="/contact?topic=Delivery">
                        ask about shipping
                      </a>{" "}
                      before ordering.
                    </>
                  )}
                </p>
              </section>
              <Rates />
            </>
          )}
          {k === "terms" && methods.bank === "invoice" && (
            <section className="careText">
              <h2>Payment by invoice</h2>
              <p>
                Placing an order confirms a purchase at the displayed total.
                Download your invoice on the confirmation page. We email the
                bank transfer instructions separately. Payment must clear within
                five days. Unpaid orders expire at the deadline shown on the
                invoice. If you have sent payment, contact us before canceling
                or paying again.
              </p>
            </section>
          )}
          {["about", "terms", "privacy", "payments"].includes(k) && (
            <section className="careText">
              <h2>
                {contact.company
                  ? "Seller and customer care"
                  : "Apex Relay customer care"}
              </h2>
              <ContactDetails details={contact} />
              <p>
                For a return, request shipping instructions before mailing an
                item. The return destination can vary by product.
              </p>
            </section>
          )}
          {blocks.map((block, i) => {
            const lines = block.split(/\r?\n/);
            const heading =
              lines.length > 1 && lines[0].length <= 84 ? lines.shift() : null;
            return (
              <section key={i} className="careText">
                {heading && <h2>{heading}</h2>}
                {lines.map((p, j) => (
                  <p key={j}>{p}</p>
                ))}
              </section>
            );
          })}
          <div className="careHelp">
            <h2>
              {about
                ? "What are you gearing up for?"
                : "Still have a question?"}
            </h2>
            <p>
              {about
                ? "Tell us what you drive or ride, the event and the equipment you already own."
                : "For help with a purchase, include your order reference and the item name."}
            </p>
            <a
              href={
                "/contact?topic=" +
                encodeURIComponent(about ? "Choosing equipment" : title)
              }
              className="arrow"
            >
              Contact the team <ArrowRight size={17} />
            </a>
          </div>
        </div>
        <aside>
          {about && (
            <nav aria-label="Equipment guides">
              <h2>Before you buy</h2>
              {[
                "helmet-fit",
                "driver-sizing",
                "seat-fit",
                "radio-connections",
                "motorcycle-fit",
              ].map((name) => (
                <a key={name} href={"/guides/" + name}>
                  {titleFor("guides/" + name)}
                  <ChevronRight />
                </a>
              ))}
            </nav>
          )}
          <nav aria-label="Customer care">
            <h2>Customer care</h2>
            {links.map((name) => (
              <a
                key={name}
                href={"/" + name}
                aria-current={name === k ? "page" : undefined}
              >
                {titleFor(name)}
                <ChevronRight />
              </a>
            ))}
          </nav>
        </aside>
      </div>
    </article>
  );
}
