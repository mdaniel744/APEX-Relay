"use client";

import { useState } from "react";
import { ArrowRight, Ruler } from "lucide-react";
import { offerImage, stock, type Product } from "../lib/catalog";
import { sizeLabel, sortSizes } from "../lib/size-options";
import { useStore } from "./bag";

const types: Record<string, string> = {
  "helmets/auto/full-face": "Auto full-face",
  "helmets/auto/open-face": "Auto open-face",
  "helmets/karting": "Karting",
  "motorcycle/helmets": "Off-road moto",
};

function availableHelmet(p: Product, products: Product[]) {
  return (
    p.status === "Published" &&
    Object.hasOwn(types, p.cat) &&
    stock(p, products) > 0
  );
}

export function hasHelmets(products: Product[]) {
  return products.some((p) => availableHelmet(p, products));
}

export function HelmetFinder({ products }: { products: Product[] }) {
  const { holdsOnly } = useStore();
  const [category, setCategory] = useState("");
  const [selection, setSelection] = useState("");
  const helmets = products.filter((p) => availableHelmet(p, products));
  if (!helmets.length) return null;

  const routes = Object.keys(types).filter((key) =>
    helmets.some((p) => p.cat === key),
  );
  const route = routes.includes(category) ? category : routes[0];
  const models = helmets.filter((p) => p.cat === route);
  const sizes = [
    ...new Set(
      models.flatMap((p) =>
        p.variants
          .filter((v) => v.stock > 0 && v.size !== "One")
          .map((v) => sizeLabel(p, v.size)),
      ),
    ),
  ].sort(sortSizes);
  const size = sizes.includes(selection) ? selection : "";
  const matches = models.flatMap((p) => {
    const variant = p.variants.find(
      (v) => v.stock > 0 && (!size || sizeLabel(p, v.size) === size),
    );
    return variant ? [offerImage(p, variant.id)] : [];
  });
  const params = new URLSearchParams({ available: "1" });
  if (size) params.set("Size", size);

  return (
    <section id="helmet-finder" aria-labelledby="helmet-finder-heading">
      <div className="wrap helmetFinder">
        <div className="helmetFinderIntro">
          <img src={matches[0]} width="82" height="66" alt="" loading="lazy" />
          <div>
            <h2 id="helmet-finder-heading">Helmet finder</h2>
            <a href="/guides/helmet-fit">
              <Ruler size={16} aria-hidden="true" /> Fit guide
            </a>
          </div>
        </div>
        <label>
          Helmet type
          <select
            value={route}
            onChange={(e) => {
              setCategory(e.target.value);
              setSelection("");
            }}
          >
            {routes.map((key) => (
              <option key={key} value={key}>
                {types[key]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Size
          <select
            value={size}
            onChange={(e) => setSelection(e.target.value)}
            disabled={!sizes.length}
          >
            <option value="">All sizes</option>
            {sizes.map((label) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </label>
        <a className="primary" href={"/" + route + "?" + params}>
          <span aria-live="polite" aria-atomic="true">
            View {matches.length} {holdsOnly ? "to reserve" : "in stock"}
          </span>
          <ArrowRight size={19} aria-hidden="true" />
        </a>
      </div>
    </section>
  );
}
