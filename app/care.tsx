import { ArrowRight, ChevronRight, Truck, Package, Timer } from "lucide-react";
import { money, titleFor } from "../lib/catalog";
import { delivery, deliveryDays, freeGroundMinimum } from "../lib/commerce";
import { policies } from "../lib/info";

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
export function CarePage({ k, override }: { k: string; override?: string }) {
  const about = k === "about";
  const title = titleFor(k);
  const custom = override?.trim();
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
          {k === "shipping" && <Rates />}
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
