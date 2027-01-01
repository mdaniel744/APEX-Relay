"use client";
import { useState } from "react";
import { ArrowRight, ChevronRight, Layers, Search } from "lucide-react";
import {
  type GearCard,
  type RequestGear,
  requestPath,
  requestCategory,
  jacketPath,
  helmetPath,
  uniqueLabels,
  matchesRequest,
  labeledView,
} from "../lib/sourcing";
import { sortSizes } from "../lib/size-options";
import { money } from "../lib/catalog";

function GearTile({
  item,
  color = "",
  size = "",
}: {
  item: GearCard;
  color?: string;
  size?: string;
}) {
  const [failed, skip] = useState<string[]>([]);
  const gallery = item.photos.filter((p) => !failed.includes(p.url));
  const photo = gallery.find((p) => p.color === color) || gallery[0];
  const params = new URLSearchParams();
  if (color) params.set("color", color);
  if (size) params.set("size", size);
  const href = requestPath(item) + (params.size ? "?" + params : "");
  const name = item.brand + " " + item.model;
  return (
    <article className="gear-tile">
      <a href={href}>
        <div className="photo">
          {photo ? (
            <img
              loading="lazy"
              src={photo.url}
              referrerPolicy="no-referrer"
              alt={name + " · " + labeledView(photo, 0)}
              title={name + " · " + labeledView(photo, 0)}
              onError={() => skip((prev) => prev.concat(photo.url))}
            />
          ) : (
            <span className="photo-unavailable">Photos on request</span>
          )}
          <span className="gear-type">
            {color && photo && photo.color !== color
              ? "Shown in " + photo.color
              : item.type}
          </span>
        </div>
        <small>{item.brand}</small>
        <h3>{item.model}</h3>
        <div className="gear-meta">
          {item.colors.length} {item.colors.length === 1 ? "color" : "colors"} ·{" "}
          {item.sizes.length} {item.sizes.length === 1 ? "size" : "sizes"}
        </div>
        <div className="gear-estimate">
          <strong className="price">{money(item.priceCents)}</strong>{" "}
          <span>Estimated</span>
        </div>
        <div className="gear-link">
          Select options <ChevronRight size={15} />
        </div>
      </a>
    </article>
  );
}

export function RequestShelf({
  gear,
  home = false,
  relatedTitle,
}: {
  gear: GearCard[];
  home?: boolean;
  relatedTitle?: string;
}) {
  if (!gear.length) return null;
  const picks = home
    ? [
        "revit-tornado-4-h2o-jacket",
        "agv-k6-s-helmet",
        "alpinestars-stella-faster-v3-leather-jacket",
        "bell-mx-9-adventure-mips-helmet",
      ].flatMap((slug) => gear.find((g) => g.slug === slug) ?? [])
    : gear;
  return (
    <section className={home ? "wrap request-shelf" : "request-shelf"}>
      <div className="row spread blockTitle">
        <h2>
          {relatedTitle ||
            (home ? "Motorcycle gear by request" : "Gear by request")}
        </h2>
        <div className="request-links">
          <a href={"/" + jacketPath}>
            All jackets <ArrowRight size={16} />
          </a>
          <a href={"/" + helmetPath}>
            All helmet styles <ArrowRight size={16} />
          </a>
        </div>
      </div>
      <div className="gear-grid">
        {picks.map((item) => (
          <GearTile item={item} key={item.slug} />
        ))}
      </div>
    </section>
  );
}

