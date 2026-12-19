"use client";

import { useEffect, useRef, useState } from "react";
import { useMotionRegion } from "./highlights";
import { ArrowRight, ArrowUpRight, Search, X } from "lucide-react";
import {
  brands,
  brandFor,
  brandPath,
  matchingBrands,
  inDepartment,
  type Brand,
} from "../lib/brands";
import {
  nav,
  leaves,
  group,
  activePrice,
  money,
  search as matchesProduct,
} from "../lib/catalog";
import { useStore } from "./bag";

const featured = [
  "alpinestars",
  "bell-racing",
  "omp",
  "fly-racing",
  "simpson",
  "bison",
];

export function BrandMark({ brand }: { brand: Brand }) {
  return (
    <span className="brandMark" data-mark={brand.slug}>
      {brand.logo ? (
        <img
          src={brand.logo}
          alt={brand.name + " logo"}
          title={brand.name}
          loading="lazy"
        />
      ) : (
        <strong>{brand.name}</strong>
      )}
    </span>
  );
}

export function FeaturedBrands() {
  const { all } = useStore();
  const { region, visible, reduced } = useMotionRegion();
  const [hover, hold] = useState(false);
  const [focused, focus] = useState(false);
  const [touching, touch] = useState(false);
  const viewport = useRef<HTMLDivElement>(null);
  const waitUntil = useRef(0);
  const shops = new Set(all.map((p) => brandPath(p.brand)));
  const available = brands.filter((b) => shops.has("brands/" + b.slug));
  const strip = [...new Set([...featured, ...brands.map((b) => b.slug)])]
    .filter((slug) => !available.length || shops.has("brands/" + slug))
    .map((slug) => brandFor("brands/" + slug)!);
  const loops = strip.length > 6;
  const playing =
    loops && visible && !reduced && !hover && !focused && !touching;
  useEffect(() => {
    const el = viewport.current;
    const row = el?.firstElementChild;
    if (!playing || !el || !row) return;
    // Keep the fractional position so scrolling stays at the same speed on high-refresh displays.
    let frame = 0,
      previous = 0,
      fraction = 0;
    let width = row.getBoundingClientRect().width;
    const measure = new ResizeObserver(() => {
      width = row.getBoundingClientRect().width;
    });
    measure.observe(row);
    function advance(now: number) {
      if (el && width && previous && now >= waitUntil.current) {
        const distance =
          Math.min(now - previous, 50) *
            (el.clientWidth < 600 ? 0.038 : 0.052) +
          fraction;
        const next = (el.scrollLeft + distance) % width;
        el.scrollLeft = next;
        fraction = next - el.scrollLeft;
      }
      previous = now;
      frame = requestAnimationFrame(advance);
    }
    frame = requestAnimationFrame(advance);
    return () => {
      cancelAnimationFrame(frame);
      measure.disconnect();
    };
  }, [playing, strip.length]);

  return (
    <section
      ref={region}
      className="featuredBrands"
      aria-labelledby="featured-brands"
    >
      <div className="brandHeading">
        <h2 id="featured-brands">
          {available.length ? "Shop by brand" : "Explore brands"}
        </h2>
        <a href="/brands">
          All {brands.length} brands <ArrowRight size={15} />
        </a>
      </div>
      <div
        className="brandStrip"
        ref={viewport}
        data-playing={playing}
        onMouseEnter={() => {
          if (window.matchMedia("(hover:hover)").matches) hold(true);
        }}
        onMouseLeave={() => hold(false)}
        onTouchStart={() => touch(true)}
        onTouchCancel={() => touch(false)}
        onTouchEnd={() => {
          waitUntil.current = performance.now() + 2200;
          touch(false);
        }}
        onWheel={() => {
          waitUntil.current = performance.now() + 1800;
        }}
        onFocus={(e) => {
          if (e.target.matches(":focus-visible")) {
            focus(true);
            e.target.scrollIntoView({ block: "nearest", inline: "center" });
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) focus(false);
        }}
      >
        {[false, ...(loops ? [true] : [])].map((copy) => (
          <div
            className="brandRun"
            key={String(copy)}
            aria-hidden={copy || undefined}
          >
            {strip.map((b) => (
              <a
                href={"/brands/" + b.slug}
                aria-label={b.name}
                key={b.slug}
                tabIndex={copy ? -1 : undefined}
              >
                <BrandMark brand={b} />
              </a>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function BrandDirectory() {
  const { all } = useStore();
  const [term, search] = useState("");
  const [dept, select] = useState("");
  const shops = new Set(all.map((p) => brandPath(p.brand)));
  const filtered = matchingBrands(term, dept).sort(
    (a, b) =>
      Number(shops.has("brands/" + b.slug)) -
      Number(shops.has("brands/" + a.slug)),
  );
  const other = [...new Set(all.map((p) => p.brand))]
    .filter((name) => !brandFor(brandPath(name)))
    .sort();
  return (
    <div className="brandDirectory">
      <div className="directoryIntro">
        <div>
          <div className="eyebrow">
            <i />
            Shop by brand
          </div>
          <h1>Racing brands</h1>
          <p>Choose a brand to compare models, sizes and prices.</p>
        </div>
        <label className="brandSearch">
          <Search size={19} />
          <input
            aria-label="Find a brand or model"
            type="text"
            placeholder="Find a brand or model"
            value={term}
            onChange={(e) => search(e.target.value)}
            maxLength={100}
          />
          {term && (
            <button aria-label="Clear brand search" onClick={() => search("")}>
              <X size={18} />
            </button>
          )}
        </label>
      </div>
      <div className="guideTools">
        <div
          className="guideFilters"
          role="group"
          aria-label="Filter brands by department"
        >
          {Object.entries({ "": "All brands", ...nav }).map(([key, label]) => (
            <button
              key={key}
              aria-pressed={dept === key}
              onClick={() => select(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <span role="status">
          {filtered.length} {filtered.length === 1 ? "brand" : "brands"}
        </span>
      </div>
      <div className="brandGrid">
        {filtered.map((b) => {
          const departments = Object.keys(nav).filter((d) =>
            b.models.some((m) => inDepartment(m, d)),
          );
          const path = "brands/" + b.slug;
          const products = all.filter((p) => group(p, path));
          const departmentItems = dept
            ? products.filter(
                (p) =>
                  group(p, dept) ||
                  (dept === "helmets" && p.cat === "motorcycle/helmets"),
              )
            : products;
          const items = term.trim()
            ? departmentItems.filter((p) => matchesProduct(p, term))
            : departmentItems;
          const params = new URLSearchParams();
          if (
            items.length &&
            dept &&
            departmentItems.length < products.length
          ) {
            const labels = [
              ...new Set(
                departmentItems.map((p) => leaves[p.cat]).filter(Boolean),
              ),
            ];
            if (labels.length) params.set("Category", labels.join("|"));
          }
          if (items.length && items.length < departmentItems.length)
            params.set("q", term.trim());
          const prices = items.map((p) => activePrice(p));
          return (
            <a
              key={b.slug}
              href={"/" + path + (params.size ? "?" + params : "")}
              aria-label={b.name}
            >
              <BrandMark brand={b} />
              <div>
                <h2>
                  {b.name} <ArrowUpRight size={17} />
                </h2>
                <p>{departments.map((key) => nav[key]).join(" · ")}</p>
                <div className="brandOffers">
                  {items.length ? (
                    <>
                      <span>
                        {items.length}{" "}
                        {items.length === 1 ? "product" : "products"}
                      </span>
                      <strong>
                        {Math.min(...prices) !== Math.max(...prices) && "From "}
                        {money(Math.min(...prices))}
                      </strong>
                    </>
                  ) : (
                    <span>
                      {products.length ? "View collection" : "View brand guide"}
                    </span>
                  )}
                </div>
              </div>
            </a>
          );
        })}
      </div>
      {!filtered.length && (
        <div className="noBrands">
          <h2>No matching brands</h2>
          <p>Try another model name or choose a different department.</p>
          <button
            className="under"
            onClick={() => {
              select("");
              search("");
            }}
          >
            Reset filters
          </button>
        </div>
      )}
      {other.length > 0 && !term && !dept && (
        <div className="matchingGuides">
          <span>Other collections</span>
          {other.map((name) => (
            <a key={name} href={"/" + brandPath(name)}>
              {name}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

const categoryLabel = (category: string) =>
  category === "motorcycle/helmets"
    ? "Off-road motorcycle helmets"
    : category === "communications/car"
      ? "In-car communications"
      : leaves[category];

export function BrandGuide({
  brand,
  stocked,
}: {
  brand: Brand;
  stocked: boolean;
}) {
  const { all } = useStore();
  const listed = new Set(
    all
      .filter((p) => group(p, "brands/" + brand.slug))
      .map((p) => p.sourceModel),
  );
  const models = brand.models.filter((m) => !listed.has(m.name));
  if (!models.length) return null;
  const categories = [...new Set(models.map((m) => m.category))];
  return (
    <section className="brandGuide">
      {!stocked && (
        <div className="brandIntro">
          <BrandMark brand={brand} />
          <div>
            <div className="eyebrow">
              <i />
              Brand guide
            </div>
            <h1>{brand.name}</h1>
            <p>{brand.description}</p>
          </div>
        </div>
      )}
      <div className="guideHeadline">
        <h2>{stocked ? "Other models" : "Model guide"}</h2>
        <p>
          Ask us to confirm current prices, sizes and availability for these
          models.
        </p>
      </div>
      {categories.length > 1 && (
        <nav aria-label="Jump to equipment type" className="guideFilters">
          {categories.map((cat) => (
            <a key={cat} href={"#" + cat.replaceAll("/", "-")}>
              {categoryLabel(cat)}
            </a>
          ))}
        </nav>
      )}
      {categories.map((cat) => {
        const linkable = all.some((p) => group(p, cat));
        return (
          <section
            className="modelGroup"
            key={cat}
            id={cat.replaceAll("/", "-")}
          >
            <div className="groupCaption">
              <h3>{categoryLabel(cat)}</h3>
              {linkable && (
                <a href={"/" + cat} className="arrow">
                  Shop all {categoryLabel(cat).toLowerCase()}{" "}
                  <ArrowRight size={15} />
                </a>
              )}
            </div>
            <ul>
              {models
                .filter((m) => m.category === cat)
                .map((m) => {
                  const fullName = m.name.startsWith(brand.name + " ")
                    ? m.name
                    : brand.name + " " + m.name;
                  return (
                    <li key={m.name}>
                      <div>
                        <h4>{m.name}</h4>
                        <p>{m.detail}</p>
                      </div>
                      <a
                        className="modelAsk"
                        href={
                          "/support?topic=" +
                          encodeURIComponent("Availability for " + fullName)
                        }
                        aria-label={"Ask about " + fullName}
                      >
                        Ask about this model <ArrowUpRight size={16} />
                      </a>
                    </li>
                  );
                })}
            </ul>
          </section>
        );
      })}
      <a href="/brands" className="arrow">
        Explore all brands <ArrowRight size={16} />
      </a>
    </section>
  );
}
