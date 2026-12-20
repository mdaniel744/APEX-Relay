import { brandPath, brandFor } from "./brands";
import { type Product, leaves, nav, titleFor } from "./catalog";

export const PAGE_SIZE = 12;

type Collection = {
  title: string;
  description: string;
};

const copy: Record<string, Collection> = {
  "motorcycle/helmets": {
    title: "Off-road motorcycle helmets",
    description:
      "Compare FLY Racing Kinetic and Formula helmets by size, shell construction and finish for off-road riding.",
  },
  shop: {
    title: "Motorsport equipment",
    description:
      "Shop racing helmets, driver apparel, karting gear, motorcycle leathers and pit radios. Narrow the range by size, brand or component.",
  },
  sale: {
    title: "Racing gear on sale",
    description:
      "See current reductions on motorsport equipment. Choose a model to check which sizes and finishes are still available.",
  },
  search: {
    title: "Search racing equipment",
    description:
      "Find gear by product name, model code, brand or part number. Select a size or color to narrow your results.",
  },
  helmets: {
    title: "Racing helmets & accessories",
    description:
      "Compare full-face, open-face and karting helmets, then find a replacement visor or cheek pad set by matching the model code.",
  },
  "helmets/auto/full-face": {
    title: "Full-face racing helmets",
    description:
      "Filter full-face racing helmets by brand, finish and head circumference. Open a model to check the size options and matching shield.",
  },
  "helmets/auto/open-face": {
    title: "Open-face racing helmets",
    description:
      "Explore peak and ear cup designs on open-face helmets, including a rally option with a microphone boom position for stage communication.",
  },
  "helmets/karting": {
    title: "Kart racing helmets",
    description:
      "Compare karting helmets by head circumference, shell graphics and shield finish. Check the exact helmet model when choosing replacement parts.",
  },
  "helmets/visors": {
    title: "Racing helmet visors & shields",
    description:
      "Compare clear, mirrored and tinted racing shields. Match the shield to your helmet model and pivot hardware before ordering.",
  },
  "helmets/parts": {
    title: "Helmet cheek pads & parts",
    description:
      "Find cheek pads, air intakes and pivot kits by helmet brand. Check the model and pad thickness against your original parts.",
  },
  "driver-gear": {
    title: "Auto racing driver gear",
    description:
      "Build your track outfit with a racing suit, gloves, shoes and base layers. Filter by brand, size and color to find gear in stock.",
  },
  "driver-gear/suits": {
    title: "Auto racing suits",
    description:
      "Browse one-piece driver suits in black, red and blue. Compare the waist, shoulder and torso details against your seated driving position.",
  },
  "driver-gear/gloves": {
    title: "Auto racing gloves",
    description:
      "Compare short cuffs and long gauntlets for the cockpit. Use your hand measurements and suit sleeve length to narrow the selection.",
  },
  "driver-gear/shoes": {
    title: "Auto racing shoes",
    description:
      "Compare racing shoes by heel shape, ankle coverage and closure. Filter by US or EU size to find the right pair for your next event.",
  },
  "driver-gear/base-layers": {
    title: "Racing base layers",
    description:
      "Choose a long-sleeve layer for under your driving suit. Compare neck height, hem length and seam placement in white or black.",
  },
  "driver-gear/bundles": {
    title: "Racing suit, glove & shoe sets",
    description:
      "Build a three-piece driver outfit. Choose the suit and glove sizes independently, then select your shoe size from the EU range.",
  },
  communications: {
    title: "Race team communications",
    description:
      "Plan a radio connection between the cockpit and pit wall. Explore radio pairs, headsets, helmet audio kits and in-car wiring.",
  },
  "communications/radios": {
    title: "Two-way racing radios",
    description:
      "Compare analog and digital radio pairs for drivers and pit crews. Match the radio interface to your existing headset and cables.",
  },
  "communications/crew": {
    title: "Pit crew radio headsets",
    description:
      "Find a crew headset with a boom microphone for the pit wall. Filter by radio interface to compare headsets for your team.",
  },
  "communications/helmet-kits": {
    title: "Helmet audio kits",
    description:
      "Compare in-helmet ear pads and boom microphones for stage, circuit and touring use. Check the lead against your radio harness.",
  },
  "communications/car": {
    title: "In-car radio cables & switches",
    description:
      "Choose a straight or coiled cable for the cockpit and explore steering wheel push-to-talk switches for your race radio setup.",
  },
  karting: {
    title: "Karting helmets & racewear",
    description:
      "Find kart helmets, junior race suits, driving gloves and high-top shoes. Check the size system on each item before combining your kit.",
  },
  "karting/suits": {
    title: "Karting suits",
    description:
      "Browse adult and youth karting suits. Compare the size chart for each model with the driver’s measurements before choosing a size.",
  },
  "karting/gloves": {
    title: "Karting gloves",
    description:
      "Find adult kart racing gloves by hand size, then check how the cuffs sit with your race suit while you hold the wheel.",
  },
  "karting/shoes": {
    title: "Kart racing shoes",
    description:
      "Browse kart shoes by US or EU size. Compare ankle support, fastening and sole profiles across the available models.",
  },
  motorcycle: {
    title: "Motorcycle racing gear",
    description:
      "Explore off-road helmets, one-piece leather suits and motorcycle gloves. Filter by size or request a fitting for a custom track suit.",
  },
  "motorcycle/suits": {
    title: "Motorcycle racing suits",
    description:
      "Compare one-piece leather track suits in US sizes. Review riding posture, knee slider details and options for a custom fit.",
  },
  "motorcycle/gloves": {
    title: "Motorcycle racing gloves",
    description:
      "Shop leather motorcycle gauntlets by size and finish. Compare the wrist coverage with the sleeves of your riding suit.",
  },
  "vehicle-safety": {
    title: "Race seats, harnesses & restraints",
    description:
      "Explore racing seats, head and neck restraints and harnesses together. Check mounting and fit requirements with a qualified installer.",
  },
  "vehicle-safety/seats": {
    title: "Racing bucket seats",
    description:
      "Compare regular and wide bucket seats. Gather shell, bracket and cockpit measurements for your installer before arranging freight delivery.",
  },
  "vehicle-safety/restraints": {
    title: "Head & neck restraints",
    description:
      "Explore head and neck restraint sizes and shoulder pad details. Ask your fitter to review the belt path, seating angle and helmet anchors.",
  },
  "vehicle-safety/harnesses": {
    title: "Racing harnesses",
    description:
      "Compare racing harnesses by belt layout, buckle and expiry year. Confirm seat and mounting compatibility with your installer."
  },
  "brands/vector": {
    title: "Vector helmets & accessories",
    description:
      "Browse Vector helmets for auto racing and karting. Match the code on your shell to replacement shields and cheek pad sets.",
  },
  "brands/pitline": {
    title: "Pitline driver apparel",
    description:
      "Compare Pitline driving suits, gloves, shoes and base layers. Choose individual pieces or build a complete driver set in mixed sizes.",
  },
  "brands/arcform": {
    title: "Arcform race communications",
    description:
      "Explore Arcform radio pairs and the headsets, helmet leads, cables and switches that connect the pit crew with the driver.",
  },
  "brands/kinetic": {
    title: "Kinetic karting gear",
    description:
      "Browse Kinetic kart apparel by size, from a junior suit to adult driving gloves and high-top shoes for the kart circuit.",
  },
  "brands/switchback": {
    title: "Switchback motorcycle leathers",
    description:
      "See Switchback track suits and gauntlets together. Compare suit finishes, knee slider details and cuff coverage for your riding position.",
  },
  "brands/holdfast": {
    title: "Holdfast cockpit equipment",
    description:
      "Compare the Holdfast bucket seat, six-point harness and neck restraint. Review sizes and mounting details with your fitting team.",
  },
};