export function GearCollection({
  items,
  title,
  description,
  initial,
}: {
  items: RequestGear[];
  title: string;
  description: string;
  initial: Record<string, string>;
}) {
  const [query, setQuery] = useState(initial);
  const {
    brand = "",
    type = "",
    color = "",
    size = "",
    q = "",
    order = "",
  } = query;
  const route = requestCategory(items[0]);
  const jackets = route === jacketPath;
  function update(next: Record<string, string>) {
    setQuery(next);
    const search = new URLSearchParams(
      Object.entries(next).filter(([, v]) => !!v),
    );
    history.replaceState(
      null,
      "",
      "/" + route + (search.size ? "?" + search : ""),
    );
  }
  const matches = items.filter(
    (item) =>
      matchesRequest(item, q) &&
      (!type || item.type === type) &&
      (!brand || item.brand === brand),
  );
  const pairs = matches.flatMap((item) => item.variants);
  const colors = uniqueLabels(pairs.map((p) => p.color)).sort();
  const sizes = uniqueLabels(
    pairs.filter((p) => !color || p.color === color).map((p) => p.size),
  ).sort(sortSizes);
  const results = matches.filter((item) =>
    item.variants.some(
      (v) => (!color || v.color === color) && (!size || v.size === size),
    ),
  );
  if (order === "low" || order === "high") {
    results.sort(
      (a, b) => (a.priceCents - b.priceCents) * (order === "low" ? 1 : -1),
    );
  }
  function dropdown(label: string, key: string, options: string[]) {
    return (
      <label>
        {label}
        <select
          value={query[key] || ""}
          onChange={(e) =>
            update({
              ...query,
              ...(key !== "size" ? { size: "" } : {}),
              ...(key === "brand" || key === "type" ? { color: "" } : {}),
              [key]: e.target.value,
            })
          }
        >
          <option value="">All {label.toLowerCase()}s</option>
          {options.map((name) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <>
      <section className="gear-heading">
        <div className="eyebrow">
          <i />
          Gear by request
        </div>
        <div className="row spread blockTitle">
          <h1>{title}</h1>
          <a className="arrow" href={"/" + (jackets ? helmetPath : jacketPath)}>
            {jackets ? "Motorcycle helmets" : "Motorcycle jackets"}{" "}
            <ArrowRight size={16} />
          </a>
        </div>
        <p>{description}</p>
      </section>
      <div className="gear-filter">
        <label>
          Search{" "}
          <span>
            <Search size={16} />
            <input
              type="search"
              value={q}
              placeholder="Brand or model"
              onChange={(e) =>
                update({ ...query, q: e.target.value, color: "", size: "" })
              }
            />
          </span>
        </label>
        {dropdown(
          "Brand",
          "brand",
          uniqueLabels(items.map((g) => g.brand)).sort(),
        )}
        {dropdown(
          "Style",
          "type",
          uniqueLabels(items.map((g) => g.type)).sort(),
        )}
        {dropdown("Color", "color", colors)}
        {dropdown("Size", "size", sizes)}
      </div>
      <div className="gear-total row spread">
        <b role="status">
          <Layers size={17} /> {results.length}{" "}
          {results.length === 1 ? "model" : "models"}
        </b>
        <div className="row wrapitems">
          {(q || brand || color || type || size) && (
            <button className="under" onClick={() => update({ order })}>
              Clear filters
            </button>
          )}
          <select
            aria-label="Sort models"
            value={order}
            onChange={(event) =>
              update({ ...query, order: event.target.value })
            }
          >
            <option value="">Featured</option>
            <option value="low">Price low to high</option>
            <option value="high">Price high to low</option>
          </select>
        </div>
      </div>
      {results.length ? (
        <section className="gear-grid" aria-label={title}>
          {results.map((item) => {
            const candidates = item.variants.filter(
              (v) =>
                (!color || v.color === color) && (!size || v.size === size),
            );
            const choice =
              color ||
              (size
                ? (
                    candidates.find((v) =>
                      item.photos.some((p) => p.color === v.color),
                    ) || candidates[0]
                  ).color
                : "");
            return (
              <GearTile
                key={item.slug}
                item={item}
                color={choice}
                size={size}
              />
            );
          })}
        </section>
      ) : (
        <div className="empty">
          <h2>No matching models</h2>
          <p>Try a different style or size.</p>
          <button onClick={() => update({})} className="secondary">
            Browse all models
          </button>
        </div>
      )}
    </>
  );
}
