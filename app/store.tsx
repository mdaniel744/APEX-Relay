"use client";
import { useMemo, useState } from "react";
import {
  Search,
  ArrowRight,
  ChevronRight,
  ShoppingBag,
  Menu,
  UserRound,
  Truck,
  Headphones,
  ArrowUpRight,
  Ruler,
  Layers,
  ArrowLeftRight,
  X,
} from "lucide-react";
import {
  offerImage,
  offerRange,
  matchingOffer,
  slides as originals,
  pathFor,
  activePrice,
  stock,
  money,
  searchOffer,
  Product,
  Slide,
  group,
} from "../lib/catalog";
import { productContent } from "../lib/product-content";
import { Navigation } from "./navigation";
import { ContactDetails } from "./contact-details";
import type { PublicContact } from "../lib/business";
import { MessagesSquare } from "lucide-react";
import { Highlights } from "./highlights";
import { useStore } from "./bag";
import { remaining } from "../lib/cart";
import { matchingBrands } from "../lib/brands";
import { FeaturedBrands } from "./brand-guide";
import { HelmetFinder, hasHelmets } from "./helmet-finder";
import { type GearCard, requestPath, matchesRequest } from "../lib/sourcing";
import { RequestShelf } from "./gear";
import { Rating } from "./reviews";
import { sizeLabel } from "../lib/size-options";
const categories: [string, string][] = [
  ["Helmets", "helmets"],
  ["Racing suits", "driver-gear/suits"],
  ["Gloves", "driver-gear/gloves"],
  ["Shoes", "driver-gear/shoes"],
  ["Communications", "communications"],
  ["Safety gear", "vehicle-safety"],
];

const showcaseCategories: Record<string, string[]> = {
  Featured: [
    "helmets/auto/full-face",
    "driver-gear/gloves",
    "motorcycle/suits",
    "communications/crew",
    "driver-gear/suits",
    "karting/shoes",
    "vehicle-safety/harnesses",
    "motorcycle/helmets",
  ],
  helmets: [
    "helmets/auto/full-face",
    "helmets/karting",
    "helmets/auto/open-face",
    "helmets/auto/full-face",
  ],
  communications: [
    "communications/radios",
    "communications/crew",
    "communications/car",
    "communications/helmet-kits",
  ],
  "vehicle-safety": [
    "vehicle-safety/seats",
    "vehicle-safety/restraints",
    "vehicle-safety/harnesses",
    "vehicle-safety/seats",
  ],
  Karting: [
    "helmets/karting",
    "karting/suits",
    "karting/gloves",
    "karting/shoes",
  ],
  Motorcycle: ["motorcycle/helmets", "motorcycle/suits", "motorcycle/gloves"],
};
const coverTypes: Record<string, string> = {
  helmets: "helmets/auto/full-face",
  "driver-gear": "driver-gear/suits",
  motorcycle: "motorcycle/suits",
  communications: "communications/crew",
  "vehicle-safety": "vehicle-safety/seats",
  karting: "karting/suits",
};

function useDisplayOrder(all: Product[]) {
  return useMemo(() => {
    const rank = (p: Product) =>
      (p.sourceModel ? 0 : 2) + (stock(p, all) > 0 ? 0 : 1);
    return [...all].sort((a, b) => rank(a) - rank(b));
  }, [all]);
}

function Cover({ products, route }: { products: Product[]; route: string }) {
  const p =
    products.find(
      (item) =>
        item.sourceModel &&
        item.cat === coverTypes[route] &&
        stock(item, products) > 0,
    ) ?? products.find((item) => group(item, route));
  if (!p) return null;
  const content = productContent(p);
  return (
    <img
      src={offerImage(p)}
      alt={content.imageAlt}
      title={content.imageTitle}
    />
  );
}

