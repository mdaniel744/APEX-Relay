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
  leaves,
  search,
  group,
  nav,
  stock,
  activePrice,
  titleFor,
  money,
  pathFor,
  offerImage,
  matchingOffer,
} from "../lib/catalog";
import { productContent } from "../lib/product-content";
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
  "max",
  "order",
  "q",
]);
const labelFor = (key: Facet) => (key === "tag" ? "Product tags" : key);
const normalize = (value: string) =>
  value.trim().toLowerCase().replace(/\s+/g, " ");
const sizes = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "3XL"];
const collator = new Intl.Collator("en-US", {
  numeric: true,
  sensitivity: "base",
});
function sortOptions(key: Facet, a: string, b: string) {
  if (key === "Size" && (sizes.includes(a) || sizes.includes(b))) {
    return (
      (sizes.includes(a) ? sizes.indexOf(a) : sizes.length) -
      (sizes.includes(b) ? sizes.indexOf(b) : sizes.length)
    );
  }
  return collator.compare(a, b);
}
function sizeLabel(p: Product, size: string) {
  if (p.system === "cm") return size + " cm";
  return ["EU", "US"].includes(p.system) ? p.system + " " + size : size;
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
}: {
  route: string;
  initial: Params;
}) {
  const { all } = useStore();
  const [filters, set] = useState<Params>(initial);
  const [drawer, open] = useState(false);
  const [tagQuery, setTagQuery] = useState("");
  const { title, description } = collectionContent(route, all);
  const [guideLabel, guideUrl] = collectionGuide(route, all);
  const links = relatedCollections(route, all);
  const collection = useMemo(
    () => all.filter((p) => group(p, route)),
    [all, route],
  );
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
    setTagQuery("");
    change({ order: filters.order || "" });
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
  const max =
    filters.max && Number.isFinite(Number(filters.max))
      ? Math.max(0, Math.round(Number(filters.max) * 100))
      : undefined;
  const q = filters.q?.trim() || "";
  const matching = collection.filter((p) => !q || search(p, q));
  const get: Record<Facet, (p: Product) => string[]> = {
    Category: (p) => [leaves[p.cat]],
    Brand: (p) => [p.brand],
    Size: (p) =>
      p.variants
        .filter((v) => v.size !== "One" && (!inStock || v.stock > 0))
        .map((v) => sizeLabel(p, v.size)),
    Color: (p) => [
      ...new Set(
        p.variants.flatMap((v) =>
          (v.listing?.color ?? p.color).split(" / ").filter(Boolean),
        ),
      ),
    ],
    Interface: (p) => p.fit.split("+").filter(Boolean),
    tag: (p) => tags.get(p.slug) || [],
  };
  const selectedFilters = facets.flatMap((key) =>
    selected(key).map((value) => ({ key, value })),
  );
  const activeFacets = facets.filter((key) => selected(key).length > 0);
  const pool = matching
    .flatMap((p) => {
      const offer = matchingOffer(
        p,
        (v) =>
          (route !== "sale" || !!v.was) &&
          (!inStock || v.stock > 0) &&
          (max === undefined || v.price! <= max),
      );
      return offer ? [offer] : [];
    })
    .filter(
      (p) =>
        (!inStock || stock(p, all) > 0) &&
        (max === undefined || activePrice(p) <= max),
    );
  const matches = (p: Product, skip?: Facet) =>
    activeFacets.every((key) => {
      if (key === skip || get[key](p).some((value) => checked(key, value)))
        return true;
      // Keep previously bookmarked, unitless size filters working.
      if (key === "Size")
        return p.variants.some(
          (v) => (!inStock || v.stock) && checked(key, v.size),
        );
      return key === "Interface" && checked(key, p.fit);
    });
  const filtered = pool.flatMap((p) => {
    const offer = matchingOffer(
      p,
      (v) =>
        (!selected("Size").length ||
          checked("Size", v.size) ||
          checked("Size", sizeLabel(p, v.size))) &&
        (!selected("Color").length ||
          (v.listing?.color ?? p.color)
            .split(" / ")
            .some((c) => checked("Color", c))),
    );
    return offer && matches(offer) ? [offer] : [];
  });
  if (filters.order === "low" || filters.order === "high")
    filtered.sort(
      (a, b) =>
        (activePrice(a) - activePrice(b)) * (filters.order === "low" ? 1 : -1),
    );
  if (filters.order === "az")
    filtered.sort((a, b) => collator.compare(a.name, b.name));
  const pages = Math.ceil(filtered.length / PAGE_SIZE);
  const page = Math.min(
    pages || 1,
    Math.max(1, Math.floor(Number(filters.page) || 1)),
  );
  const items = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const count =
    filtered.length + (filtered.length === 1 ? " product" : " products");
  const filterCount =
    selectedFilters.length + Number(inStock) + Number(max !== undefined);
  const controls = (
    <div className="controls collection-filters">
      <div className="row spread">
        <b>{drawer ? count : "Filters"}</b>
        {(filterCount > 0 || !!q) && (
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
        In stock only
      </label>
      {facets.map((key) => {
        const options = [...new Set(matching.flatMap(get[key]))]
          .filter(Boolean)
          .sort((a, b) => sortOptions(key, a, b));
        const picked = selected(key);
        if (options.length < 2 && !picked.length) return null;
        const totals = new Map<string, number>();
        for (const product of pool) {
          if (!matches(product, key)) continue;
          for (const value of new Set(get[key](product)))
            totals.set(value, (totals.get(value) || 0) + 1);
        }
        const searchTags = key === "tag" && options.length > 12;
        const shown =
          searchTags && tagQuery
            ? options.filter((v) => normalize(v).includes(normalize(tagQuery)))
            : options;
        return (
          <details
            key={key}
            data-facet={key}
            open={key === "Category" || key === "Size" || !!picked.length}
          >
            <summary>
              {labelFor(key)}
              {picked.length ? " (" + picked.length + ")" : ""}
              <ChevronDown size={15} />
            </summary>
            {searchTags && (
              <input
                className="tag-search"
                type="search"
                aria-label="Find a product tag"
                placeholder="Find a tag"
                value={tagQuery}
                onChange={(e) => setTagQuery(e.target.value)}
              />
            )}
            <div className="facet-values">
              {shown.map((value) => {
                const n = totals.get(value) || 0;
                const selectedValue = checked(key, value);
                return (
                  <label className="check" key={value}>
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
                    <small aria-hidden="true">{n}</small>
                  </label>
                );
              })}
              {!shown.length && (
                <small>
                  {searchTags ? "No matching tags" : "No matching options"}
                </small>
              )}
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
      <label>
        Maximum price ($)
        <input
          value={filters.max || ""}
          type="number"
          inputMode="decimal"
          min="0"
          step="0.01"
          onChange={(e) => update("max", e.target.value)}
          placeholder="Any price"
        />
      </label>
    </div>
  );

  const sub = Object.keys(leaves).filter(
    (key) =>
      (key.startsWith(route + "/") ||
        (route === "karting" && key === "helmets/karting") ||
        route.startsWith("brands/")) &&
      collection.some((p) => p.cat === key),
  );
  const brand = brandFor(route);
  const heading = route === "search" && q ? "Results for “" + q + "”" : title;
  const guides = route === "search" && q.length >= 2 ? matchingBrands(q) : [];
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
          ) : route.startsWith("motorcycle") ? (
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
        {!!sub.length && (
          <nav className="pills" aria-label="Related categories">
            {sub.map((key) => (
              <a key={key} href={"/" + key}>
                {leaves[key]}
              </a>
            ))}
          </nav>
        )}
      </section>
      <div className="toolbar row spread collection-toolbar">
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
        <button
          className="mobile"
          onClick={() => open(true)}
          aria-haspopup="dialog"
        >
          <SlidersHorizontal size={17} /> Filters
          {filterCount ? " (" + filterCount + ")" : ""}
        </button>
        <b aria-live="polite" aria-atomic="true">
          {count}
        </b>
        <select
          aria-label="Sort products"
          value={filters.order || ""}
          onChange={(e) => update("order", e.target.value)}
        >
          <option value="">Featured</option>
          <option value="low">Price, low to high</option>
          <option value="high">Price, high to low</option>
          <option value="az">Name, A to Z</option>
        </select>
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
                  In stock only <X size={13} />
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
          ) : (
            <div className="empty">
              <h3>No matching gear</h3>
              <p>Try another size, fewer filters or a shorter model number.</p>
              <button className="under" onClick={clear}>
                Clear filters
              </button>
              {" · "}
              <a className="under" href="/shop">
                View all products
              </a>
            </div>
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
  const { all, compare, pick } = useStore();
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
                "In stock": (p: Product) =>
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
