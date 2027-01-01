import {
  type Product,
  type Variant,
  isFreightItem,
  skuPrice,
  pathFor,
} from "./catalog";
import { ecomId } from "./ecom-catalog";
import { sizeLabel } from "./size-options";
import { checkGTIN } from "./channel";
import verified from "./verified-parts.json";

// Source URLs in verified-parts identify the exact manufacturer item or
// distributor size chart. Never derive a barcode from an internal SKU.
type Part = { mpn: string; gtin?: string };
const references: Record<
  string,
  { brand: string; color: string; options: Record<string, Part> }
> = verified;
function merchantBarcode(value: string) {
  const prefix =
    value.length === 12
      ? "0" + value
      : value.length === 14
        ? value.slice(1)
        : value;
  return checkGTIN(value) && !/^(?:02|04|05|2|98|99)/.test(prefix);
}
export function identifiersFor(
  p: Product,
  v: Variant,
  color: string,
  row: { mpn?: string | null; gtin?: string | null },
) {
  const ref = Object.hasOwn(references, p.slug)
    ? references[p.slug]
    : undefined;
  const exact =
    ref?.brand === p.brand &&
    ref.color.toLowerCase() === color.trim().toLowerCase() &&
    Object.hasOwn(ref.options, v.size)
      ? ref.options[v.size]
      : undefined;
  const remote = row.mpn?.trim();
  const part =
    remote &&
    remote !== v.id &&
    remote.length <= 70 &&
    !/[<>\p{Cc}]/u.test(remote) &&
    /[\p{L}\p{N}]/u.test(remote) &&
    !/^(?:AR-\d+-\d+|N[/. ]?A|none|null|unknown|not available|tbd|0+|placeholder|test)$/i.test(
      remote,
    ) &&
    !/^(?:MPN|[A-Z]{2,4}-[A-Z0-9]{1,8})-[A-F0-9]{4}$/.test(remote)
      ? remote
      : undefined;
  const barcode = row.gtin?.trim();
  // An explicit ECOM change may represent a newly sourced revision. Do
  // not pair the old item's identifiers with conflicting or invalid data.
  const conflict =
    (part && part !== exact?.mpn) || (barcode && barcode !== exact?.gtin);
  return {
    mpn: part || (!conflict ? exact?.mpn : undefined),
    gtin: barcode
      ? merchantBarcode(barcode)
        ? barcode
        : undefined
      : !conflict
        ? exact?.gtin
        : undefined,
  };
}

function optionFor(p: Product, v: Variant) {
  if (p.variants.length < 2 || v.size === "One") return;
  if (p.slug === "racecom-single-radio-headset")
    return { name: "Headband", value: v.size };
  if (p.slug === "racecom-integrated-radio-box")
    return { name: "Connector", value: v.size };
  if (/^Expiry [0-9]{4}$/.test(v.size))
    return { name: "Expiry year", value: v.size.slice(7) };
}

export function variantAttributes(p: Product, v: Variant) {
  const variantOption = optionFor(p, v);
  const sized =
    v.size !== "One" &&
    !/^Expiry\b/i.test(v.size) &&
    !p.cat.startsWith("communications/");
  const system = ["EU", "US"].includes(p.system) ? p.system : undefined;
  const apparel = /\/(shoes|suits|base-layers|gloves)$/.test(p.cat);
  const youth =
    /\b(youth|junior|kids?)\b/i.test(p.name) ||
    (p.slug === "omp-ks-3-karting-shoes" && ["32", "34"].includes(v.size));
  const gender = /\bwomen['’]?s\b/i.test(p.name)
    ? "female"
    : /\bmen['’]?s\b/i.test(p.name)
      ? "male"
      : "unisex";
  const dual = v.size.match(/^EU (\d+) \/ US (\d+(?:-\d+)?)$/);
  return {
    ...(variantOption && { variantOption, groupTitle: p.name }),
    ...(sized && {
      size: dual?.[1] || (system ? v.size : sizeLabel(p, v.size)),
      system: dual ? "EU" : system,
    }),
    ...(apparel && {
      gender: p.gender || gender,
      ageGroup: p.ageGroup || (youth ? "kids" : "adult"),
    }),
    ...(p.cat.endsWith("/shoes") && { category: "187" }),
  };
}

// Only public offer data crosses the store boundary. ECOM keeps its own stable
// item IDs. Do not export customers, physical counts, receipts or order state.
export function merchantOptions(
  products: Product[],
  storeId: string,
  checkout: boolean,
) {
  return products
    .filter((p) => p.status === "Published" && !p.components)
    .flatMap((p) =>
      p.variants
        .filter((v) => v.listing)
        .map((v) => ({
          id: ecomId(storeId, "products", v.id),
          path: pathFor(p, v.id),
          sku: v.id,
          available: checkout && v.stock > 0,
          price: skuPrice(p, v.id),
          shipping: isFreightItem(p) ? "race_seat_freight" : "parcel",
          mpn: v.mpn && v.mpn !== v.id ? v.mpn : undefined,
          gtin: v.gtin && merchantBarcode(v.gtin) ? v.gtin : undefined,
          ...variantAttributes(p, v),
        })),
    );
}