function showcase(
  products: Product[],
  tab: string,
  exclude: Product[] = [],
  count = 8,
) {
  const route =
    tab === "Featured"
      ? "shop"
      : tab === "On sale"
        ? "sale"
        : tab.toLowerCase();
  const pool = products.filter((p) => group(p, route) && !exclude.includes(p));
  const ready = pool.filter((p) => p.sourceModel && stock(p, products) > 0);
  const picks = new Set<Product>();
  for (const cat of showcaseCategories[tab] ?? []) {
    const product = ready.find((p) => p.cat === cat && !picks.has(p));
    if (product) picks.add(product);
  }
  const selection = [...new Set([...picks, ...pool])].slice(0, count);
  return route === "sale"
    ? selection.map((p) => matchingOffer(p, (v) => !!v.was)!)
    : selection;
}
export function Logo() {
  return (
    <a href="/" className="brand" aria-label="Apex Relay home">
      <img src="/icon.svg" alt="" />
      <span>
        APEX<span>RELAY</span>
      </span>
    </a>
  );
}
export function Header({
  route,
  gear = [],
}: {
  route: string;
  gear?: GearCard[];
}) {
  const { cart, requestCount, open, all, holdsOnly } = useStore(),
    [mobile, toggle] = useState(false),
    [q, type] = useState(""),
    [focus, f] = useState(false);
  const brandMatches =
    q.trim().length >= 2 ? matchingBrands(q).slice(0, 3) : [];
  const products = useDisplayOrder(all);
  const matches = q.trim()
    ? products.flatMap((p) => searchOffer(p, q) ?? []).slice(0, 5)
    : [];
  const count = cart.reduce((a, l) => a + l.qty, requestCount);
  const requests =
    q.trim().length > 1
      ? gear.filter((item) => matchesRequest(item, q)).slice(0, 3)
      : [];
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape") f(false);
      }}
    >
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="utility">
        <div className="wrap row spread">
          <a href="/shipping">
            <Truck size={15} /> Free ground shipping on eligible orders $300+
          </a>
          <div className="row">
            <span>United States · USD</span>
            <a href="/orders/track">Track order</a>
            <a href="/support">Help & support</a>
          </div>
        </div>
      </div>
      <div className="mast wrap">
        <button
          aria-label="Open menu"
          aria-haspopup="dialog"
          aria-expanded={mobile}
          className="mobile icon"
          onClick={() => toggle(true)}
        >
          <Menu />
        </button>
        <Logo />
        <form
          className="search"
          action="/search"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) f(false);
          }}
        >
          <button aria-label="Search">
            <Search size={21} />
          </button>
          <input
            aria-label="Search equipment"
            name="q"
            placeholder="Search gear, models or part numbers"
            value={q}
            onFocus={() => f(true)}
            autoComplete="off"
            onChange={(e) => {
              type(e.target.value);
              f(true);
            }}
          />
          {q && (
            <button type="button" aria-label="Clear" onClick={() => type("")}>
              <X size={16} />
            </button>
          )}
          {focus && !q.trim() && all.length > 0 && (
            <div className="suggest quick-search">
              <b>Shop by category</b>
              <a href="/motorcycle/jackets">
                Motorcycle jackets
                <ChevronRight size={16} />
              </a>
              <a href="/motorcycle/helmet-styles">
                Motorcycle helmets
                <ChevronRight size={16} />
              </a>
              {categories
                .filter(([, route]) => all.some((p) => group(p, route)))
                .map(([name, route]) => (
                  <a key={route} href={"/" + route}>
                    {name}
                    <ChevronRight size={16} />
                  </a>
                ))}
              {hasHelmets(all) && (
                <a href="/#helmet-finder">
                  <Ruler size={17} /> Helmet finder
                </a>
              )}
            </div>
          )}
          {q.trim() && focus && (
            <div className="suggest">
              {matches.map((p) => (
                <a key={p.slug} href={pathFor(p, p.selectedSku)}>
                  <img
                    src={offerImage(p)}
                    alt={productContent(p).imageAlt}
                    title={productContent(p).imageTitle}
                  />
                  <span>
                    {p.name
                      .toLowerCase()
                      .startsWith(p.brand.toLowerCase() + " ")
                      ? p.name
                      : p.brand + " " + p.name}
                    <small className="search-stock">
                      {stock(p, all) > 0
                        ? holdsOnly
                          ? "Available to reserve"
                          : "In stock"
                        : "Sold out"}
                    </small>
                  </span>
                  <b>
                    {offerRange(p) && "From "}
                    {money(activePrice(p))}
                  </b>
                </a>
              ))}
              {requests.map((item) => (
                <a key={item.slug} href={requestPath(item)}>
                  {item.photos[0] && (
                    <img
                      src={item.photos[0].url}
                      referrerPolicy="no-referrer"
                      alt=""
                      onError={(e) =>
                        (e.currentTarget.style.visibility = "hidden")
                      }
                    />
                  )}
                  <span>
                    {item.brand} {item.model}
                    <small className="search-stock">By inquiry</small>
                  </span>
                  <b>Est. {money(item.priceCents)}</b>
                </a>
              ))}
              {brandMatches.map((b) => (
                <a key={b.slug} href={"/brands/" + b.slug}>
                  {b.logo && (
                    <img alt="" src={b.logo} className="suggestLogo" />
                  )}
                  <span>{b.name}</span>
                  <small>
                    {all.some((p) => group(p, "brands/" + b.slug))
                      ? "Shop brand"
                      : "Brand guide"}
                  </small>
                </a>
              ))}
              <button>
                {matches.length ? "See all results" : "Search all equipment"}{" "}
                <ArrowRight size={17} />
              </button>
            </div>
          )}
        </form>
        <div className="actions">
          <a href="/account" aria-label="Account">
            <UserRound />
            <span>Account</span>
          </a>
          <button
            onClick={open}
            aria-label={`Shopping cart, ${count} ${count === 1 ? "item" : "items"}`}
          >
            <ShoppingBag />
            <span>Cart</span>
            <b>{count}</b>
          </button>
        </div>
      </div>
      <Navigation
        route={route}
        products={products}
        mobile={mobile}
        toggle={toggle}
        count={count}
        onOpen={() => f(false)}
      />
    </header>
  );
}
export function Card({
  p,
  compare = false,
}: {
  p: Product;
  compare?: boolean;
}) {
  const {
      all,
      add,
      pick,
      compare: picks,
      cart,
      open,
      ready,
      holdsOnly,
    } = useStore(),
    available = stock(p, all) > 0,
    single = p.variants.length === 1 && !p.components && available,
    atLimit = single && remaining(cart, p.variants[0]) === 0,
    sale = (p.was || 0) > activePrice(p),
    content = productContent(p);
  const availableSizes = Array.from(
    new Set(
      p.variants
        .filter((v) => v.stock > 0 && v.size !== "One")
        .map((v) => sizeLabel(p, v.size)),
    ),
  );
  const optionLabel =
    p.cat.startsWith("communications/") ||
    p.cat === "vehicle-safety/harnesses" ||
    p.cat === "helmets/visors"
      ? "options"
      : "sizes";
  const availability =
    availableSizes.length > 1
      ? `${availableSizes.length} ${optionLabel} ${holdsOnly ? "to reserve" : "in stock"}`
      : [
          holdsOnly ? "Available to reserve" : "In stock",
          ...availableSizes,
        ].join(" · ");
  return (
    <article className="productcard">
      <a href={pathFor(p, p.selectedSku)} title={content.title}>
        <div className="photo">
          {(!available || sale) && (
            <span className="tag">{available ? "Sale" : "Sold out"}</span>
          )}
          <img
            loading="lazy"
            src={offerImage(p)}
            alt={content.imageAlt}
            title={content.imageTitle}
          />
        </div>
        <small>{p.brand}</small>
        <h3>{p.name}</h3>
        <Rating rating={p.rating} />
        {(p.color || p.fit) && (
          <div className="muted">
            {[p.color, p.fit].filter(Boolean).join(" · ")}
          </div>
        )}
        <div className="price">
          {offerRange(p) && "From "}
          {money(activePrice(p))} {sale && <del>{money(p.was!)}</del>}
        </div>
        {available && !p.components && (
          <div className="card-availability">{availability}</div>
        )}
      </a>
      <div className={"row spread cardfoot" + (compare ? "" : " direct")}>
        {compare && (
          <button
            onClick={() => pick(p.slug)}
            aria-pressed={picks.includes(p.slug)}
          >
            <ArrowLeftRight size={15} />
            {picks.includes(p.slug) ? "Added" : "Compare"}
          </button>
        )}
        {single ? (
          <button
            className="strong"
            disabled={!ready}
            onClick={
              atLimit ? open : () => add([{ id: p.variants[0].id, qty: 1 }])
            }
          >
            {atLimit ? "View cart" : "Add to cart"}
          </button>
        ) : (
          <a href={pathFor(p, p.selectedSku)}>
            {available
              ? p.components
                ? "Build set"
                : p.sourceModel
                  ? "Select options"
                  : "Select size"
              : "View details"}{" "}
            <ChevronRight size={15} />
          </a>
        )}
      </div>
    </article>
  );
}
function DepartmentShelf({
  route,
  title,
  items,
  description,
}: {
  route: string;
  title: string;
  items: Product[];
  description: string;
}) {
  if (!items.length) return null;
  return (
    <section className="wrap section departmentShelf">
      <div className="row spread blockTitle">
        <div>
          <h2>{title}</h2>
          <p>{description}</p>
        </div>
        <a href={"/" + route} className="arrow">
          View collection <ArrowRight size={18} />
        </a>
      </div>
      <div className="grid">
        {items.map((p) => (
          <Card key={p.slug} p={p} />
        ))}
      </div>
    </section>
  );
}

