import { brandPath, brandFor } from "./brands";
import type { Evidence } from "./channel";
import { productContent } from "./product-content";
import { photoNames } from "./images";
export const nav: Record<string, string> = {
  helmets: "Helmets",
  "driver-gear": "Driver Gear",
  communications: "Communications",
  karting: "Karting",
  motorcycle: "Motorcycle",
  "vehicle-safety": "Vehicle Safety",
};
export const leaves: Record<string, string> = {
  "helmets/auto/full-face": "Full-face helmets",
  "helmets/auto/open-face": "Open-face helmets",
  "helmets/karting": "Kart helmets",
  "helmets/visors": "Visors & shields",
  "helmets/parts": "Helmet parts",
  "driver-gear/suits": "Racing suits",
  "driver-gear/gloves": "Racing gloves",
  "driver-gear/shoes": "Racing shoes",
  "driver-gear/base-layers": "Base layers",
  "driver-gear/bundles": "Driver bundles",
  "communications/radios": "Two-way radios",
  "communications/crew": "Crew headsets",
  "communications/helmet-kits": "Helmet audio",
  "communications/car": "Car wiring",
  "karting/suits": "Kart suits",
  "karting/gloves": "Kart gloves",
  "karting/shoes": "Kart shoes",
  "motorcycle/suits": "Motorcycle suits",
  "motorcycle/gloves": "Riding gloves",
  "vehicle-safety/seats": "Race seats",
  "vehicle-safety/restraints": "Head & neck restraints",
  "vehicle-safety/harnesses": "Harnesses",
  "motorcycle/helmets": "Off-road motorcycle helmets",
};
export const slides = [
  {
    title: "Find a race helmet",
    copy: "Start with your discipline, then compare sizes and standards.",
    cta: "Shop helmets",
    href: "/helmets",
    image: "/hero.webp",
    tag: "Helmet collection",
    alt: "Driver in a white racing helmet with a copper mirrored visor",
  },
  {
    title: "Connect driver and crew",
    copy: "Choose a radio system and check which cables and headsets fit.",
    cta: "Build a radio kit",
    href: "/communications/kit-builder",
    image: "/story0.webp",
    tag: "Race communications",
    alt: "Pit engineer in an orange headset",
  },
  {
    title: "Choose your track suit",
    copy: "Browse stock sizes or see how a made-to-measure order works.",
    cta: "Explore motorcycle suits",
    href: "/motorcycle/suits",
    image: "/story1.webp",
    tag: "Motorcycle gear",
    alt: "Motorcycle rider in black and yellow leathers on track",
  },
];
export type Slide = (typeof slides)[number];
export type ListingUpdate = {
  name: string;
  desc: string;
  slug: string;
  color: string;
  images: string[];
  imageViews?: string[];
  editorial: Product["editorial"];
};
export type Variant = {
  price?: number;
  was?: number;
  listing?: ListingUpdate;
  gtin?: string;
  mpn?: string;
  id: string;
  size: string;
  stock: number;
};
export type Product = {
  rating?: { count: number; average: number };
  selectedSku?: string;
  images?: string[];
  imageViews?: string[];
  slug: string;
  brand: string;
  name: string;
  cat: string;
  photo: number;
  color: string;
  desc: string;
  price: number;
  was?: number;
  end?: number;
  fit: string;
  system: string;
  variants: Variant[];
  demo: boolean;
  sourceModel?: string;
  evidence?: Evidence;
  editorial?: Partial<
    Record<
      | "title"
      | "metaTitle"
      | "metaDescription"
      | "description"
      | "imageTitle"
      | "imageAlt",
      string
    >
  > & { tags?: string[] };
  ageGroup?: "adult" | "kids" | "toddler" | "infant" | "newborn";
  gender?: "male" | "female" | "unisex";
  status: "Draft" | "Review" | "Published" | "Suspended";
  components?: string[];
  availability?: string;
  date?: string;
};
export type Line = { id: string; qty: number; parts?: string[] };
export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    n / 100,
  );
export const activePrice = (p: Product, now = Date.now()) =>
  p.was && p.end && now >= p.end ? p.was : p.price;
