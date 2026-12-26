import { configuredOrigin } from "./publication";
export const apexStoreId = "1359cfac-a36c-4e62-ba46-2aae88164181";
export function linkedSeller() {
  return (
    configuredOrigin() === "https://www.apexrelaysports.com" &&
    process.env.APEX_ECOM_STORE_ID === apexStoreId
  );
}
// Invoice orders use the store's manual bank reconciliation. This switch does
// not enable a Stripe gateway or publish bank account details.
export function invoiceEnabled() {
  return (
    linkedSeller() &&
    process.env.APEX_INVOICE_ORDERS === "true" &&
    !!process.env.APEX_ADMIN_KEY?.trim() &&
    (process.env.APEX_SECRET?.length || 0) >= 32 &&
    process.env.APEX_LIVE_PAYMENTS !== "true"
  );
}

export function sellerTaxRates(): Record<string, number> {
  return linkedSeller() ? { OR: 0 } : {};
}
