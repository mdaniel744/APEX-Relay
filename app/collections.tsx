"use client";
import { useEffect, useMemo, useState } from "react";
import {
  SlidersHorizontal,
  Search,
  X,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  ChevronLeft,
} from "lucide-react";
import { useStore, Modal } from "./bag";
import { Card } from "./store";
import { BrandMark } from "./brand-guide";
import { matchingBrands, brandFor } from "../lib/brands";
import {
  type Product,
  type Variant,
  leaves,
  searchOffer,
  group,
  nav,
  stock,
  activePrice,
  titleFor,
  money,
  pathFor,
  offerImage,
  bestOffer,
} from "../lib/catalog";
import { productContent } from "../lib/product-content";
import { sizeLabel, sortSizes } from "../lib/size-options";
import { type GearCard, matchesRequest } from "../lib/sourcing";
import { RequestShelf } from "./gear";
import {
  collectionContent,
  collectionGuide,
  relatedCollections,
  PAGE_SIZE,
} from "../lib/collections-content";

type Params = Record<string, string>;
const facets = [
  "Category",
  "Brand",
  "Size",
  "Color",
  "Interface",
  "tag",
] as const;
type Facet = (typeof facets)[number];
const params = new Set<string>([
  ...facets,
  "page",
  "available",
  "onSale",
  "min",
  "max",
  "order",
  "q",
]);
const labelFor = (key: Facet) => (key === "tag" ? "Product tags" : key);
const normalize = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, " ");
const collator = new Intl.Collator("en-US", {
  numeric: true,
  sensitivity: "base",
});
function colors(p: Product, v: Variant) {
  return (v.listing?.color ?? p.color).split(" / ").filter(Boolean);
}
function cents(value?: string) {
  return value?.trim() && Number.isFinite(Number(value))
    ? Math.max(0, Math.round(Number(value) * 100))
    : undefined;
}

function categoryLinks(route: string, all: Product[], collection: Product[]) {
  const helmet = route.startsWith("helmets") || route === "motorcycle/helmets";
  const brand = route.startsWith("brands/");
  const keys =
    route === "shop"
      ? Object.keys(nav)
      : Object.keys(leaves).filter(
          (key) =>
            key !== route &&
            (brand ||
              key.startsWith(route + "/") ||
              (route === "karting" && key === "helmets/karting") ||
              (helmet &&
                (key.startsWith("helmets/") || key === "motorcycle/helmets"))),
        );
  return keys.flatMap((key) => {
    const products = (brand ? collection : all).filter((p) => group(p, key));
    if (!products.length) return [];
    const sample = products.find((p) => stock(p, all) > 0) ?? products[0];
    const label = titleFor(key);
    const href = brand
      ? "/" + route + "?Category=" + encodeURIComponent(label)
      : "/" + key;
    return [{ label, href, image: offerImage(sample), count: products.length }];
  });
}

export function Crumbs({ route, p }: { route: string; p?: Product }) {
  const path = p ? p.cat : route,
    dept = path.split("/")[0],
    parent =
      (Object.hasOwn(nav, dept) ? nav[dept] : "") ||
      (dept === "brands" ? "Brands" : dept === "guides" ? "Fit guides" : "");
  return (
    <nav className="crumbs" aria-label="Breadcrumb">
      <a href="/">Home</a>
      <ChevronRight />
      {path !== dept && parent && (
        <>
          <a href={dept === "guides" ? "/fit-guides" : "/" + dept}>{parent}</a>
          <ChevronRight />
        </>
      )}
      {p ? (
        <>
          <a href={"/" + path}>{titleFor(path)}</a>
          <ChevronRight />
          <span aria-current="page">{p.name}</span>
        </>
      ) : (
        <span aria-current="page">{titleFor(path)}</span>
      )}
    </nav>
  );
}

