"use client";

import { useState } from "react";
import { ChevronDown, Download, ExternalLink, Search } from "lucide-react";
import {
  jacketPath,
  requestPath,
  type GearCandidate,
  type SourceVariant,
} from "../lib/sourcing";

export type HelmetCandidate = GearCandidate;

function categoryLabel(item: GearCandidate) {
  return item.cat === jacketPath ? "Jackets" : "Helmets";
}

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const date = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function retailerLink({ retailer, source }: GearCandidate) {
  if (
    retailer === "Cycle Gear" &&
    /^https:\/\/www\.cyclegear\.com\/gear\/[a-z0-9-]+$/.test(source)
  )
    return source;
  if (
    retailer === "RevZilla" &&
    /^https:\/\/www\.revzilla\.com\/motorcycle\/[a-z0-9-]+$/.test(source)
  )
    return source;
  return "";
}

function csvCell(value: string) {
  const safe = /^[\s\uFEFF]*[=+@-]/.test(value) ? "'" + value : value;
  return '"' + safe.replaceAll('"', '""') + '"';
}

function photosFor(item: GearCandidate, option: SourceVariant) {
  return item.photos.filter(
    (photo) => option.color && photo.color === option.color,
  );
}

function sourcingCsv(rows: GearCandidate[]) {
  const variants = rows.flatMap((item) =>
    item.variants.map((option) => ({
      item,
      option,
      photos: photosFor(item, option),
    })),
  );
  const photoSlots = Array.from(
    { length: Math.max(1, ...variants.map((v) => v.photos.length)) },
    (_, index) => index,
  );
  const blanks = [
    "Supplier",
    "Supplier SKU",
    "GTIN",
    "Image rights reference",
    "Confirmed quantity",
    "Stock checked on",
    "Selling price USD",
  ];
  return [
    [
      "Brand",
      "Model",
      "Type",
      "Category",
      "Color",
      "Size",
      "MPN",
      "Inquiry gallery",
      ...photoSlots.map((i) => "Photo URL " + (i + 1)),
      "Summary",
      "Retailer",
      "Listing URL",
      "Reference low USD",
      "Reference high USD",
      "Price checked on",
      ...blanks,
    ],
    ...variants.map(({ item: c, option, photos }) => [
      c.brand,
      c.model,
      c.type,
      c.cat,
      option.color,
      option.size,
      option.mpn || "",
      new URL(requestPath(c), "https://www.apexrelaysports.com").href,
      ...photoSlots.map((i) => photos[i]?.url || ""),
      c.desc,
      c.retailer,
      retailerLink(c),
      (c.observedPriceCents / 100).toFixed(2),
      (c.observedPriceMaxCents / 100).toFixed(2),
      c.checkedOn,
      ...blanks.map(() => ""),
    ]),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n");
}

function downloadCsv(rows: GearCandidate[], scope: "shortlist" | "results") {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", sourcingCsv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `apex-relay-gear-${scope}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function normalize(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

const shortSizes: Record<string, string> = {
  s: "sm",
  m: "md",
  l: "lg",
  xxl: "2xl",
  xxs: "2xs",
};
function matchOptions(item: GearCandidate, words: string[]) {
  if (!words.length) return item.variants;
  const keywords = [
    item.brand,
    item.model,
    item.type,
    item.cat,
    item.desc,
    item.retailer,
  ].map(normalize);
  return item.variants.filter((option) => {
    const size = normalize(option.size);
    const color = normalize(option.color);
    const mpn = normalize(option.mpn || "");
    return words.every((word) => {
      if (
        /^(?:[2-9]?x[ls]|xx[ls]|s|sm|m|md|l|lg|xssm|xl2xl|[3-6]\d)$/.test(word)
      )
        return size === word || size === shortSizes[word];
      return (
        size === word ||
        mpn.includes(word) ||
        color.includes(word) ||
        keywords.some((field) => field.includes(word))
      );
    });
  });
}

function VariantTable({ item, name }: { item: GearCandidate; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="researchVariants"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        {item.variants.length}{" "}
        {item.variants.length === 1 ? "variant" : "variants"}{" "}
        <ChevronDown size={15} aria-hidden />
      </summary>
      {open && (
        <div
          className="researchTable"
          role="region"
          aria-label={name + " options"}
          tabIndex={0}
        >
          <table>
            <thead>
              <tr>
                <th>Color</th>
                <th>Size</th>
                <th>MPN</th>
                <th>Photos</th>
              </tr>
            </thead>
            <tbody>
              {item.variants.map((v) => (
                <tr key={v.color + "|" + v.size}>
                  <td>{v.color}</td>
                  <td>{v.size}</td>
                  <td>{v.mpn || "Unconfirmed"}</td>
                  <td>{photosFor(item, v).length}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}

export function ProductResearch({
  candidates,
}: {
  candidates: GearCandidate[];
}) {
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [type, setType] = useState("");
  const [shortlistOnly, setShortlistOnly] = useState(false);
  const [selected, setSelected] = useState(new Set<string>());
  const shortlist = candidates.filter((c) => selected.has(c.slug));
  const words = search.split(/\s+/).map(normalize).filter(Boolean);
  const categoryItems = candidates.filter(
    (item) => !category || categoryLabel(item) === category,
  );
  const results = categoryItems.flatMap((c) => {
    if (
      (shortlistOnly && !selected.has(c.slug)) ||
      (brand && c.brand !== brand) ||
      (type && c.type !== type)
    )
      return [];
    const variants = matchOptions(c, words);
    return variants.length ? [{ ...c, variants }] : [];
  });
  const countVariants = (items: GearCandidate[]) =>
    items.reduce((total, c) => total + c.variants.length, 0);
  const checked = results.filter((c) => selected.has(c.slug)).length;
  const options = (key: "type" | "brand") =>
    [...new Set(categoryItems.map((c) => c[key]))]
      .sort((a, b) => a.localeCompare(b, "en"))
      .map((name) => <option key={name}>{name}</option>);

  function select(rows: GearCandidate[], add: boolean) {
    setSelected((current) => {
      const next = new Set(current);
      for (const row of rows) {
        if (add) next.add(row.slug);
        else next.delete(row.slug);
      }
      return next;
    });
  }

  function resetFilters() {
    setSearch("");
    setCategory("");
    setBrand("");
    setType("");
    setShortlistOnly(false);
  }

  return (
    <section className="stack research" aria-label="Product research">
      <div className="stack box researchIntro">
        <div className="eyebrow">
          <i />
          Helmets &amp; jackets
        </div>
        <h2>Gear sourcing</h2>
        <p>
          Compare retailer prices in USD. Export matching variants or shortlist
          entire models. Your shortlist lasts until you leave this tab.
        </p>
        <details>
          <summary>
            Before enabling sales <ChevronDown size={18} aria-hidden />
          </summary>
          <ol>
            <li>
              Each worksheet row represents a listed color and size combination.
              Check its manufacturer part number (MPN), supplier SKU and GTIN
              against the supplier's variant sheet.
            </li>
            <li>
              Photo links match the listed color. Blank photo fields need
              sourcing. Check image rights before using any photos for sales.
            </li>
            <li>
              Confirm each variant’s available quantity and the date with the
              supplier. Set your own selling price and stock in ECOM.
            </li>
          </ol>
        </details>
      </div>
      <div className="researchFilters">
        <label>
          Search products
          <span>
            <Search aria-hidden size={17} />
            <input
              type="search"
              placeholder="Model, color, size or MPN"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </span>
        </label>
        <label>
          Category
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setType("");
              setBrand("");
            }}
          >
            <option value="">All categories</option>
            {[...new Set(candidates.map(categoryLabel))].sort().map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </label>
        <label>
          Brand
          <select value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">All brands</option>
            {options("brand")}
          </select>
        </label>
        <label>
          Type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {options("type")}
          </select>
        </label>
        <button
          type="button"
          className="under"
          onClick={resetFilters}
          disabled={!search && !category && !brand && !type && !shortlistOnly}
        >
          Reset filters
        </button>
      </div>
      <div className="row spread wrapitems researchActions">
        <div>
          <b role="status">
            {results.length} of {candidates.length} shown · {shortlist.length}{" "}
            shortlisted
          </b>
          <div className="row wrapitems">
            <label className="check">
              <input
                type="checkbox"
                checked={shortlistOnly}
                onChange={(e) => setShortlistOnly(e.target.checked)}
              />
              Shortlist only
            </label>
            {shortlist.length > 0 && (
              <button
                type="button"
                className="under"
                onClick={() => {
                  setSelected(new Set());
                  setShortlistOnly(false);
                }}
              >
                Clear shortlist
              </button>
            )}
          </div>
        </div>
        <div className="row wrapitems">
          <button
            type="button"
            className="secondary"
            disabled={!results.length}
            onClick={() => downloadCsv(results, "results")}
          >
            <Download aria-hidden size={16} /> Results CSV (
            {countVariants(results)})
          </button>
          <button
            type="button"
            className="primary"
            disabled={!shortlist.length}
            onClick={() => downloadCsv(shortlist, "shortlist")}
          >
            <Download aria-hidden size={16} /> Shortlist CSV (
            {countVariants(shortlist)})
          </button>
        </div>
      </div>
      {results.length ? (
        <div className="researchList">
          <div className="row spread researchHead">
            <label className="check">
              <input
                type="checkbox"
                checked={checked === results.length}
                ref={(el) => {
                  if (el)
                    el.indeterminate = checked > 0 && checked < results.length;
                }}
                onChange={(e) => select(results, e.target.checked)}
              />
              Select all shown
            </label>
            <b>Reference price (USD)</b>
          </div>
          {results.map((c) => {
            const source = retailerLink(c);
            const name = c.brand + " " + c.model;
            return (
              <article className="researchItem" key={c.slug}>
                <div>
                  <label className="check">
                    <input
                      type="checkbox"
                      aria-label={`Shortlist ${name}`}
                      checked={selected.has(c.slug)}
                      onChange={(e) => select([c], e.target.checked)}
                    />
                    <span>{name}</span>
                    <small>
                      {categoryLabel(c)} · {c.type}
                    </small>
                  </label>
                  <p>{c.desc}</p>
                  <div className="researchVariantLinks">
                    <a
                      href={requestPath(c)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="under"
                      aria-label={`Open inquiry gallery for ${name} in a new tab`}
                    >
                      Inquiry gallery <ExternalLink size={13} aria-hidden />
                    </a>
                    <span>{c.photos.length} photos</span>
                  </div>
                  <VariantTable item={c} name={name} />
                </div>
                <div className="researchPrice">
                  <strong>
                    {usd.format(c.observedPriceCents / 100)}
                    {c.observedPriceCents !== c.observedPriceMaxCents &&
                      " – " + usd.format(c.observedPriceMaxCents / 100)}
                  </strong>
                  {source ? (
                    <a
                      className="under"
                      href={source}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`View ${name} on ${c.retailer} in a new tab`}
                    >
                      {c.retailer} <ExternalLink aria-hidden size={13} />
                    </a>
                  ) : (
                    <span>{c.retailer}</span>
                  )}
                  <time dateTime={c.checkedOn}>
                    Checked {date.format(new Date(c.checkedOn))}
                  </time>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="box researchEmpty">
          <h3>
            {shortlistOnly && !shortlist.length
              ? "Your shortlist is empty"
              : "No matching gear"}
          </h3>
          <button type="button" className="under" onClick={resetFilters}>
            Show all gear
          </button>
        </div>
      )}
    </section>
  );
}
