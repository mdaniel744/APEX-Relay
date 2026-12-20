import { offerImage, type Product, type Variant } from "./catalog";

export type ColorOption = {
  name: string;
  variants: Variant[];
  image?: string;
  available: boolean;
};

function colorKey(name: string) {
  return name.trim().toLowerCase().replace(/\s+/g, " ");
}

// A size can occur in more than one color. Only the chosen color's actual
// SKUs are valid choices in the size picker or its availability chart.
export function colorOptions(product: Product, selected: Variant) {
  const groups = new Map<string, ColorOption>();
  const nameFor = (v: Variant) => v.listing?.color.trim() || product.color;
  for (const v of product.variants) {
    const name = nameFor(v);
    const key = colorKey(name);
    const group = groups.get(key) ?? {
      name,
      variants: [] as Variant[],
      available: false,
      image: undefined,
    };
    group.variants.push(v);
    group.available ||= v.stock > 0;
    group.image ??= v.listing?.images[0];
    groups.set(key, group);
  }
  const choices = Array.from(groups.values());
  const current = groups.get(colorKey(nameFor(selected)))!;
  // Never borrow another color's thumbnail when the supplier has none.
  if (choices.length === 1) current.image ??= offerImage(product);
  if (selected.listing?.images[0]) current.image = selected.listing.images[0];
  return { current, choices };
}

export function variantForColor(group: ColorOption, size: string) {
  // Preserve the chosen size, even when sold out. The buyer can still view
  // its photos and select an available size without ordering the wrong fit.
  return (
    group.variants.find((v) => v.size === size && v.stock > 0) ??
    group.variants.find((v) => v.size === size) ??
    group.variants.find((v) => v.stock > 0) ??
    group.variants[0]
  );
}

export function galleryPhotos(product: Product, alt: string, title: string) {
  const images = product.images ?? [];
  const used = new Set<string>();
  return images.flatMap((src, i) => {
    if (!src || used.has(src)) return [];
    used.add(src);
    const view = product.imageViews?.[i]?.trim();
    const label = view || (i ? "View " + (i + 1) : "Full product");
    return [
      {
        src,
        label,
        alt: i || view ? alt + ", " + label : alt,
        title: i || view ? title + " · " + label : title,
        crop: 0,
      },
    ];
  });
}