export function skuPrice(p: Product, id: string) {
  return p.variants.find((v) => v.id === id)?.price ?? activePrice(p);
}
export function selectOffer(p: Product, v: Variant): Product {
  if (!v.listing || !v.price) return p;
  const { name, desc, images, editorial, color } = v.listing;
  return {
    ...p,
    selectedSku: v.id,
    name,
    desc,
    images,
    imageViews: v.listing.imageViews,
    editorial,
    color,
    price: v.price,
    was: v.was,
    end: undefined,
  };
}
export function offerImage(p: Product, id?: string) {
  const listing = id ? p.variants.find((v) => v.id === id)?.listing : undefined;
  return listing?.images[0] || p.images?.[0] || picture(p.photo);
}
// Show the lowest price a shopper can actually buy, then the lowest sold-out option.
export function bestOffer(p: Product, variants: Variant[]): Product {
  const best = variants.reduce((a, b) => {
    if (Boolean(a.stock) !== Boolean(b.stock)) return a.stock ? a : b;
    return (a.price ?? p.price) <= (b.price ?? p.price) ? a : b;
  });
  return selectOffer({ ...p, variants }, best);
}
export function matchingOffer(p: Product, match: (v: Variant) => boolean) {
  if (!p.selectedSku) return p;
  const variants = p.variants.filter(match);
  return variants.length ? bestOffer(p, variants) : undefined;
}
export function offerRange(p: Product) {
  return p.variants.some((v) => v.price !== undefined && v.price !== p.price);
}
export const pathFor = (p: Product, id?: string) =>
  "/products/" + p.slug + (id ? "?variant=" + encodeURIComponent(id) : "");
export const picture = (n: number) => "/gear/" + (photoNames[n] || n) + ".webp";
export const hs = "54 56 58 60 62",
  sz = "XS S M L XL XXL",
  shoe = "39 40 41 42 43 44 45 46",
  us = "36 38 40 42 44 46 48 50 52 54 56 58 60";
