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
  if (p.system === "cm") return size + " cm";
  return ["EU", "US"].includes(p.system) ? p.system + " " + size : size;
}
