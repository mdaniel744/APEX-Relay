import { skuPrice, offerImage, selectOffer } from "./catalog";
import { brandPath, brandFor, brands } from "./brands";
import type { Metadata } from "next";
import {
  type Product,
  type Variant,
  activePrice,
  titleFor,
  stock,
  picture,
  group,
  listPath,
  pathFor,
  nav,
  leaves,
} from "./catalog";
import { productContent } from "./product-content";
import { sizeLabel } from "./size-options";
import { checkGTIN } from "./channel";
import { collectionContent, PAGE_SIZE } from "./collections-content";
import { guides, policies } from "./info";
import { searchEnabled } from "./publication";
import { reviewSummary, type PublicReview } from "./reviews";

export const privateRoutes = new Set([
  "cart",
  "checkout",
  "account",
  "order-confirmation",
  "orders/track",
  "admin",
  "search",
  "compare",
  "returns/start",
]);
export const pageName = (k: string) =>
  k.startsWith("guides/") ? titleFor(k.slice(7)) : titleFor(k);
export function productImages(p: Product, all: Product[]) {
  if (p.images?.length) return p.images;
  const i = [1, 2, 7, 19].indexOf(p.photo);
  if (p.components)
    return [
      ...new Set([
        p.photo,
        ...p.components
          .map((id) => all.find((z) => z.slug === id)?.photo)
          .filter((n): n is number => !!n),
      ]),
    ].map(picture);
  return (i < 0 ? [p.photo] : [p.photo, 37 + i, 41 + i]).map(picture);
}
export function summary(p: Product) {
  return Array.from(new Set([p.desc, productContent(p).description])).join(" ");
}

// A request or reservation with no review has no qualifying Product snippet
// data. Describe the actual page and its photos without advertising a sale.
export function productPageSchema(
  base: string,
  path: string,
  name: string,
  description: string,
  images: string[],
) {
  const url = new URL(path, base).href;
  const photos = [
    ...new Set(images.filter(Boolean).map((src) => new URL(src, base).href)),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    "@id": url + "#page",
    url,
    name,
    description,
    inLanguage: "en-US",
    ...(photos.length > 0 && {
      image: photos,
      primaryImageOfPage: { "@type": "ImageObject", contentUrl: photos[0] },
    }),
  };
}

// ECOM stores some configuration choices in the size field. Keep the same
// labels as the detail page, including Bell's distinct "57 minus" and "57 cm".
function variantDetail(p: Product, v: Variant) {
  if (v.size === "One") return;
  if (/^Expiry \d{4}$/.test(v.size))
    return { field: "Expiry year", value: v.size.slice(7), label: v.size };
  const value = sizeLabel(p, v.size);
  if (p.cat.startsWith("communications/"))
    return { field: "Configuration", value, label: value };
  return {
    field: "Size",
    value,
    label: /^[A-Z0-9]{1,4}$/.test(value) ? "Size " + value : value,
  };
}
function variantTitle(title: string, p: Product, v: Variant) {
  const color = v.listing?.color || p.color;
  const parts = [
    !title.toLowerCase().includes(color.toLowerCase()) && color,
    variantDetail(p, v)?.label,
  ].filter(Boolean);
  return parts.length ? title + " – " + parts.join(", ") : title;
}

