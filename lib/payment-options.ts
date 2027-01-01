import { createHash } from "node:crypto";
import { z } from "zod";
import {
  type BankInstructions,
  type Order,
  type PaymentOptions,
  finish,
} from "./commerce";
import {
  checkoutOrigin,
  cryptoMode,
  paymentMode,
  salesTaxRates,
} from "./payments";
import { catalogVerified, configuredOrigin, publicStore } from "./publication";
import { invoiceEnabled, linkedSeller } from "./seller";
import { audit, notice, type State } from "./storage";

const bankSchema = z.object({
  beneficiary: z.string().trim().min(2).max(140),
  bankName: z.string().trim().min(2).max(140),
  routingNumber: z
    .string()
    .trim()
    .regex(/^\d{9}$/)
    .refine(
      (s) =>
        !/^0+$/.test(s) &&
        [...s].reduce((t, d, i) => t + Number(d) * [3, 7, 1][i % 3], 0) % 10 ===
          0,
    ),
  accountNumber: z
    .string()
    .trim()
    .regex(/^\d{4,17}$/)
    .refine((s) => !/^0+$/.test(s)),
  note: z.string().trim().max(320).optional(),
});

// The browser receives only availability flags before checkout. A pending
// order is pinned to one destination. Never redirect an existing order to
// replacement bank details after a configuration change.
function bankDestination(): BankInstructions | undefined {
  if (
    process.env.APEX_BANK_TRANSFER_ENABLED !== "true" ||
    process.env.APEX_LIVE_PAYMENTS !== "true" ||
    !catalogVerified() ||
    !checkoutOrigin().startsWith("https://") ||
    !process.env.APEX_ADMIN_KEY?.trim() ||
    (process.env.APEX_SECRET?.length || 0) < 32
  )
    return;
  const check = bankSchema.safeParse({
    beneficiary: process.env.APEX_BANK_BENEFICIARY,
    bankName: process.env.APEX_BANK_NAME,
    accountNumber: process.env.APEX_BANK_ACCOUNT_NUMBER,
    routingNumber: process.env.APEX_BANK_ROUTING_NUMBER,
    note: process.env.APEX_BANK_NOTE || undefined,
  });
  return check.success ? check.data : undefined;
}
export function customerCheckout() {
  return (
    !!configuredOrigin() ||
    publicStore() ||
    process.env.APEX_LIVE_PAYMENTS === "true"
  );
}
export function paymentOptions(): PaymentOptions {
  if (invoiceEnabled() && Object.keys(salesTaxRates()).length > 0)
    return { bank: "invoice", card: "offline", crypto: "offline" };
  return {
    card: paymentMode(),
    bank: bankDestination() ? "live" : "offline",
    crypto: cryptoMode(),
  };
}
// A free hold is separate from a purchase for both SEO and the merchant feed.
export function acceptsOrders() {
  return Object.values(paymentOptions()).some(
    (mode) => mode === "live" || mode === "invoice",
  );
}
export function holdsOnly() {
  return (
    linkedSeller() &&
    paymentOptions().bank !== "invoice" &&
    process.env.APEX_LIVE_PAYMENTS !== "true" &&
    !publicStore()
  );
}
export function canOffer(mode: string) {
  return (
    mode === "live" ||
    (mode === "invoice" && invoiceEnabled()) ||
    (!customerCheckout() && (mode === "test" || mode === "offline"))
  );
}
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
export function bankFingerprint() {
  const bank = bankDestination();
  return bank ? digest(JSON.stringify(bank)) : undefined;
}
export function bankInstructions(o: Order) {
  if (
    o.method !== "bank" ||
    o.payment !== "live" ||
    o.state !== "Pending" ||
    o.totals.taxPending ||
    o.expires <= Date.now() ||
    !o.bankFingerprint
  )
    return;
  const bank = bankDestination();
  if (bank && digest(JSON.stringify(bank)) === o.bankFingerprint) return bank;
}
export function settledForShipping(o: Order) {
  return (
    (o.payment === "live" ||
      (o.payment === "invoice" && !!o.invoiceSeller && o.method === "bank")) &&
    (o.method === "bank"
      ? !!o.bankReceipt && o.bankReceipt.amount === o.totals.total
      : !!o.intent)
  );
}
const receipt = z.object({
  id: z.string().min(1).max(50),
  reference: z
    .string()
    .trim()
    .min(4)
    .max(100)
    .regex(/^[a-zA-Z0-9 ./_-]+$/),
  amount: z.number().int().positive().safe(),
  verified: z.literal(true),
});
export function confirmBankReceipt(s: State, fields: unknown) {
  const x = receipt.parse(fields);
  const order = s.orders.find((o) => o.id === x.id);
  if (
    !order ||
    order.method !== "bank" ||
    !(
      (order.payment === "live" && order.bankFingerprint) ||
      (order.payment === "invoice" && order.invoiceSeller && order.ecomStoreId)
    ) ||
    order.totals.taxPending ||
    order.intent ||
    order.checkoutSession ||
    order.pendingIntent
  )
    throw Error("Only an issued bank transfer can be reconciled.");
  if (x.amount !== order.totals.total)
    throw Error("Match the full amount received to the order total.");
  const ref = x.reference.toUpperCase().replace(/\s+/g, "");
  if (!/[A-Z0-9]{1}/.test(ref) || ref === order.id.toUpperCase())
    throw Error("Use the bank transaction reference, not the order number.");
  const hash = digest("bank-receipt/" + ref);
  if (
    order.bankReceipt?.referenceHash === hash &&
    order.bankReceipt.amount === x.amount
  )
    return;
  if (s.orders.some((o) => o.bankReceipt?.referenceHash === hash))
    throw Error("This transfer has already been matched.");
  if (
    order.state !== "Pending" ||
    order.expires <= Date.now() ||
    order.bankReceipt
  )
    throw Error(
      "Review this transfer manually. The reservation is no longer active.",
    );
  if (!finish(order)) throw Error("Cannot reconcile this order.");
  order.bankReceipt = {
    referenceHash: hash,
    amount: x.amount,
    recordedAt: Date.now(),
  };
  delete s.backup;
  audit(
    s,
    "Admin verified bank receipt for " +
      order.id +
      " / USD " +
      (x.amount / 100).toFixed(2),
  );
  notice(s, order.address.email, "Bank transfer received " + order.id);
}