export function Listing({
  route,
  initial,
  gear = [],
}: {
  route: string;
  initial: Params;
  gear?: GearCard[];
}) {
  const { all, holdsOnly } = useStore();
  const availabilityFilter = holdsOnly
    ? "Available to reserve"
    : "In stock only";
  const [filters, set] = useState<Params>(initial);
  const [drawer, open] = useState(false);
  const [optionSearch, setOptionSearch] = useState<
    Partial<Record<Facet, string>>
  >({});
  const { title, description } = collectionContent(route, all);
  const [guideLabel, guideUrl] = collectionGuide(
    route === "motorcycle/helmets" ? "helmets" : route,
    all,
  );
  const links = relatedCollections(route, all);
  const collection = useMemo(
    () => all.filter((p) => group(p, route)),
    [all, route],
  );
  const categories = useMemo(
    () => categoryLinks(route, all, collection),
    [route, all, collection],
  );
  const hasRatings = collection.some((p) => p.rating?.count);
  const hasSale = route !== "sale" && collection.some((p) => group(p, "sale"));
  const tags = useMemo(
    () => new Map(collection.map((p) => [p.slug, productContent(p).tags])),
    [collection],
  );
  useEffect(() => {
    const back = () =>
      set(Object.fromEntries(new URLSearchParams(location.search)));
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);
  function href(f: Params) {
    const s = new URLSearchParams(
      Object.entries(f).filter(
        ([key, v]) => params.has(key) && v && !(key === "page" && v === "1"),
      ),
    ).toString();
    return "/" + route + (s ? "?" + s : "");
  }
  function change(f: Params) {
    const next = { ...f, page: "" };
    set(next);
    history.replaceState(null, "", href(next));
  }
  const update = (key: string, value: string) =>
    change({ ...filters, [key]: value });
  function clear() {
    setOptionSearch({});
    change({ order: filters.order || "" });
  }
  function clearFilters() {
    setOptionSearch({});
    change({ order: filters.order || "", q: filters.q || "" });
  }
  const selected = (key: Facet) =>
    (filters[key] || "")
      .split("|")
      .map((value) => value.trim())
      .filter(Boolean);
  const checked = (key: Facet, value: string) =>
    selected(key).some((v) => normalize(v) === normalize(value));
  const remove = (key: Facet, value: string) =>
    update(
      key,
      selected(key)
        .filter((v) => normalize(v) !== normalize(value))
        .join("|"),
    );
  const inStock = filters.available === "1" || filters.available === "true";
  const onSale = filters.onSale === "1";
  const min = cents(filters.min);
  const max = cents(filters.max);
  const q = filters.q?.trim() || "";
  const matching = q
    ? collection.flatMap((p) => searchOffer(p, q) ?? [])
    : collection;
  const get: Record<Facet, (p: Product) => string[]> = {
    Category: (p) => [leaves[p.cat]],
    Brand: (p) => [p.brand],
    Size: (p) =>
      p.variants
        .filter((v) => v.size !== "One")
        .map((v) => sizeLabel(p, v.size)),
    Color: (p) => p.variants.flatMap((v) => colors(p, v)),
    Interface: (p) => p.fit.split("+").filter(Boolean),
    tag: (p) => tags.get(p.slug) || [],
  };
  const selectedFilters = facets.flatMap((key) =>
    selected(key).map((value) => ({ key, value })),
  );
  const activeFacets = facets.filter(
    (key) => key !== "Size" && key !== "Color" && selected(key).length,
  );
  const matchSize = !!selected("Size").length;
  const matchColor = !!selected("Color").length;
  // Prices, stock, size and color must all match on the same SKU. Use the
  // same variants for each facet count, ignoring only that facet's selection.
  const pool = matching.flatMap((p) => {
    if (inStock && stock(p, all) <= 0) return [];
    const variants = p.variants.filter((v) => {
      const price = v.price ?? activePrice(p);
      const was = v.listing ? v.was : p.was;
      return (
        (!inStock || v.stock > 0) &&
        (!(onSale || route === "sale") || (was ?? 0) > price) &&
        (min === undefined || price >= min) &&
        (max === undefined || price <= max)
      );
    });
    return variants.length ? [{ p, variants }] : [];
  });
  function matchingVariants(
    { p, variants }: (typeof pool)[number],
    skip?: Facet,
  ) {
    if (
      !activeFacets.every(
        (key) =>
          key === skip ||
          get[key](p).some((value) => checked(key, value)) ||
          (key === "Interface" && checked(key, p.fit)),
      )
    )
      return [];
    return variants.filter(
      (v) =>
        // Keep previously bookmarked, unitless size filters working.
        (!matchSize ||
          skip === "Size" ||
          checked("Size", v.size) ||
          (p.system === "cm" && checked("Size", v.size + " cm")) ||
          checked("Size", sizeLabel(p, v.size))) &&
        (!matchColor ||
          skip === "Color" ||
          colors(p, v).some((c) => checked("Color", c))),
    );
  }
  const filtered = pool.flatMap((item) => {
    const variants = matchingVariants(item);
    if (!variants.length) return [];
    const { p } = item;
    if (!p.selectedSku && !matchSize) return [p];
    const offer = bestOffer(p, variants);
    return !offer.selectedSku && variants.length === 1
      ? [{ ...offer, selectedSku: variants[0].id }]
      : [offer];
  });
  if (filters.order === "low" || filters.order === "high")
    filtered.sort(
      (a, b) =>
        (activePrice(a) - activePrice(b)) * (filters.order === "low" ? 1 : -1),
    );
  if (filters.order === "az")
    filtered.sort((a, b) => collator.compare(a.name, b.name));
  if (filters.order === "stock")
    filtered.sort(
      (a, b) => Number(stock(b, all) > 0) - Number(stock(a, all) > 0),
    );
  if (hasRatings && filters.order === "rating")
    filtered.sort(
      (a, b) =>
        (b.rating?.average || 0) - (a.rating?.average || 0) ||
        (b.rating?.count || 0) - (a.rating?.count || 0),
    );
  const pages = Math.ceil(filtered.length / PAGE_SIZE);
  const page = Math.min(
    pages || 1,
    Math.max(1, Math.floor(Number(filters.page) || 1)),
  );
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const count =
    filtered.length + (filtered.length === 1 ? " product" : " products");
  const filterCount =
    selectedFilters.length +
    Number(inStock) +
    Number(onSale) +
    Number(min !== undefined) +
    Number(max !== undefined);
  const controls = (
    <div className="controls collection-filters">
      <div className="row spread">
        <b>{drawer ? count : "Filters"}</b>
        {drawer && (filterCount > 0 || !!q) && (
          <button className="under" onClick={clear}>
            Clear all
          </button>
        )}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={inStock}
          onChange={(e) => update("available", e.target.checked ? "1" : "")}
        />
        {availabilityFilter}
      </label>
      {(hasSale || onSale) && (
        <label className="check">
          <input
            type="checkbox"
            checked={onSale}
            onChange={(e) => update("onSale", e.target.checked ? "1" : "")}
          />
          On sale
        </label>
      )}
      <details open={min !== undefined || max !== undefined}>
        <summary>
          Price (USD) <ChevronDown size={15} />
        </summary>
        <div className="browse-price">
          <label>
            Minimum
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="$0"
              value={filters.min || ""}
              aria-label="Minimum price ($)"
              onChange={(e) => update("min", e.target.value)}
            />
          </label>
          <label>
            Maximum
            <input
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              placeholder="Any"
              value={filters.max || ""}
              aria-label="Maximum price ($)"
              onChange={(e) => update("max", e.target.value)}
            />
          </label>
        </div>
        {min !== undefined && max !== undefined && min > max && (
          <p role="alert">Minimum price must be at or below the maximum.</p>
        )}
      </details>
      {facets.map((key) => {
        const options = [...new Set(matching.flatMap(get[key]))]
          .filter(Boolean)
          .sort(key === "Size" ? sortSizes : collator.compare);
        const picked = selected(key);
        if (
          !picked.length &&
          (!options.length || (options.length === 1 && key !== "Size"))
        )
          return null;
        const totals = new Map<string, number>();
        for (const item of pool) {
          const variants = matchingVariants(item, key);
          if (!variants.length) continue;
          for (const value of new Set(get[key]({ ...item.p, variants })))
            totals.set(value, (totals.get(value) || 0) + 1);
        }
        const query = optionSearch[key] || "";
        const prompt =
          key === "tag" ? "Find a product tag" : "Find a " + key.toLowerCase();
        const shown = query
          ? options.filter((v) => normalize(v).includes(normalize(query)))
          : options;
        return (
          <details
            key={key}
            data-facet={key}
            open={
              key === "Size" ||
              ((key === "Category" || key === "Brand") &&
                options.length <= 8) ||
              !!picked.length
            }
          >
            <summary>
              {labelFor(key)}
              {picked.length ? " (" + picked.length + ")" : ""}
              <ChevronDown size={15} />
            </summary>
            {(options.length > 10 || !!query) && (
              <input
                className="tag-search"
                type="search"
                aria-label={prompt}
                placeholder={prompt}
                value={query}
                onChange={(e) =>
                  setOptionSearch({ ...optionSearch, [key]: e.target.value })
                }
              />
            )}
            <div className="facet-values">
              {shown.map((value) => {
                const n = totals.get(value) || 0;
                const selectedValue = checked(key, value);
                return (
                  <label
                    className="check"
                    key={value}
                    data-long={value.length > 8 || undefined}
                  >
                    <input
                      type="checkbox"
                      checked={selectedValue}
                      disabled={!n && !selectedValue}
                      onChange={(e) =>
                        e.target.checked
                          ? update(key, [...picked, value].join("|"))
                          : remove(key, value)
                      }
                    />
                    <span>{value}</span>
                    <small>
                      {n}
                      <span className="browse-sr">
                        {" "}
                        {n === 1 ? "product" : "products"}
                      </span>
                    </small>
                  </label>
                );
              })}
              {!shown.length && <small>No matching options</small>}
              {picked
                .filter(
                  (value) =>
                    !options.some((v) => normalize(value) === normalize(v)),
                )
                .map((value) => (
                  <label className="check" key={value}>
                    <input
                      type="checkbox"
                      checked
                      onChange={() => remove(key, value)}
                    />
                    {value}
                  </label>
                ))}
            </div>
          </details>
        );
      })}
    </div>
  );

  const brand = brandFor(route);
  const heading = route === "search" && q ? "Results for “" + q + "”" : title;
  const guides = route === "search" && q.length >= 2 ? matchingBrands(q) : [];
  const byRequest =
    !selectedFilters.length &&
    !inStock &&
    !onSale &&
    q &&
    ["search", "shop", "motorcycle", "motorcycle/helmets", "helmets"].includes(
      route,
    )
      ? gear.filter(
          (item) =>
            matchesRequest(item, q) &&
            (min === undefined || item.priceCents >= min) &&
            (max === undefined || item.priceCents <= max),
        )
      : [];
  if (filters.order === "low" || filters.order === "high")
    byRequest.sort(
      (a, b) =>
        (a.priceCents - b.priceCents) * (filters.order === "low" ? 1 : -1),
    );
  return (
    <>
      <section className="collection-heading">
        {guides.length > 0 && (
          <div className="matchingGuides">
            <span>Shop by brand</span>
            {guides.map((b) => (
              <a key={b.slug} href={"/brands/" + b.slug}>
                {b.name}
              </a>
            ))}
          </div>
        )}
        <div className="row spread blockTitle">
          <div className="collectionTitle">
            <h1>{heading}</h1>
            {brand && <BrandMark brand={brand} />}
          </div>
          {route === "communications" ? (
            <a className="primary" href="/communications/kit-builder">
              Build a radio kit <ArrowRight />
            </a>
          ) : route === "motorcycle" || route === "motorcycle/suits" ? (
            <a className="arrow" href="/motorcycle/custom">
              Made to measure <ArrowRight size={17} />
            </a>
          ) : (
            <a className="arrow" href={guideUrl}>
              {guideLabel} <ArrowRight size={17} />
            </a>
          )}
        </div>
        {route !== "search" && <p>{description}</p>}
        {["shop", "helmets", "motorcycle", "motorcycle/helmets"].includes(
          route,
        ) && (
          <div className="request-links">
            <a href="/motorcycle/helmet-styles">
              Motorcycle helmets by style <ChevronRight size={15} />
            </a>
            <a href="/motorcycle/jackets">
              Motorcycle jackets <ChevronRight size={15} />
            </a>
          </div>
        )}
        {!!categories.length && (
          <nav
            className="browse-categories"
            aria-label={
              route === "shop" ? "Shop by department" : "Related categories"
            }
          >
            {categories.map(({ href, label, image, count }) => (
              <a key={href} href={href}>
                <img alt="" src={image} width="56" height="56" loading="lazy" />
                <span>
                  {label}
                  <small>
                    {count} {count === 1 ? "product" : "products"}
                  </small>
                </span>
              </a>
            ))}
          </nav>
        )}
      </section>
      <div className="toolbar row spread collection-toolbar">
        <div className="browse-find">
          <label className="collection-query">
            <Search size={17} aria-hidden="true" />
            <input
              aria-label="Search this collection"
              placeholder={
                route === "search" || route === "shop"
                  ? "Search all equipment"
                  : "Search this collection"
              }
              type="search"
              maxLength={100}
              value={filters.q || ""}
              onChange={(e) => update("q", e.target.value)}
            />
          </label>
          <b aria-live="polite" aria-atomic="true">
            {count}
            {byRequest.length > 0 && " + " + byRequest.length + " by inquiry"}
          </b>
        </div>
        <div className="browse-sort">
          <button
            className="mobile"
            onClick={() => open(true)}
            aria-haspopup="dialog"
          >
            <SlidersHorizontal size={17} /> Filters
            {filterCount ? " (" + filterCount + ")" : ""}
          </button>
          <select
            aria-label="Sort products"
            value={filters.order || ""}
            onChange={(e) => update("order", e.target.value)}
          >
            <option value="">Featured</option>
            {hasRatings && <option value="rating">Highest rated</option>}
            <option value="stock">
              {holdsOnly ? "Available first" : "In stock first"}
            </option>
            <option value="low">Price, low to high</option>
            <option value="high">Price, high to low</option>
            <option value="az">Name, A to Z</option>
          </select>
        </div>
      </div>
      <div className="listing">
        <aside aria-label="Filter products">{controls}</aside>
        <div>
          {(filterCount > 0 || !!q) && (
            <div className="chips collection-chips">
              {selectedFilters.map(({ key, value }, index) => (
                <button
                  key={key + index + value}
                  data-filter={key}
                  aria-label={"Remove " + labelFor(key) + " filter " + value}
                  onClick={() => remove(key, value)}
                >
                  {key === "Size" ? "Size " + value : value} <X size={13} />
                </button>
              ))}
              {!!q && (
                <button
                  onClick={() => update("q", "")}
                  data-filter="q"
                  aria-label="Clear search"
                >
                  “{q}” <X size={13} />
                </button>
              )}
              {inStock && (
                <button
                  onClick={() => update("available", "")}
                  data-filter="available"
                >
                  {availabilityFilter} <X size={13} />
                </button>
              )}
              {onSale && (
                <button
                  onClick={() => update("onSale", "")}
                  data-filter="onSale"
                >
                  On sale <X size={13} />
                </button>
              )}
              {min !== undefined && (
                <button onClick={() => update("min", "")} data-filter="min">
                  From {money(min)} <X size={13} />
                </button>
              )}
              {max !== undefined && (
                <button onClick={() => update("max", "")} data-filter="max">
                  Up to {money(max)} <X size={13} />
                </button>
              )}
              {filterCount + Number(!!q) > 1 && (
                <button className="under" onClick={clear}>
                  Clear all
                </button>
              )}
            </div>
          )}
          {items.length ? (
            <div className="grid">
              {items.map((p) => (
                <Card p={p} compare key={p.slug} />
              ))}
            </div>
          ) : byRequest.length ? null : (
            <div className="empty">
              <h3>No matching gear</h3>
              <p>
                {matching.length
                  ? "Try another size or remove a filter."
                  : "Try a shorter model name or check your spelling."}
              </p>
              {(!!q || !!filterCount) && (
                <>
                  <button
                    className="under"
                    onClick={matching.length ? clearFilters : clear}
                  >
                    {matching.length
                      ? "Clear filters"
                      : filterCount
                        ? "Clear all"
                        : "Clear search"}
                  </button>
                  {" · "}
                </>
              )}
              <a className="under" href="/shop">
                View all products
              </a>
            </div>
          )}
          {page === 1 && byRequest.length > 0 && (
            <RequestShelf gear={byRequest} />
          )}
          {pages > 1 && (
            <nav className="pages" aria-label="Product pages">
              {page > 1 && (
                <a
                  aria-label="Previous page"
                  rel="prev"
                  href={href({ ...filters, page: String(page - 1) })}
                >
                  <ChevronLeft size={16} />
                </a>
              )}
              {Array.from({ length: pages }, (_, j) => (
                <a
                  aria-current={page === j + 1 ? "page" : undefined}
                  key={j}
                  href={href({ ...filters, page: String(j + 1) })}
                >
                  {j + 1}
                </a>
              ))}
              {page < pages && (
                <a
                  aria-label="Next page"
                  rel="next"
                  href={href({ ...filters, page: String(page + 1) })}
                >
                  <ChevronRight size={16} />
                </a>
              )}
            </nav>
          )}
        </div>
      </div>
      {(links.length > 0 ||
        route.startsWith("motorcycle") ||
        route === "communications") && (
        <nav className="collection-next" aria-label="Related gear and guides">
          <h2>Explore more</h2>
          {links.map((key) => (
            <a className="arrow" key={key} href={"/" + key}>
              {titleFor(key)} <ChevronRight size={15} />
            </a>
          ))}
          {(route.startsWith("motorcycle") || route === "communications") && (
            <a className="arrow" href={guideUrl}>
              {guideLabel} <ChevronRight size={15} />
            </a>
          )}
        </nav>
      )}
      {drawer && (
        <Modal title="Filters" side close={() => open(false)}>
          {controls}
          <div className="collection-apply">
            <button className="primary full" onClick={() => open(false)}>
              View {count}
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}

export function Compare() {
  const { all, compare, pick, holdsOnly } = useStore();
  const items = all.filter((p) => compare.includes(p.slug));
  return (
    <>
      <h1>Compare gear</h1>
      {!items.length ? (
        <p>
          Select Compare on up to three products in{" "}
          <a href="/shop" className="under">
            the shop
          </a>
          .
        </p>
      ) : (
        <div className="scroll">
          <table className="collection-compare" aria-label="Selected equipment">
            <thead>
              <tr>
                <th scope="col">Model</th>
                {items.map((p) => {
                  const detail = productContent(p);
                  return (
                    <th key={p.slug} scope="col">
                      <a href={pathFor(p)}>
                        <img
                          width={122}
                          src={offerImage(p)}
                          alt={detail.imageAlt}
                          title={detail.imageTitle}
                        />
                        {p.brand} {p.name}
                      </a>
                      <button
                        aria-label={"Remove " + p.name}
                        onClick={() => pick(p.slug)}
                      >
                        <X />
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {Object.entries({
                Price: (p: Product) => money(activePrice(p)),
                Finish: (p: Product) => p.color,
                Interface: (p: Product) => p.fit || "Check with us",
                [holdsOnly ? "Available to reserve" : "In stock"]: (
                  p: Product,
                ) =>
                  stock(p, all)
                    ? p.components
                      ? "Choose set sizes"
                      : p.variants
                          .filter((v) => v.stock)
                          .map((v) =>
                            v.size === "One"
                              ? "Available"
                              : sizeLabel(p, v.size),
                          )
                          .join(" / ")
                    : "Sold out",
                Details: (p: Product) =>
                  productContent(p).highlights.join(" · "),
              }).map(([key, fn]) => (
                <tr key={key}>
                  <th scope="row">{key}</th>
                  {items.map((p) => (
                    <td key={p.slug}>{fn(p)}</td>
                  ))}
                </tr>
              ))}
              <tr>
                <th scope="row">Product tags</th>
                {items.map((p) => (
                  <td key={p.slug}>
                    {productContent(p).tags.map((tag) => (
                      <a
                        className="under"
                        key={tag}
                        href={"/shop?tag=" + encodeURIComponent(tag)}
                      >
                        {tag}
                      </a>
                    ))}
                  </td>
                ))}
              </tr>
              <tr>
                <th scope="row">Options</th>
                {items.map((p) => (
                  <td key={p.slug}>
                    <a className="arrow" href={pathFor(p)}>
                      View gear <ArrowRight size={15} />
                    </a>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
