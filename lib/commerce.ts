import {
  isFreightItem,
  Product,
  Line,
  byId,
  skuPrice,
  matching,
} from "./catalog";
export const states =
  "AL AZ AR CA CO CT DE FL GA ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(
    " ",
  );
export type Address = {
  name: string;
  email: string;
  address: string;
  extra: string;
  city: string;
  state: string;
  zip: string;
  country?: string;
  company?: string;
  phone?: string;
};
export type PaymentMode = "offline" | "test" | "live" | "invoice";
export const CRYPTO_LIMIT_CENTS = 1_000_000;
export type PaymentMethod = "card" | "bank" | "crypto";
export type PaymentOptions = {
  card: PaymentMode;
  bank: "offline" | "live" | "invoice";
  crypto: PaymentMode;
};
export type BankInstructions = {
  beneficiary: string;
  bankName: string;
  routingNumber: string;
  accountNumber: string;
  note?: string;
};
export type Order = {
  ecomStoreId?: string;
  method?: PaymentMethod;
  invoiceSeller?: import("./business").PublicContact;
  bankFingerprint?: string;
  bankReceipt?: { referenceHash: string; recordedAt: number; amount: number };

  id: string;
  owner: string;
  address: Address;
  billing?: Address;
  created: number;
  totals: ReturnType<typeof quote>;
  key: string;
  requestHash: string;
  payment: PaymentMode;
  checkoutSession?: string;
  pendingIntent?: string;
  state: string;
  tracking?: string;
  refund: number;
  refunds?: Record<string, number>;
  beforeRefund?: string;
  returned?: string[];
  intent?: string;
  expires: number;
  policy: string;
};
export type RecordLine = {
  id: string;
  qty: number;
  name: string;
  size: string;
  color: string;
  price: number;
  photo: number;
  image?: string;
  parts: string[];
  skus: string[];
};
export const deliveryDays = {
  Ground: "3-7",
  Express: "2-3",
  Freight: "6-12",
} as const;
export const freeGroundMinimum = 30000;
// Reservations and a local preview do not require a tax quote. A purchase does.
export function deliveryRegions(
  methods: PaymentOptions,
  rates: Record<string, number>,
) {
  if (!Object.values(methods).some((m) => m === "invoice" || m === "live"))
    return states;
  return states.filter(
    (s) => Number.isInteger(rates[s]) && rates[s] >= 0 && rates[s] <= 10000,
  );
}
export function deliveryArea(regions: string[]) {
  if (regions.length === states.length)
    return "the 48 contiguous states and Washington, DC";
  if (regions.length === 1 && regions[0] === "OR") return "Oregon";
  return regions.join(", ");
}
export function supportedZip(zip: string, regions: string[]) {
  if (
    !/^\d{5}(-\d{4})?$/.test(zip) ||
    /^(00[679]|96[6789]|99[5-9]|000)/.test(zip)
  )
    return false;
  return (
    regions.length > 0 &&
    (regions.length !== 1 || regions[0] !== "OR" || /^97[0-9]/.test(zip))
  );
}
export function delivery(sub: number, freight: boolean, express: boolean) {
  return freight ? 14900 : express ? 2995 : sub >= freeGroundMinimum ? 0 : 1295;
}
export function quote(
  all: Product[],
  cart: Line[],
  zip: string,
  region: string,
  express = false,
  taxRates: Record<string, number> = {},
) {
  if (!cart.length) throw Error("Your cart is empty.");
  if (!states.includes(region) || !supportedZip(zip, states))
    throw Error("Choose a supported US delivery address.");
  const usage: Record<string, number> = {};
  let freight = false;
  function use(id: string, qty: number) {
    const p = byId(all, id);
    if (!p || p.status !== "Published")
      throw Error("One item is no longer listed. Remove it and try again.");
    const v = p.variants.find((x) => x.id === id)!;
    usage[id] = (usage[id] || 0) + qty;
    if (v.stock < usage[id])
      throw Error(
        p.name +
          " · " +
          v.size +
          " has only " +
          v.stock +
          " available. Review your cart.",
      );
    return { p, v };
  }
  const lines = cart.map(({ id, qty, parts = [] }): RecordLine => {
    if (!Number.isInteger(qty) || qty < 1 || qty > 20)
      throw Error("Choose a quantity from 1 to 20.");
    const { p, v } = use(id, qty);
    if (isFreightItem(p)) freight = true;
    if ((p.components?.length || 0) !== parts.length)
      throw Error("Select each component of this set.");
    const labels = parts.map((part, i) => {
      const { p: child, v: opt } = use(part, qty);
      if (child.slug !== p.components![i])
        throw Error("Invalid set component.");
      return child.name + " · " + opt.size;
    });
    return {
      id,
      qty,
      name: v.listing?.name ?? p.name,
      size: v.size,
      color: v.listing?.color ?? p.color,
      price: skuPrice(p, id),
      photo: p.photo,
      image: v.listing?.images[0],
      parts: labels,
      skus: parts,
    };
  });
  if (express && freight)
    throw Error("Express delivery is unavailable for seats.");
  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0),
    shipping = delivery(subtotal, freight, express),
    rate = taxRates[region],
    taxPending = !Number.isInteger(rate) || rate < 0 || rate > 10000,
    tax = taxPending ? 0 : Math.round((subtotal * rate) / 10000);
  return {
    subtotal,
    shipping,
    tax,
    taxPending,
    freight,
    express,
    total: subtotal + shipping + tax,
    lines,
    usage,
  };
}
export function move(
  all: Product[],
  usage: Record<string, number>,
  delta: 1 | -1,
) {
  for (const [id, qty] of Object.entries(usage)) {
    const v = byId(all, id)?.variants.find((x) => x.id === id);
    if (!v || v.stock + delta * qty < 0) throw Error("Inventory changed.");
    v.stock += delta * qty;
  }
}
export function kitValid(all: Product[], ids: string[]) {
  const list = ids.map((i) => byId(all, i));
  return (
    list.length >= 5 &&
    list.filter((v) => v?.cat === "communications/radios").length === 1 &&
    list.every(
      (v) =>
        v &&
        matching(
          list.find((q) => q?.cat === "communications/radios")?.fit || "",
          v.fit,
        ) === "Documented match",
    )
  );
}
export function expire(products: Product[], orders: Order[]) {
  for (const o of orders)
    // Card payment may already have succeeded while its webhook is in transit.
    // Bound sessions are released by Stripe's verified expiry event instead.
    if (
      o.state === "Pending" &&
      !o.checkoutSession &&
      o.expires <= Date.now()
    ) {
      if (!o.ecomStoreId) move(products, o.totals.usage, 1);
      o.state = "Expired";
    }
}
export function finish(o: Order) {
  if (o.state === "Pending") {
    o.state = "Paid";
    return true;
  }
  return false;
}
export function cancel(all: Product[], o: Order) {
  if (
    o.state !== "Pending" ||
    (o.payment !== "offline" && o.payment !== "invoice") ||
    o.bankReceipt ||
    o.intent ||
    o.checkoutSession
  )
    throw Error(
      "Only unpaid orders without a card session can be canceled here.",
    );
  if (!o.ecomStoreId) move(all, o.totals.usage, 1);
  o.state = "Canceled";
}