export const color = [
  "",
  "White / Orange",
  "Black / Orange",
  "Red / Black",
  "Black / Red",
  "Orange",
  "Carbon",
  "Carbon / Blue",
  "Blue / White",
  "Black",
  "Graphite",
  "Black",
  "Black",
  "Black",
  "Black",
  "Black",
  "White",
  "Black",
  "Copper",
  "Black / Yellow",
  "White / Red",
  "Red / Black",
  "Red",
  "Blue",
  "White",
  "Black / Gold",
  "Black / Blue",
  "Red",
  "White",
  "Red",
  "Neon / Black",
  "Smoke",
  "Blue",
  "Black",
  "Black / Orange",
  "Red",
  "Black",
];
export function seed() {
  const products: Product[] = [];
  function add(
    slug: string,
    name: string,
    c: number,
    photo: number,
    price: number,
    desc: string,
    sizes = "One",
    fit = "",
    was = 0,
    components?: string[],
  ) {
    const code = slug.toUpperCase(),
      cat = Object.keys(leaves)[c];
    products.push({
      slug,
      name,
      cat,
      photo,
      desc,
      brand: [
        "Vector",
        "Pitline",
        "Arcform",
        "Kinetic",
        "Switchback",
        "Holdfast",
      ][Object.keys(nav).indexOf(cat.split("/")[0])],
      price: Math.round(price * 100),
      color: color[photo],
      fit,
      system:
        sizes === hs
          ? "cm"
          : sizes === shoe
            ? "EU"
            : sizes === us
              ? "US"
              : sizes === sz
                ? "Alpha"
                : "",
      demo: true,
      status: "Published",
      ...(was
        ? { was: Math.round(was * 100), end: Date.now() + 86400000 * 30 }
        : {}),
      ...(components ? { components } : {}),
      variants: sizes.split(" ").map((size, i) => ({
        id: code + "-" + size.toUpperCase(),
        size,
        stock:
          (size === "42" && sizes === us) ||
          slug === "paddock-3" ||
          (i === 5 && slug === "sprint")
            ? 0
            : 6 + i,
      })),
    });
  }
  add(
    "v1-sol",
    "V1 Sol Full-Face Helmet",
    0,
    1,
    649,
    "A copper mirror shield meets a white shell with a narrow orange stripe. The V1 interface takes first-generation Sol shields and matching cheek pads.",
    hs,
    "V1",
    749,
  );
  add(
    "v2-carbon",
    "V2 Carbon Race Helmet",
    0,
    7,
    1299,
    "The dark weave and blue mirror finish distinguish the V2. Its second-generation hinge uses a different shield from the Sol.",
    hs,
    "V2",
  );
  add(
    "v1-club",
    "V1 Club Full-Face Helmet",
    0,
    28,
    339.99,
    "The Club pairs a plain white finish with a smoke shield. Its shared V1 pivot makes it easy to browse alternate tints.",
    hs,
    "V1",
  );
  add(
    "jet",
    "Jet Open-Face Helmet",
    1,
    16,
    389,
    "An open cockpit view with a short peak and deep ear cups. Check the event rules for open-face eligibility.",
    hs,
    "J1",
  );
  add(
    "tour",
    "Tour Open-Face Helmet",
    1,
    17,
    429,
    "Gloss black finish with a compact brow peak and a padded ear surround. Uses the J2 insert.",
    hs,
    "J2",
  );
  add(
    "rally",
    "Rally Intercom Helmet",
    1,
    29,
    689,
    "A red open-face shell with an integrated boom position for stage communication. Verify the intercom connection before ordering.",
    hs,
    "J3",
  );
  add(
    "k-blue",
    "K1 Circuit Kart Helmet",
    2,
    8,
    549,
    "Blue and white graphics wrap around the K1 kart shell with a dark shield.",
    hs,
    "K1",
  );
  add(
    "k-lime",
    "K2 Sprint Kart Helmet",
    2,
    30,
    699,
    "A lime finish and tinted shield for a distinctive kart setup. Uses K2 hardware.",
    hs,
    "K2",
  );
  add(
    "k-club",
    "K3 Club Kart Helmet",
    2,
    28,
    449,
    "A neutral white kart shell with its own K3 shield fitting. Check the kart-specific chart.",
    hs,
    "K3",
  );
  add(
    "sol-mirror",
    "Sol Copper Mirror Shield",
    3,
    18,
    139,
    "Warm copper mirror finish with a V1 hinge. Check the pivot code on both sides of the helmet.",
    "One",
    "V1",
  );
  add(
    "smoke",
    "Club Smoke Shield",
    3,
    31,
    85,
    "Neutral smoke tint for the V1 family. Check tint permissions with the organizer.",
    "One",
    "V1",
  );
  add(
    "ocean",
    "Ocean Blue Mirror Shield",
    3,
    32,
    169,
    "Blue mirror replacement with V2 pivot cutouts. Uses V2 fittings only.",
    "One",
    "V2",
  );
  ["V1", "V2", "K1"].forEach((f, i) =>
    add(
      "pads-" + i,
      f + " Cheek Pad Set",
      4,
      33,
      49 + i * 10,
      "A left and right insert for the " +
        f +
        " liner. Confirm pad thickness against the original insert.",
      "15mm 20mm 25mm",
      f,
    ),
  );
  add(
    "sprint",
    "Sprint One Racing Suit",
    5,
    2,
    629,
    "Orange side panels frame a black one-piece suit. Adjust the waist belt before checking reach to the steering wheel.",
    sz,
    "",
    719,
  );
  add(
    "pace",
    "Pace GT Racing Suit",
    5,
    22,
    799,
    "Contrasting shoulder panels and a red quilted body with a wraparound belt. Check seated torso length.",
    sz,
  );
  add(
    "chicane",
    "Chicane Racing Suit",
    5,
    23,
    999,
    "A blue quilted suit with a clean white shoulder line. Compare torso and inseam measurements against your current suit.",
    sz,
  );
  add(
    "grip",
    "Grip RS Racing Gloves",
    6,
    3,
    149,
    "A red gauntlet with dark finger panels and a shaped cuff. Check hand circumference at the knuckles.",
    sz,
  );
  add(
    "vector",
    "Vector Gold Gloves",
    6,
    25,
    185,
    "Gold piping traces the seams of this long black gauntlet. A textured palm meets a long cuff.",
    sz,
  );
  add(
    "dash",
    "Dash Racing Gloves",
    6,
    34,
    119,
    "Shorter orange-trimmed cuffs sit over a contrast palm and a light wrist band.",
    sz,
    "",
    149,
  );
  add(
    "shift",
    "Shift High-Top Shoes",
    7,
    4,
    199,
    "A suede-look high top with a red side panel and an ankle strap above the laces. Sold as a pair.",
    shoe,
  );
  add(
    "heel",
    "Heel Curve Race Shoes",
    7,
    26,
    249,
    "A rounded heel and blue side sweep with a covered ankle tab. Sold as a pair.",
    shoe,
  );
  add(
    "heel-r",
    "Heel R Race Shoes",
    7,
    35,
    229,
    "Bright red ankle support with a slim white side stripe and a dark sole. Sold as a pair.",
    shoe,
  );
  for (let i = 0; i < 3; i++) {
    add(
      "under-" + i,
      ["Core Crew", "Night Crew", "Core Long"][i] + " Base Layer",
      8,
      i === 1 ? 36 : 24,
      99 + i * 30,
      [
        "A white long sleeve layer with a high neck.",
        "A close-fitting black top with contrasting seam lines.",
        "An extended hem in white designed to tuck into a base-layer bottom.",
      ][i],
      sz,
    );
    add(
      "set-" + i,
      ["Sprint", "Pace", "Chicane"][i] + " Driver Set",
      9,
      [2, 22, 23][i],
      [899, 1099, 1259][i],
      "Build a three-piece set with a separate size for the suit, gloves and shoes. All three pieces ship together.",
      "One",
      "",
      0,
      [
        ["sprint", "pace", "chicane"][i],
        ["grip", "vector", "dash"][i],
        ["shift", "heel", "heel-r"][i],
      ],
    );
    add(
      "radio-" + i,
      [
        "Signal A2 Analog Pair",
        "Signal D8 Digital Pair",
        "Signal Enduro Digital Pair",
      ][i],
      10,
      10,
      [299, 479, 650][i],
      [
        "Two analog radios for a driver and spotter.",
        "Two digital units for a two-person pit team.",
        "A digital pair for the endurance crew.",
      ][i] + " Cables and headset are separate.",
      ["One"][0],
      ["A", "D", "D"][i],
    );
    add(
      "crew-" + i,
      ["Paddock Orange Headset", "Pit Carbon Headset", "Enduro Black Headset"][
        i
      ],
      11,
      [5, 11, 11][i],
      [149, 199, 259][i],
      [
        "Bright ear cups and an adjustable boom.",
        "Carbon-look ear cups with a flexible microphone.",
        "A wired over-head headset for the second crew position.",
      ][i] + " Check the radio interface.",
      "One",
      i ? "D" : "A",
    );
    add(
      "mic-" + i,
      ["Stage Helmet Audio", "Circuit Helmet Audio", "Tour Helmet Audio"][i],
      12,
      13,
      79 + 20 * i,
      "Twin ear pads and a boom microphone with a " +
        ["standard analog", "digital harness", "digital touring"][i] +
        " lead.",
      "One",
      i ? "D" : "A",
    );
  }
  add(
    "straight",
    "Straight Car Cable",
    13,
    14,
    124,
    "Straight lead for a short cable run. Verify both ends against the radio and helmet connections.",
    "One",
    "A+D",
  );
  add(
    "coil",
    "Coil Car Cable",
    13,
    12,
    149,
    "A coiled section provides extra cable length between the team radio and car.",
    "One",
    "A+D",
  );
  add(
    "push",
    "Steering PTT Switch",
    13,
    15,
    89,
    "A red push-to-talk button with a clamp for the steering wheel.",
    "One",
    "A+D",
  );
  add(
    "kart-s",
    "Track Junior Kart Suit",
    14,
    23,
    299,
    "Blue kart suit with a youth-specific sizing run. Use the junior chart.",
    "128 140 152 164",
  );
  add(
    "kart-g",
    "Kart Control Gloves",
    15,
    34,
    69,
    "An orange and black pair sized for adult kart drivers.",
    sz,
  );
  add(
    "kart-b",
    "Kart Sprint Shoes",
    16,
    35,
    139,
    "A red karting high top with an ankle tab. Sold as a pair.",
    shoe,
  );
  add(
    "lean",
    "Lean R Leather Suit",
    17,
    19,
    1600,
    "A one-piece track suit in black and yellow with contrasting knee sliders. Air vest and gloves are separate. Confirm vest compatibility before use.",
    us,
  );
  add(
    "line",
    "Line RS Leather Suit",
    17,
    20,
    1785,
    "White panels and red accents follow a pre-curved riding position. Includes knee sliders. No air vest included.",
    us,
  );
  add(
    "gauntlet",
    "Aero Moto Gauntlets",
    18,
    21,
    249,
    "Long wrist coverage and a dark knuckle panel over a red leather body. Verify sleeve overlap when seated.",
    sz,
  );
  add(
    "bucket",
    "Contour Race Seat",
    19,
    9,
    1249,
    "A black bucket with red harness openings. Confirm bracket, shell dimensions and belt path before installation. Freight delivery.",
    "Regular Wide",
  );
  add(
    "neck",
    "Arc Neck Restraint",
    20,
    6,
    499,
    "A U-shaped frame with padded shoulder surfaces. Confirm belt arrangement, angle and anchor compatibility with a trained fitter.",
    "M L",
  );
  add(
    "six",
    "Six-Point Harness",
    21,
    27,
    399,
    "A red six-strap arrangement with a central buckle. Confirm mounting geometry with a qualified installer.",
  );
  add(
    "paddock-3",
    "Paddock 3 Headset",
    11,
    5,
    179,
    "Orange ear cups and a boom microphone for a crew station. Check the radio and headset connectors before pairing.",
    "One",
    "A",
  );

  products.push({
    ...products[1],
    slug: "archived",
    name: "Earlier edition",
    status: "Draft",
    was: 166000,
    end: 1,
    variants: [{ id: "OLD-58", size: "58", stock: 0 }],
  });
  return products;
}
export const isFreightItem = (p?: Product) =>
  p?.cat === "vehicle-safety/seats" && p.sourceModel !== "Seat Back Brace";
