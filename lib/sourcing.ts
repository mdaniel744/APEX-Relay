export type SourcePhoto = {
  url: string;
  color: string;
  view: string;
  source?: string;
};
export type SourceVariant = {
  color: string;
  size: string;
  mpn?: string;
};

export type GearCandidate = {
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
  photos: SourcePhoto[];
  colors: string[];
  sizes: string[];
  variants: SourceVariant[];
};

export type RequestGear = Pick<
  GearCandidate,
  | "slug"
  | "brand"
  | "model"
  | "cat"
  | "type"
  | "desc"
  | "colors"
  | "sizes"
  | "variants"
  | "photos"
> & { priceCents: number };

export const uniqueLabels = (values: string[]) =>
  Array.from(new Set(values.map((value) => value.trim()).filter(Boolean)));

// Supplier lists describe specific pairs. Never expand independent lists into SKUs.
export function optionsFor(
  gear: Pick<GearCandidate, "variants" | "photos" | "colors">,
  preferredColor: string,
) {
  const variants = gear.variants ?? [];
  const colors = uniqueLabels([
    ...gear.colors,
    ...variants.map((v) => v.color),
  ]);
  const photographed = colors.find((name) =>
    gear.photos.some((photo) => photo.color === name),
  );
  const color = colors.includes(preferredColor)
    ? preferredColor
    : photographed || colors[0] || "";
  const matching = variants.filter((v) => v.color === color);
  const sizes = uniqueLabels(matching.map((v) => v.size));
  const photos = gear.photos.filter((photo) => photo.color === color);
  return { colors, color, sizes, matching, photos };
}

export function labeledView(photo: SourcePhoto, i: number) {
  return [photo.color, photo.view || "View " + (i + 1)]
    .filter(Boolean)
    .join(" · ");
}

export const jacketPath = "motorcycle/jackets";
export const helmetPath = "motorcycle/helmet-styles";
export function requestCategory(item: Pick<RequestGear, "cat">) {
  return item.cat === jacketPath ? jacketPath : helmetPath;
}
export const requestPath = (item: Pick<RequestGear, "slug" | "cat">) =>
  "/" + requestCategory(item) + "/" + item.slug;
export type GearCard = Pick<
  RequestGear,
  | "slug"
  | "cat"
  | "brand"
  | "model"
  | "type"
  | "colors"
  | "sizes"
  | "photos"
  | "priceCents"
>;
export function matchesRequest(item: GearCard, q: string) {
  const normalize = (value: string) =>
    value.toLowerCase().replace(/[^a-z0-9]/g, "");
  const text = normalize(
    [
      item.brand,
      item.model,
      item.type,
      item.slug,
      item.cat,
      ...item.colors,
      ...item.sizes,
    ].join(" "),
  );
  return q
    .trim()
    .split(/\s+/)
    .every((part) => text.includes(normalize(part)));
}