function ShoppingGuides() {
  const topics = [
    [
      "Helmet fit",
      "Measure around the widest part of your head, just above your eyebrows. Compare that number with the size chart for the exact model.",
      "helmet-fit",
    ],
    [
      "Driver sizing",
      "Check more than chest and waist. Sit in your driving position and check your reach, sleeve length and cuff overlap.",
      "driver-sizing",
    ],
    [
      "Radio connections",
      "List the radio, headset and helmet kit you own. Match their connector types and wiring before choosing a cable.",
      "radio-connections",
    ],
    [
      "Seat fit",
      "Check the shell width against the space in your car. Review mounting points and belt paths with your installer.",
      "seat-fit",
    ],
  ];
  return (
    <section className="guideRail">
      <div className="wrap">
        <div className="row spread blockTitle">
          <h2>Before you buy</h2>
          <a className="arrow" href="/fit-guides">
            All fit guides <ArrowRight size={18} />
          </a>
        </div>
        <div>
          {topics.map(([title, desc, guide]) => (
            <a href={"/guides/" + guide} key={guide}>
              <h3>{title}</h3>
              <p>{desc}</p>
              <span className="arrow">
                Read guide <ArrowRight size={16} />
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
export function CatalogNotice({
  unavailable,
  home = false,
}: {
  unavailable: boolean;
  home?: boolean;
}) {
  const Title = home ? "h2" : "h1";
  return (
    <section className="wrap section stack" data-product-catalog="empty">
      <Title>
        {unavailable
          ? "We couldn’t load the shop"
          : "Equipment listings are coming soon"}
      </Title>
      <p>
        {unavailable
          ? "Please try again in a moment. You can still track an order or contact our team."
          : "Looking for a particular model or size? Send us the details and we’ll help you check availability."}
      </p>
      <div className="row wrapitems">
        {unavailable && (
          <a className="secondary" href="/shop">
            Try again
          </a>
        )}
        <a className="primary" href="/contact">
          Contact us
        </a>
        <a
          className="arrow"
          href={unavailable ? "/orders/track" : "/fit-guides"}
        >
          {unavailable ? "Track an order" : "Browse fit guides"}{" "}
          <ArrowRight size={16} />
        </a>
      </div>
    </section>
  );
}
export function Home({
  slides,
  gear = [],
  unavailable = false,
}: {
  slides: Slide[];
  gear?: GearCard[];
  unavailable?: boolean;
}) {
  const { all } = useStore(),
    [tab, change] = useState("Featured");
  const products = useDisplayOrder(all);
  if (!all.length)
    return (
      <>
        <Highlights
          slides={[
            {
              ...originals[0],
              title: "Find your helmet size",
              tag: "Helmet fit",
              copy: "Learn where to measure and what to check before choosing a helmet.",
              cta: "Read the fit guide",
              href: "/guides/helmet-fit",
            },
            {
              ...originals[1],
              title: "Connect driver and crew",
              copy: "Check your radio, helmet and headset connections before race day.",
              cta: "Check compatibility",
              href: "/guides/radio-connections",
            },
            {
              ...originals[2],
              title: "A suit made to measure",
              copy: "Tell us how you ride and what you need from a custom motorcycle suit.",
              cta: "Ask about custom suits",
              href: "/motorcycle/custom",
            },
          ]}
        />
        <div className="brandBand">
          <div className="wrap">
            <FeaturedBrands />
          </div>
        </div>
        <CatalogNotice unavailable={unavailable} home />
        <ShoppingGuides />
      </>
    );
  if (!slides.length)
    slides = [
      {
        ...originals[0],
        title: "Racing equipment",
        tag: "Apex Relay",
        copy: "Explore gear for your next track day.",
        cta: "Shop equipment",
        href: "/shop",
      },
    ];
  const current =
    tab === "Featured" ||
    products.some((p) =>
      group(p, tab === "On sale" ? "sale" : tab.toLowerCase()),
    )
      ? tab
      : "Featured";
  const list = showcase(products, current);
  const shopTab =
    current === "Featured"
      ? "shop"
      : current === "On sale"
        ? "sale"
        : current.toLowerCase();
  const shelf = (route: string) => showcase(products, route, list, 4);
  return (
    <>
      <Highlights slides={slides} />
      <div className="brandBand">
        <div className="wrap">
          <FeaturedBrands />
        </div>
      </div>
      <HelmetFinder products={all} />
      <RequestShelf gear={gear} home />
      <section className="wrap section homeShowcase">
        <div className="row spread blockTitle">
          <h2>Track essentials</h2>
          <div className="tabs">
            {["Featured", "Karting", "Motorcycle", "On sale"]
              .filter(
                (t) =>
                  t === "Featured" ||
                  all.some((p) =>
                    group(p, t === "On sale" ? "sale" : t.toLowerCase()),
                  ),
              )
              .map((t) => (
                <button
                  key={t}
                  aria-pressed={current === t}
                  onClick={() => change(t)}
                >
                  {t}
                </button>
              ))}
          </div>
        </div>
        <div className="grid" key={tab}>
          {list.map((p) => (
            <Card key={p.slug} p={p} />
          ))}
        </div>
        <div className="shopMore">
          <a className="secondary" href={"/" + shopTab}>
            {current === "Featured"
              ? "Shop all equipment"
              : current === "On sale"
                ? "Shop all sale items"
                : "Shop all " + current.toLowerCase() + " gear"}
            <ArrowRight size={17} />
          </a>
        </div>
      </section>
      <section
        className="wrap categoryblock"
        data-product-catalog="racing-2026"
      >
        <div className="row spread blockTitle">
          <h2>Shop by category</h2>
          <a className="arrow" href="/shop">
            Shop all <ArrowRight size={18} />
          </a>
        </div>
        <div className="categories">
          {categories
            .filter(([, k]) => all.some((p) => group(p, k)))
            .map(([label, k]) => (
              <a key={k} href={"/" + k}>
                <div className="photo">
                  <Cover products={products} route={k} />
                </div>
                <div>
                  <span>
                    {label}
                    <small>{all.filter((p) => group(p, k)).length} items</small>
                  </span>
                  <ArrowUpRight size={17} />
                </div>
              </a>
            ))}
        </div>
      </section>

      <DepartmentShelf
        route="helmets"
        title="Racing helmets"
        items={shelf("helmets")}
        description="Compare full-face, open-face and karting helmets by model and size."
      />
      <section className="wrap stories">
        {slides.slice(1).map((s) => (
          <a key={s.href} href={s.href}>
            <img loading="lazy" src={s.image} alt={s.alt} title={s.title} />
            <div>
              <small>{s.tag}</small>
              <h2>{s.cta}</h2>
              <ArrowRight />
            </div>
          </a>
        ))}
      </section>
      <DepartmentShelf
        route="communications"
        title="Pit to cockpit"
        items={shelf("communications")}
        description="Build your radio setup with headsets, in-car wiring and helmet audio."
      />
      <DepartmentShelf
        route="vehicle-safety"
        title="Inside the car"
        items={shelf("vehicle-safety")}
        description="Explore seats, harnesses and head and neck restraints for your cockpit."
      />
      <ShoppingGuides />
      <section className="wrap triptych">
        {[
          [Ruler, "Check your size", "Find a fit guide", "fit-guides"],
          [Layers, "Find your brand", "Browse the directory", "brands"],
          [Headphones, "Talk to the team", "Get equipment help", "support"],
        ].map(([Icon, t, u, k]) => (
          <a key={String(k)} href={"/" + k}>
            <Icon />
            <span>
              <b>{String(t)}</b>
              <small>{String(u)} →</small>
            </span>
          </a>
        ))}
      </section>
    </>
  );
}
export function Footer({ details }: { details: PublicContact }) {
  const { all } = useStore();
  return (
    <footer className="careFooter">
      <div className="wrap footergrid">
        <div>
          <Logo />
          <ContactDetails details={details} />
          <p>Motorsport equipment for drivers, riders and pit crews.</p>
          <a className="footerContact" href="/contact">
            <MessagesSquare size={18} /> Contact customer care
          </a>
          <a href="/account">View orders & support requests</a>
        </div>
        {Object.entries({
          Equipment: {
            "All equipment": "shop",
            "Motorcycle jackets": "motorcycle/jackets",
            "Motorcycle helmets": "motorcycle/helmet-styles",
            "Helmet finder": hasHelmets(all) ? "#helmet-finder" : "helmets",
            "Build a radio kit": "communications/kit-builder",
            Brands: "brands",
            "Custom orders": "special-orders",
          },
          "Customer care": {
            "Contact us": "contact",
            "Track order": "orders/track",
            "Shipping & delivery": "shipping",
            "Returns & refunds": "returns",
            "Start a return": "returns/start",
            Payments: "payments",
            Warranty: "warranty",
          },
          "Apex Relay": {
            "About us": "about",
            Guides: "fit-guides",
            "Help & support": "support",
            "Shopping cart": "cart",
          },
        }).map(([key, items]) => (
          <div key={key}>
            <b>{key}</b>
            {Object.entries(items)
              .filter(([, href]) =>
                href === "helmets"
                  ? all.some((p) => group(p, "helmets"))
                  : href === "communications/kit-builder"
                    ? all.some((p) => group(p, "communications"))
                    : true,
              )
              .map(([title, href]) => (
                <a key={href} href={"/" + href}>
                  {title}
                </a>
              ))}
          </div>
        ))}
      </div>
      <div className="wrap base">
        <span>© Apex Relay · US / USD</span>
        <nav aria-label="Store policies" className="footerPolicies">
          <a href="/terms">Terms of sale</a>
          <a href="/privacy">Privacy policy</a>
          <a href="/accessibility">Accessibility</a>
        </nav>
      </div>
    </footer>
  );
}