export const byId = (all: Product[], id: string) =>
  all.find((p) => p.variants.some((v) => v.id === id));
export function stock(p: Product, all: Product[]) {
  return p.components
    ? Math.min(
        p.variants.reduce((n, v) => n + v.stock, 0),
        ...p.components.map(
          (s) =>
            all
              .find((x) => x.slug === s)
              ?.variants.reduce((n, v) => n + v.stock, 0) || 0,
        ),
      )
    : p.variants.reduce((n, v) => n + v.stock, 0);
}
export function matching(a: string, b: string) {
  return !a || !b
    ? "Check with us"
    : a.split("+").some((v) => b.split("+").includes(v))
      ? "Documented match"
      : "Incompatible";
}
export function group(p: Product, key: string) {
  return (
    !key ||
    key === "shop" ||
    key === "search" ||
    p.cat === key ||
    p.cat.startsWith(key + "/") ||
    (key === "karting" && p.cat === "helmets/karting") ||
    (key === "sale" &&
      (p.selectedSku
        ? p.variants.some((v) => !!v.was && !!v.price && v.was > v.price)
        : !!p.was && p.was > activePrice(p))) ||
    key === brandPath(p.brand)
  );
}
export const listPath = (k: string) =>
  k === "shop" ||
  k === "search" ||
  Object.hasOwn(nav, k) ||
  Object.hasOwn(leaves, k) ||
  k === "sale" ||
  k.startsWith("brands/");