function productSnippet(p: Product, v?: Variant) {
  const { title, metaDescription } = productContent(p);
  const colors = new Set(
    p.variants.map((opt) => opt.listing?.color || p.color),
  );
  const sizes = new Set(p.variants.map((opt) => opt.size));
  // Keep hand-written snippets and enrich the generated model descriptions.
  const generated =
    metaDescription === title + ". " + p.desc || metaDescription === p.desc;
  const facts: string[] = [];
  if (v) {
    if (v.mpn && v.mpn !== v.id && (!p.demo || v.listing))
      facts.push("Part " + v.mpn);
  } else {
    if (colors.size > 1) facts.push(colors.size + " colors");
    else if (p.color && !title.toLowerCase().includes(p.color.toLowerCase()))
      facts.push(p.color);
    const first = p.variants[0] && variantDetail(p, p.variants[0]);
    if (first) {
      if (sizes.size === 1) facts.push(first.label);
      else if (first.field !== "Size") facts.push(sizes.size + " options");
      else if (p.system === "cm") facts.push(sizes.size + " sizes in cm");
      else
        facts.push([sizes.size, p.system, "sizes"].filter(Boolean).join(" "));
    }
  }
  if (!generated && !v) return metaDescription;
  const lead = v ? variantTitle(title, p, v) : title;
  const detail = facts.length ? " (" + facts.join(", ") + ")" : "";
  const body = generated ? p.desc : metaDescription;
  const first = lead + detail + ".";
  // Avoid slicing a spec, measurement or product name in the middle.
  if ((first + " " + body).length <= 160) return first + " " + body;
  if (v) {
    const option = [p.color, variantDetail(p, v)?.label, ...facts]
      .filter(Boolean)
      .join(", ");
    const compact = option + ". " + body;
    if (option && compact.length <= 160) return compact;
    return first;
  }
  return metaDescription;
}

