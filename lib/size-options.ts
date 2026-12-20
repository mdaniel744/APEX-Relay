import type { Product } from "./catalog";

const sizes = "XXS XS S M L XL XXL 2XL 3XL 4XL 5XL".split(" ");
const collator = new Intl.Collator("en-US", {
  numeric: true,
  sensitivity: "base",
});

export function sortSizes(a: string, b: string) {
  const first = sizes.indexOf(a);
  const second = sizes.indexOf(b);
  if (first < 0 && second < 0) return collator.compare(a, b);
  return (
    (first < 0 ? sizes.length : first) - (second < 0 ? sizes.length : second)
  );
}

export function sizeLabel(p: Product, size: string) {
  if (size === "One") return "One size";
  // Bell lists 57- and 57 as distinct options. Keep their SKUs separate.
  if (p.system === "cm" && /^\d+-$/.test(size))
    return size.slice(0, -1) + " minus";
  if (p.system === "cm" && !/cm\b/i.test(size)) return size + " cm";
  if (["EU", "US"].includes(p.system) && !/\b(US|EU)\b/.test(size))
    return p.system + " " + size;
  if (p.cat === "helmets/parts") return size.replace(/(\d)mm\b/, "$1 mm");
  return size;
}
