"use client";

import { useState } from "react";
import { ChevronDown, Download, ExternalLink, Search } from "lucide-react";

export type HelmetCandidate = {
  slug: string;
  brand: string;
  model: string;
  cat: string;
  type: string;
  desc: string;
  source: string;
  retailer: string;
  observedPriceCents: number;
  observedPriceMaxCents: number;
  checkedOn: string;
};

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const date = new Intl.DateTimeFormat("en-US", {
  dateStyle: "medium",
  timeZone: "UTC",
});

function retailerLink({ retailer, source }: HelmetCandidate) {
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

function sourcingCsv(rows: HelmetCandidate[]) {
  const blanks = [
    "Supplier",
    "Supplier SKU",
    "MPN",
    "GTIN",
    "Size",
    "Color",
    "Image rights reference",
    "Confirmed quantity",
    "Stock checked on",
    "Selling price USD",
  ];
  return [
    [
      "Brand",
      "Model",
      "Helmet type",
      "Category",
      "Summary",
      "Retailer",
      "Listing URL",
      "Reference low USD",
      "Reference high USD",
      "Price checked on",
      ...blanks,
    ],
    ...rows.map((c) => [
      c.brand,
      c.model,
      c.type,
      c.cat,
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

function downloadCsv(rows: HelmetCandidate[], scope: "shortlist" | "results") {
  const url = URL.createObjectURL(
    new Blob(["\uFEFF", sourcingCsv(rows)], { type: "text/csv;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = `apex-relay-helmet-${scope}.csv`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function normalize(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function ProductResearch({
  candidates,
}: {
  candidates: HelmetCandidate[];
}) {
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [type, setType] = useState("");
  const [shortlistOnly, setShortlistOnly] = useState(false);
  const [selected, setSelected] = useState(new Set<string>());
  const shortlist = candidates.filter((c) => selected.has(c.slug));
  const words = search.split(/\s+/).map(normalize);
  const results = (shortlistOnly ? shortlist : candidates).filter((c) => {
    if ((brand && c.brand !== brand) || (type && c.type !== type)) return false;
    const text = normalize(
      [c.brand, c.model, c.type, c.desc, c.retailer].join(" "),
    );
    return words.every((word) => text.includes(word));
  });
  const checked = results.filter((c) => selected.has(c.slug)).length;
  const options = (key: "type" | "brand") =>
    [...new Set(candidates.map((c) => c[key]))]
      .sort((a, b) => a.localeCompare(b, "en"))
      .map((name) => <option key={name}>{name}</option>);

  function select(rows: HelmetCandidate[], add: boolean) {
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
    setBrand("");
    setType("");
    setShortlistOnly(false);
  }

  return (
    <section className="stack research" aria-label="Product research">
      <div className="stack box researchIntro">
        <div className="eyebrow">
          <i />
          Motorcycle helmets
        </div>
        <h2>Product research</h2>
        <p>
          Compare retailer listings and export a sourcing worksheet. Prices are
          references in USD. Shortlists last until you leave this tab.
        </p>
        <details>
          <summary>
            Before listing a helmet <ChevronDown size={18} aria-hidden />
          </summary>
          <ol>
            <li>
              Use one worksheet row per size and color. Match the supplier SKU,
              manufacturer part number (MPN) and GTIN to the supplier’s variant
              sheet.
            </li>
            <li>
              Use your own photos or record written permission to use the
              supplier’s images.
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
              placeholder="Model, feature or retailer"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </span>
        </label>
        <label>
          Brand
          <select value={brand} onChange={(e) => setBrand(e.target.value)}>
            <option value="">All brands</option>
            {options("brand")}
          </select>
        </label>
        <label>
          Helmet type
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">All types</option>
            {options("type")}
          </select>
        </label>
        <button
          type="button"
          className="under"
          onClick={resetFilters}
          disabled={!search && !brand && !type && !shortlistOnly}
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
            <Download aria-hidden size={16} /> Results CSV
          </button>
          <button
            type="button"
            className="primary"
            disabled={!shortlist.length}
            onClick={() => downloadCsv(shortlist, "shortlist")}
          >
            <Download aria-hidden size={16} /> Shortlist CSV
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
                    <small>{c.type}</small>
                  </label>
                  <p>{c.desc}</p>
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
              : "No matching helmets"}
          </h3>
          <button type="button" className="under" onClick={resetFilters}>
            Show all helmets
          </button>
        </div>
      )}
    </section>
  );
}