export function collectionContent(route: string, all: Product[]): Collection {
  if (Object.hasOwn(copy, route)) return copy[route];
  const profile = brandFor(route);
  if (profile) return { title: profile.name, description: profile.description };
  const brand = all.find((p) => route === brandPath(p.brand))?.brand;
  const title = brand ? brand + " racing gear" : titleFor(route);
  return {
    title,
    description:
      "Browse " +
      title +
      " at Apex Relay. Compare available sizes, product details and prices to find the right equipment for your next track day.",
  };
}

const adjacent: Record<string, string[]> = {
  "helmets/auto/full-face": [
    "helmets/visors",
    "helmets/parts",
    "communications/helmet-kits",
  ],
  "helmets/auto/open-face": [
    "communications/helmet-kits",
    "communications/radios",
  ],
  "helmets/karting": ["karting/suits", "karting/gloves", "karting/shoes"],
  "helmets/visors": ["helmets/auto/full-face", "helmets/parts"],
  "helmets/parts": [
    "helmets/auto/full-face",
    "helmets/karting",
    "helmets/visors",
  ],
  helmets: ["driver-gear", "communications/helmet-kits"],
  "driver-gear": ["helmets", "vehicle-safety"],
  communications: ["helmets/auto/open-face", "helmets/auto/full-face"],
  karting: ["helmets/parts", "helmets/karting"],
  motorcycle: ["motorcycle/suits", "motorcycle/gloves"],
  "vehicle-safety": ["helmets/auto/full-face", "driver-gear"],
  sale: ["shop", "brands"],
};

// Keep cross-links useful when a category or its entire department is unpublished.
export function relatedCollections(route: string, all: Product[]) {
  const root = route.split("/")[0];
  const paths =
    adjacent[route] ??
    (Object.hasOwn(nav, root)
      ? Object.keys(leaves).filter(
          (path) => path.startsWith(root + "/") && path !== route,
        )
      : ["shop", "brands", "special-orders"].filter(
          (path) => path !== route && !route.startsWith(path + "/"),
        ));
  return paths
    .filter(
      (path) =>
        !(Object.hasOwn(nav, path) || Object.hasOwn(leaves, path)) ||
        all.some((p) => p.cat === path || p.cat.startsWith(path + "/")),
    )
    .slice(0, 3);
}

export function collectionGuide(route: string, all: Product[]) {
  const dept = route.startsWith("brands/")
    ? all.find((p) => brandPath(p.brand) === route)?.cat.split("/")[0]
    : route.split("/")[0];
  if (dept === "helmets") return ["Helmet fit guide", "/guides/helmet-fit"];
  if (dept === "driver-gear" || dept === "karting")
    return ["Driver sizing guide", "/guides/driver-sizing"];
  if (dept === "communications")
    return ["Radio connections", "/guides/radio-connections"];
  if (dept === "motorcycle")
    return ["Motorcycle fit guide", "/guides/motorcycle-fit"];
  if (dept === "vehicle-safety")
    return ["Vehicle safety fit guide", "/guides/seat-fit"];
  return ["Fit guides", "/fit-guides"];
}