export function sizeText(p: Product, size: string) {
  if (
    /^Expiry \d{4}$/.test(size) ||
    (p.cat.startsWith("communications/") && size !== "One")
  )
    return size;
  return size === "One"
    ? ""
    : p.system === "cm"
      ? size + " cm"
      : ["EU", "US"].includes(p.system)
        ? p.system + " " + size
        : "Size " + size;
}
export function productSchema(
  p: Product,
  all: Product[],
  base: string,
  reviews: PublicReview[] = [],
  canBuy = true,
) {
  const content = productContent(p);
  const visible = reviews.filter((r) => r.slug === p.slug);
  const { count, average } = reviewSummary(visible);
  const modelUrl = base + pathFor(p);
  if (!canBuy && !count)
    return productPageSchema(
      base,
      pathFor(p),
      content.title,
      summary(p),
      productImages(p, all),
    );
  const colors = new Set(p.variants.map((v) => v.listing?.color || p.color));
  const sizes = new Set(
    p.variants
      .map((v) => variantDetail(p, v))
      .filter((opt) => opt?.field === "Size")
      .map((opt) => opt?.value),
  );
  const axes = [
    ...(sizes.size > 1 ? ["https://schema.org/size"] : []),
    ...(colors.size > 1 ? ["https://schema.org/color"] : []),
  ];
  const common = {
    description: summary(p),
    category: leaves[p.cat],
    brand: { "@type": "Brand", name: p.brand },
    ...(colors.size === 1 && p.color && { color: p.color }),
    image: productImages(p, all).map((src) => new URL(src, base).href),
    keywords: content.tags.join(", "),
  };
  const variants = canBuy
    ? p.variants.map((v) => {
        const url = base + pathFor(p, v.id);
        const item = selectOffer(p, v);
        const detail = variantDetail(p, v);
        const inStock = v.stock > 0 && (!p.components || stock(p, all) > 0);
        return {
          "@type": "Product",
          "@id": url + "#product",
          ...common,
          name: variantTitle(v.listing?.name || content.title, p, v),
          ...(v.listing
            ? {
                description: summary(item),
                color: item.color,
                image: productImages(item, all).map(
                  (src) => new URL(src, base).href,
                ),
              }
            : {}),
          sku: v.id,
          url,
          ...(detail &&
            (detail.field === "Size"
              ? { size: detail.value }
              : {
                  additionalProperty: {
                    "@type": "PropertyValue",
                    name: detail.field,
                    value: detail.value,
                  },
                })),
          ...((!p.demo || v.listing) && v.gtin && checkGTIN(v.gtin)
            ? { gtin: v.gtin }
            : {}),
          ...((!p.demo || v.listing) && v.mpn && v.mpn !== v.id
            ? { mpn: v.mpn }
            : {}),
          offers: {
            "@type": "Offer",
            url,
            price: (skuPrice(p, v.id) / 100).toFixed(2),
            priceCurrency: "USD",
            itemCondition: "https://schema.org/NewCondition",
            availability:
              "https://schema.org/" + (inStock ? "InStock" : "OutOfStock"),
            ...(item.was &&
            item.end &&
            item.end > Date.now() &&
            item.was > item.price
              ? {
                  priceValidUntil: new Date(item.end)
                    .toISOString()
                    .slice(0, 10),
                }
              : {}),
          },
        };
      })
    : [];
  return {
    "@context": "https://schema.org",
    ...(!canBuy
      ? {
          "@type": "Product",
          "@id": modelUrl + "#product",
          ...common,
          url: modelUrl,
          name: content.title,
        }
      : variants.length > 1
        ? {
            "@type": "ProductGroup",
            "@id": modelUrl + "#group",
            ...common,
            url: modelUrl,
            name: content.title,
            productGroupID: p.slug,
            ...(axes.length && { variesBy: axes }),
            hasVariant: variants,
          }
        : variants[0]),
    ...(count > 0 && {
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: average,
        reviewCount: count,
        bestRating: 5,
        worstRating: 1,
      },
      review: visible.map((r) => ({
        "@type": "Review",
        "@id": base + pathFor(p) + "#review-" + r.id,
        author: { "@type": "Person", name: r.nickname },
        datePublished: new Date(r.created).toISOString().slice(0, 10),
        ...(r.title && { name: r.title }),
        reviewBody: r.body,
        reviewRating: {
          "@type": "Rating",
          ratingValue: r.rating,
          bestRating: 5,
          worstRating: 1,
        },
      })),
    }),
  };
}
export function breadcrumbSchema(base: string, k: string, p?: Product) {
  const path = p?.cat || k,
    first = path.split("/")[0];
  const entries = [["", "Home"]];
  if (first !== path && (nav[first] || first === "brands"))
    entries.push([first, titleFor(first)]);
  if (first === "guides") entries.push(["fit-guides", "Fit guides"]);
  entries.push([path, pageName(path)]);
  if (p) entries.push([k, p.name]);
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: entries.map(([url, name], i) => ({
      "@type": "ListItem",
      position: i + 1,
      item: base + "/" + url,
      name,
    })),
  };
}
export function jsonForHtml(data: unknown) {
  return JSON.stringify(data)
    .replaceAll("<", "\\u003c")
    .replaceAll(">", "\\u003e")
    .replaceAll("&", "\\u0026");
}
export function cleanList(k: string, all: Product[], page: number) {
  return all
    .filter((p) => group(p, k))
    .slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
}
export function listSchema(
  base: string,
  k: string,
  all: Product[],
  page: number,
) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: collectionContent(k, all).title,
    itemListElement: cleanList(k, all, page).map((p, i) => ({
      "@type": "ListItem",
      position: (page - 1) * PAGE_SIZE + i + 1,
      url: base + pathFor(p),
      name: p.name,
    })),
  };
}
const staticDescriptions: Record<string, string> = {
  "": "Shop auto racing helmets, karting suits, driver gear, motorcycle leathers and pit radios. Compare equipment, check sizes and build a driver kit.",
  "fit-guides":
    "Find measurement tips for race helmets, suits, gloves and boots, plus guidance on matching radio connectors and vehicle equipment.",
  brands:
    "Browse motorsport equipment by brand, from helmet systems and crew radios to race suits and track footwear.",
  "special-orders":
    "Request help with made to measure racing suits, driver cooling gear or a specific size and fit.",
  "motorcycle/custom":
    "Describe your motorcycle suit requirements and request help with sizing, fit and customization.",
  "communications/kit-builder":
    "Match a driver radio, crew headset, in-car cable, helmet audio and steering wheel switch. Review the parts and total cost together.",
  support:
    "Find answers about delivery, returns, product fit and warranties, or ask Apex Relay for help with an order or a piece of racing equipment.",
  contact:
    "Get help choosing equipment or send a question about sizes, compatibility and order status.",
};
export function routeMeta(
  base: string,
  k: string,
  all: Product[],
  q: Record<string, string>,
  p?: Product,
  overrides: Record<string, string> = {},
  canBuy = true,
): Metadata {
  const collection = listPath(k);
  const page = collection ? Math.max(1, Math.trunc(Number(q.page) || 1)) : 1;
  const facets =
    collection &&
    Object.keys(q).some(
      (key) =>
        !key.startsWith("utm_") && !["gclid", "fbclid", "page"].includes(key),
    );
  const url = base + "/" + k + (!facets && page > 1 ? "?page=" + page : "");
  const brand = brandFor(k);
  const listing = collection && !brand ? collectionContent(k, all) : null;
  const selected = p?.variants.find((v) => v.id === q.variant);
  if (p && selected) p = selectOffer(p, selected);
  const content = p ? productContent(p) : null;
  const title =
    ((p && selected && content
      ? variantTitle(content.metaTitle, p, selected)
      : content?.metaTitle) ||
      (brand && brand.name + " Equipment & Model Guide") ||
      listing?.title ||
      (k
        ? pageName(k)
        : "Racing Helmets, Driver Gear & Motorsport Equipment")) +
    (page > 1 && !facets ? " | Page " + page : "");
  const raw =
    (p && productSnippet(p, selected)) ||
    brand?.description ||
    listing?.description ||
    staticDescriptions[k] ||
    overrides[k]?.split?.("\n\n")[0] ||
    policies[k]?.split?.("\n\n")[0] ||
    (k.startsWith("guides/") ? guides[k.slice(7)] : null) ||
    title + " at Apex Relay.";
  const plainText = (typeof raw === "string" ? raw : title)
    .replace(/\s+/g, " ")
    .trim();
  const description =
    plainText.length <= 160
      ? plainText
      : plainText.replace(/^(.{80,157})\s.+$/, "$1…");
  const visible =
    searchEnabled() &&
    !privateRoutes.has(k) &&
    !facets &&
    (!k.startsWith("products/") || (!!p && (!q.variant || !!selected)));
  const first = p || (collection ? cleanList(k, all, page)[0] : undefined);
  const images = brand?.logo
    ? [{ url: base + brand.logo, alt: brand.name + " logo" }]
    : first
      ? [
          {
            url: new URL(offerImage(first), base).href,
            alt: productContent(first).imageAlt,
          },
        ]
      : [
          {
            url: base + "/hero.webp",
            alt: "Driver in a white race helmet with a copper visor",
          },
        ];
  return {
    title,
    description,
    verification:
      k === ""
        ? {
            google: [
              "Z7RysG0iJs4HEqtqEg3iwLK8Qkhmv-RmgUkPXxyP6tw",
              "GwjDWzh8ZodF-WWkICtU3oqItA6VnTWRbMTUio-iimk",
            ],
          }
        : undefined,
    alternates: { canonical: url },
    robots: visible
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
          },
        }
      : { index: false, follow: searchEnabled() && facets },
    openGraph: {
      title,
      description,
      url: selected && p ? base + pathFor(p, selected.id) : url,
      siteName: "Apex Relay",
      locale: "en_US",
      type: "website",
      images,
    },
    twitter: { card: "summary_large_image", title, description, images },
    ...(p && content
      ? {
          keywords: content.tags,
          other: {
            "product:brand": p.brand,
            ...(canBuy && {
              "product:price:amount": (
                (selected ? skuPrice(p, selected.id) : activePrice(p)) / 100
              ).toFixed(2),
              "product:price:currency": "USD",
            }),
          },
        }
      : {}),
  };
}
export function sitemapPaths(all: Product[]) {
  const paths = new Set([
    "",
    "brands",
    ...brands.map((b) => "brands/" + b.slug),
    "fit-guides",
    "special-orders",
    "contact",
    "support",
    "shop",
    "motorcycle/custom",
    ...Object.keys(policies),
    ...Object.keys(guides).map((k) => "guides/" + k),
  ]);
  if (all.some((p) => p.cat.startsWith("communications/")))
    paths.add("communications/kit-builder");
  for (const k of [
    "shop",
    "sale",
    ...Object.keys(nav),
    ...Object.keys(leaves),
    ...new Set(all.map((p) => brandPath(p.brand))),
  ]) {
    const count = all.filter((p) => group(p, k)).length;
    for (let page = 1; page <= Math.ceil(count / PAGE_SIZE); page++)
      paths.add(k + (page === 1 ? "" : "?page=" + page));
  }
  return [...paths];
}
