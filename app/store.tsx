"use client";
import { useState, useRef } from "react";
import {
  Search,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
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
  nav,
  leaves,
  picture,
  pathFor,
  activePrice,
  stock,
  money,
  search,
  Product,
  Slide,
  group,
} from "../lib/catalog";
import { productContent } from "../lib/product-content";
import { Modal, useStore } from "./bag";
const categories: [string, string, number][] = [
  ["Helmets", "helmets", 1],
  ["Racing suits", "driver-gear/suits", 2],
  ["Gloves", "driver-gear/gloves", 3],
  ["Shoes", "driver-gear/shoes", 4],
  ["Communications", "communications", 5],
  ["Safety gear", "vehicle-safety", 6],
];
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
export function Header({ route }: { route: string }) {
  const { cart, open, all } = useStore(),
    [menu, set] = useState(""),
    [mobile, toggle] = useState(false),
    [q, type] = useState(""),
    [focus, f] = useState(false);
  const matches = all.filter((p) => search(p, q)).slice(0, 5);
  const deps = Object.entries(nav).filter(([k]) =>
    all.some((p) => group(p, k)),
  );
  const sub = (k: string) =>
    Object.entries(leaves).filter(
      ([key]) =>
        (key.startsWith(k + "/") ||
          (k === "karting" && key === "helmets/karting")) &&
        all.some((p) => group(p, key)),
    );
  function links(k: string) {
    return (
      <>
        <a href={"/" + k}>
          All {nav[k].toLowerCase()} <ArrowUpRight size={15} />
        </a>
        {sub(k).map(([key, n]) => (
          <a key={key} href={"/" + key}>
            {n}
          </a>
        ))}
        {k === "communications" && (
          <a href="/communications/kit-builder">Build a radio kit</a>
        )}
        {k === "motorcycle" && <a href="/motorcycle/custom">Made to measure</a>}
      </>
    );
  }
  const count = cart.reduce((a, l) => a + l.qty, 0);
  return (
    <header
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          set("");
          f(false);
        }
      }}
      onMouseLeave={() => set("")}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) set("");
      }}
    >
      <a className="skip" href="#main">
        Skip to content
      </a>
      <div className="utility">
        <div className="wrap row spread">
          <a href="/shipping">
            <Truck size={15} /> Free US ground shipping on orders $300+*
          </a>
          <div className="row">
            <span>United States · USD</span>
            <a href="/orders/track">Track order</a>
            <a href="/support">Help & support</a>
          </div>
        </div>
      </div>
      <div className="mast wrap" onMouseEnter={() => set("")}>
        <button
          aria-label="Open menu"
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
          {q && focus && (
            <div className="suggest">
              {matches.map((p) => (
                <a key={p.slug} href={pathFor(p)}>
                  <img
                    src={picture(p.photo)}
                    alt={productContent(p).imageAlt}
                    title={productContent(p).imageTitle}
                  />
                  <span>{p.name}</span>
                  <b>{money(activePrice(p))}</b>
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
            aria-label={"Shopping cart, " + count + " items"}
          >
            <ShoppingBag />
            <span>Cart</span>
            <b>{count}</b>
          </button>
        </div>
      </div>
      <div className="nav">
        <nav className="wrap" aria-label="Main navigation">
          {deps.map(([k, label]) => (
            <div
              key={k}
              className={route.split("/")[0] === k ? "active" : ""}
              onMouseEnter={() => set(k)}
              onFocus={(e) => {
                if (
                  e.target.tagName === "A" &&
                  e.target.parentElement === e.currentTarget
                )
                  set("");
              }}
            >
              <a href={"/" + k}>{label}</a>
              <button
                aria-label={"Show " + label}
                aria-expanded={menu === k}
                onClick={() => set(k)}
              >
                <ChevronDown size={14} />
              </button>
              {menu === k && (
                <div className="drop">
                  <div>{links(k)}</div>
                  <img
                    src={picture(all.find((p) => group(p, k))!.photo)}
                    alt={productContent(all.find((p) => group(p, k))!).imageAlt}
                    title={
                      productContent(all.find((p) => group(p, k))!).imageTitle
                    }
                  />
                </div>
              )}
            </div>
          ))}
          {all.some((p) => group(p, "sale")) && (
            <a className="accent" href="/sale" onMouseEnter={() => set("")}>
              Sale
            </a>
          )}
          <a
            className="fitlink"
            href="/fit-guides"
            onMouseEnter={() => set("")}
          >
            <Ruler size={17} /> Fit guides
          </a>
        </nav>
      </div>
      {mobile && (
        <Modal title="Shop equipment" close={() => toggle(false)} side>
          <div className="mobilelist">
            <a href="/shop">Shop all equipment</a>
            {deps.map(([k, label]) => (
              <details key={k}>
                <summary>
                  {label}
                  <ChevronDown size={17} />
                </summary>
                {links(k)}
              </details>
            ))}
            {all.some((p) => group(p, "sale")) && <a href="/sale">Sale</a>}
            <a href="/cart">Shopping cart ({count})</a>
            <a href="/account">My account</a>
            <a href="/fit-guides">Fit guides</a>
            <a href="/orders/track">Track order</a>
            <a href="/support">Support</a>
          </div>
        </Modal>
      )}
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
  const { all, add, pick, compare: picks } = useStore(),
    available = stock(p, all) > 0,
    sale = (p.was || 0) > activePrice(p),
    content = productContent(p);
  return (
    <article className="productcard">
      <a href={pathFor(p)} title={content.title}>
        <div className="photo">
          {(!available || sale) && (
            <span className="tag">{available ? "Sale" : "Sold out"}</span>
          )}
          <img
            loading="lazy"
            src={picture(p.photo)}
            alt={content.imageAlt}
            title={content.imageTitle}
          />
        </div>
        <small>{p.brand}</small>
        <h3>{p.name}</h3>
        <div className="muted">
          {p.color}
          {p.fit ? " · " + p.fit : ""}
        </div>
        <div className="price">
          {money(activePrice(p))} {sale && <del>{money(p.was!)}</del>}
        </div>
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
        {p.variants.length === 1 && !p.components && available ? (
          <button
            className="strong"
            onClick={() => add([{ id: p.variants[0].id, qty: 1 }])}
          >
            Add to cart
          </button>
        ) : (
          <a href={pathFor(p)}>
            {available
              ? p.components
                ? "Build set"
                : "Select size"
              : "View details"}{" "}
            <ChevronRight size={15} />
          </a>
        )}
      </div>
    </article>
  );
}
export function Home({ slides }: { slides: Slide[] }) {
  const { all } = useStore(),
    [i, set] = useState(0),
    touch = useRef([0, 0]),
    s = slides[i],
    [tab, change] = useState("Featured");
  const featured = ["v2-carbon", "grip", "sprint", "shift"];
  const list =
    tab === "Featured"
      ? [
          ...featured
            .map((id) => all.find((p) => p.slug === id))
            .filter((p): p is Product => !!p),
          ...all.filter((p) => !featured.includes(p.slug)),
        ].slice(0, 4)
      : all
          .filter((p) =>
            group(p, tab === "On sale" ? "sale" : tab.toLowerCase()),
          )
          .slice(0, 4);
  const move = (n: number) => set((i + n + slides.length) % slides.length);
  return (
    <>
      <section
        className="hero"
        aria-roledescription="carousel"
        aria-label="Equipment highlights"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
        onTouchStart={(e) =>
          (touch.current = [e.touches[0].clientX, e.touches[0].clientY])
        }
        onTouchEnd={(e) => {
          const t = e.changedTouches[0],
            dx = touch.current[0] - t.clientX;
          if (
            Math.abs(dx) > 55 &&
            Math.abs(dx) > Math.abs(t.clientY - touch.current[1])
          )
            move(Math.sign(dx));
        }}
      >
        <img
          className="backdrop"
          key={s.image}
          src={s.image}
          alt={s.alt}
          title={s.title}
          fetchPriority="high"
        />
        <div className="wrap heroInner">
          <div className="heroText" key={i} aria-live="polite">
            <div className="eyebrow">
              <i />
              {s.tag}
            </div>
            <h1>
              {i === 0 && s.title === "Find a race helmet" ? (
                <>
                  Find a race <br />
                  helmet
                </>
              ) : (
                s.title
              )}
            </h1>
            <p>{s.copy}</p>
            <a className="primary" href={s.href}>
              {s.cta}
              <ArrowRight size={20} />
            </a>
          </div>
          <div className="heroControls row spread">
            <div className="indicators">
              {slides.map((sl, j) => (
                <button
                  key={j}
                  aria-label={sl.title}
                  aria-pressed={i === j}
                  onClick={() => set(j)}
                >
                  <span />
                </button>
              ))}
            </div>
            <div className="row">
              <span className="counter">
                0{i + 1} <em>/</em> 0{slides.length}
              </span>
              <button aria-label="Previous slide" onClick={() => move(-1)}>
                <ChevronLeft />
              </button>
              <button aria-label="Next slide" onClick={() => move(1)}>
                <ChevronRight />
              </button>
            </div>
          </div>
        </div>
      </section>
      <section className="wrap categoryblock">
        <div className="row spread blockTitle">
          <h2>Shop by category</h2>
          <a className="arrow" href="/shop">
            Shop all <ArrowRight size={18} />
          </a>
        </div>
        <div className="categories">
          {categories
            .filter(([, k]) => all.some((p) => group(p, k)))
            .map(([label, k, n]) => (
              <a key={k} href={"/" + k}>
                <div className="photo">
                  <img
                    src={picture(n)}
                    alt={label}
                    title={"Shop " + label.toLowerCase()}
                  />
                </div>
                <div>
                  {label}
                  <ArrowUpRight size={17} />
                </div>
              </a>
            ))}
        </div>
      </section>
      <section className="wrap section">
        <div className="row spread blockTitle">
          <h2>Track essentials</h2>
          <div className="tabs">
            {["Featured", "Karting", "On sale"]
              .filter(
                (t) =>
                  t === "Featured" ||
                  all.some((p) =>
                    group(p, t === "Karting" ? "karting" : "sale"),
                  ),
              )
              .map((t) => (
                <button
                  key={t}
                  aria-pressed={tab === t}
                  onClick={() => change(t)}
                >
                  {t}
                </button>
              ))}
          </div>
        </div>
        <div className="grid">
          {list.map((p) => (
            <Card key={p.slug} p={p} />
          ))}
        </div>
      </section>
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
      <section className="wrap triptych">
        {[
          [Ruler, "Check your size", "Find a fit guide", "fit-guides"],
          [
            Layers,
            "Complete your set",
            "Shop driver bundles",
            "driver-gear/bundles",
          ],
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
export function Footer() {
  return (
    <footer>
      <div className="wrap footergrid">
        <div>
          <Logo />
          <p>Motorsport equipment for drivers, riders and pit crews.</p>
          <a href="/cart">View shopping cart</a>
        </div>
        {Object.entries({
          Equipment: {
            "All equipment": "shop",
            "Helmet finder": "helmets",
            "Build a radio kit": "communications/kit-builder",
            Brands: "brands",
            "Custom orders": "special-orders",
          },
          "Customer care": {
            "Contact us": "contact",
            "Track order": "orders/track",
            Shipping: "shipping",
            "Returns & exchanges": "returns",
            Payments: "payments",
            Warranty: "warranty",
          },
          "Apex Relay": {
            About: "about",
            Guides: "fit-guides",
            Terms: "terms",
            Privacy: "privacy",
            Accessibility: "accessibility",
            "Staff access": "admin",
          },
        }).map(([key, items]) => (
          <div key={key}>
            <b>{key}</b>
            {Object.entries(items).map(([title, href]) => (
              <a key={href} href={"/" + href}>
                {title}
              </a>
            ))}
          </div>
        ))}
      </div>
      <div className="wrap base">
        © Apex Relay &nbsp; · &nbsp; US / USD{" "}
        <span>*Contiguous US ground delivery, excluding freight.</span>
      </div>
    </footer>
  );
}