export const titleFor = (k: string) =>
  brandFor(k)?.name ||
  (Object.hasOwn(nav, k) ? nav[k] : "") ||
  (Object.hasOwn(leaves, k) ? leaves[k] : "") ||
  (
    {
      shop: "All equipment",
        "motorcycle/jackets": "Motorcycle jackets",
        "motorcycle/helmet-styles": "Motorcycle helmets by style",
      cart: "Shopping cart",
      contact: "Contact us",
      about: "About Apex Relay",
      shipping: "Shipping & delivery",
      returns: "Returns & refunds",
      warranty: "Warranty & product issues",
      payments: "Payment methods",
      privacy: "Privacy policy",
      terms: "Terms of sale",
      support: "Customer support",
      "returns/start": "Start a return",
      "orders/track": "Track an order",
      "guides/seat-fit": "Vehicle safety fit guide",
      "guides/helmet-fit": "Helmet fit",
      "guides/driver-sizing": "Driver sizing",
      "guides/radio-connections": "Radio connections",
      "guides/motorcycle-fit": "Motorcycle fit",
      search: "Search results",
      sale: "Sale",
      "fit-guides": "Fit guides",
      "communications/kit-builder": "Build a radio kit",
      "motorcycle/custom": "Custom motorcycle suit",
      "order-confirmation": "Order confirmation",
    } as Record<string, string>
  )[k] ||
  k
    .split("/")
    .pop()!
    .replaceAll("-", " ")
    .replace(/^./, (c) => c.toUpperCase());
export function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/\b(boots|boot)\b/g, "shoes")
    .replace(/radios/g, "radio")
    .replace(/helmets/g, "helmet")
    .replace(/[^a-z0-9]/g, "");
}
export function search(p: Product, q: string) {
  const content = productContent(p);
  const s = normalize(
    [
      content.title,
      ...content.tags,
      p.fit,
      p.system,
      p.name,
      p.brand,
      p.sourceModel,
      p.slug,
      p.cat,
      leaves[p.cat],
      p.color,
      ...p.variants.map((v) => v.id),
    ].join(" "),
  );
  return q
    .trim()
    .slice(0, 180)
    .split(/\s+/)
    .every((w) => s.includes(normalize(w)));
}

// An exact SKU search should show and link to that option, even if a
// different option in the same family is cheaper or has more stock.
export function searchOffer(p: Product, q: string): Product | undefined {
  const query = q.trim().toLowerCase();
  if (!query) return p;
  const match = p.variants.find((v) => v.id.toLowerCase() === query);
  if (match)
    return selectOffer(
      { ...p, selectedSku: match.id, variants: [match] },
      match,
    );
  return search(p, q) ? p : undefined;
}
