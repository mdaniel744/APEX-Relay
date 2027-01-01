import helmets from "./helmet-candidates.json";
import groupA from "./helmet-options-a.json";
import groupB from "./helmet-options-b.json";
import jackets from "./jacket-research.json";
import moreJackets from "./jacket-extra.json";
import hiddenGear from "./hidden-gear.json";
import market from "./gear-market.json";
import { preparedPhoto, preparedPhotos } from "./gallery";
import { requestModel } from "./request-cart";
import {
  requestCategory,
  requestPath,
  helmetPath,
  jacketPath,
  type RequestGear,
  type GearCandidate,
  type GearCard,
} from "./sourcing";

const options = new Map([...groupA, ...groupB].map((row) => [row.slug, row]));
// Keep the research records, but withdraw the entire model if any view shows a person.
const hidden = new Set(hiddenGear);
export const candidates: GearCandidate[] = [
  ...helmets.map((h) => {
    const row = options.get(h.slug);
    if (!row) throw Error("Missing helmet options for " + h.slug);
    return { ...h, ...row };
  }),
  ...jackets,
  ...moreJackets,
].filter(({ slug }) => !hidden.has(slug));

const comparisons = new Map(Object.entries(market.quotes));
function inquiryPrice(slug: string) {
  const quotes = comparisons.get(slug);
  if (!quotes?.length) throw Error("Missing US price comparison for " + slug);
  const mean = quotes.reduce((total, q) => total + q.cents, 0) / quotes.length;
  // One price per model, 3% below the sampled US mean, rounded to the nearest .99.
  const cents = Math.round((mean * 0.97 + 1) / 100) * 100 - 1;
  if (!Number.isSafeInteger(cents) || cents <= 0 || cents >= mean)
    throw Error("Invalid inquiry price for " + slug);
  return cents;
}

// The public selection omits retailer prices, supplier pages and research notes.
// The cart collects requests separately from checkout, stock and Merchant Center.
export const requestGear: RequestGear[] = candidates.map(
  ({
    slug,
    brand,
    model,
    cat,
    type,
    desc,
    variants,
    colors,
    sizes,
    photos,
  }) => ({
    slug,
    priceCents: inquiryPrice(slug),
    brand,
    model,
    cat,
    type,
    desc,
    variants,
    colors,
    sizes,
    photos: photos
      .filter((photo) => !preparedPhotos || !!preparedPhoto(photo))
      .map(({ url, color, view }) => ({
        url: preparedPhoto({ url, color, view }) || url,
        color,
        view,
      })),
  }),
);
export const requestModels = requestGear.map(requestModel);
export const collectionInfo = {
  [jacketPath]: {
    name: "Motorcycle jackets",
    description:
      "Compare touring and leather motorcycle jackets by cut, construction and color. Add your size to the cart to request a stock and price confirmation.",
  },
  [helmetPath]: {
    name: "Motorcycle helmets by style",
    description:
      "Compare full-face, modular, open-face and off-road motorcycle helmets. Add your size and finish to the cart to confirm stock and pricing.",
  },
};
export const gearByRoute = new Map(
  requestGear.map((g) => [requestPath(g).slice(1), g]),
);
export const gearCards: GearCard[] = requestGear.map(
  ({ slug, brand, model, cat, type, colors, sizes, photos, priceCents }) => ({
    slug,
    priceCents,
    brand,
    model,
    cat,
    type,
    colors,
    sizes,
    photos: photos.slice(0, 2),
  }),
);
export const compactCards = gearCards.map((item) => ({
  ...item,
  photos: item.photos.slice(0, 1),
}));
export const requestCollections = Object.keys(collectionInfo);
export const gearIn = (path: string) =>
  requestGear.filter((g) => requestCategory(g) === path);
export function inquiryMeta(
  base: string,
  k: string,
  filtered: boolean,
  index: boolean,
) {
  const gear = gearByRoute.get(k);
  const category = collectionInfo[k as keyof typeof collectionInfo];
  if (!gear && !Object.hasOwn(collectionInfo, k)) return;
  let title = category?.name;
  let description = category?.description;
  if (gear) {
    const model = gear.model.replace(/ (Helmet|Jacket)$/i, "");
    const style = model.toLowerCase().includes(gear.type.toLowerCase())
      ? ""
      : gear.type;
    title = [
      gear.brand,
      model,
      style,
      gear.cat === jacketPath ? "Motorcycle Jacket" : "Motorcycle Helmet",
    ]
      .filter(Boolean)
      .join(" ");
    const features = gear.desc.split(/(?<=\.) /)[0];
    const options =
      gear.colors.length +
      " colors and " +
      gear.sizes.length +
      " sizes by request.";
    description =
      features.length + options.length < 161
        ? features + " " + options
        : gear.desc;
  }
  const cover = gear?.photos[0] || gearIn(k)[0]?.photos[0];
  const images = cover
    ? [
        {
          url: new URL(cover.url, base).href,
          alt: [title, cover.color, cover.view].filter(Boolean).join(" · "),
        },
      ]
    : [];
  const url = base + "/" + k;
  return {
    title,
    description,
    alternates: { canonical: url },
    robots:
      index && !filtered
        ? {
            index: true,
            follow: true,
            googleBot: {
              index: true,
              follow: true,
              "max-image-preview": "large" as const,
            },
          }
        : { index: false, follow: index },
    openGraph: { title, description, url, images, siteName: "Apex Relay" },
    twitter: {
      card: "summary_large_image" as const,
      title,
      description,
      images,
    },
  };
}
