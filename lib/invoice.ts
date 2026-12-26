import type { Address, Order } from "./commerce";
import { deliveryDays } from "./commerce";
import { money } from "./catalog";
export type Invoice = Pick<
  Order,
  | "id"
  | "created"
  | "expires"
  | "state"
  | "invoiceSeller"
  | "billing"
  | "refund"
> &
  Omit<Order["totals"], "usage">;
const date = (n: number) =>
  new Date(n).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  });
const esc = (s: unknown) =>
  String(s ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
function billTo(a?: Address) {
  return a
    ? [
        a.name,
        a.company,
        a.address,
        a.extra,
        [a.city, a.state, a.zip].filter(Boolean).join(" "),
        a.country || "United States",
      ]
        .filter(Boolean)
        .map(esc)
        .join("<br>")
    : "";
}
export function deliveryWindow(o: Pick<Invoice, "freight" | "express">) {
  return (
    deliveryDays[o.freight ? "Freight" : o.express ? "Express" : "Ground"] +
    " business days after payment confirmation"
  );
}
export function invoiceHtml(o: Invoice) {
  const seller = o.invoiceSeller;
  if (!seller || o.taxPending) throw Error("This order has no final invoice.");
  const due = o.state === "Pending" && Date.now() < o.expires;
  const status = due
    ? "Awaiting bank transfer"
    : o.state === "Pending"
      ? "Expired"
      : o.state;
  const address = [seller.company, seller.address, seller.email, seller.phone]
    .filter(Boolean)
    .map(esc)
    .join("<br>");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invoice ${esc(o.id)}</title><style>
 body{max-width:800px;margin:auto;padding:5%;color:#162132;font:15px/1.5 system-ui,sans-serif}header,section{display:flex;gap:20px;flex-wrap:wrap;justify-content:space-between}header{border-top:5px solid #da381d;padding:20px 0;border-bottom:1px solid #bcc6cc}h1,h2,p{margin:0 0 10px}section{padding:22px 0}div{max-width:100%;overflow-wrap:anywhere}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums;margin-bottom:24px}th,td{border-bottom:1px solid #dde4e9;text-align:right;padding:9px 4px}th{background:#f3f5f7}td:first-child,th:first-child{text-align:left}small{color:#475769}strong{font-size:17px}footer{border-top:1px solid #bcc6cc;margin-top:20px;padding-top:12px}@media(max-width:500px){body{font-size:12px}td{overflow-wrap:anywhere}}@media print{body{padding:0}tr{break-inside:avoid}}
 </style></head><body><header><div><h1>Apex Relay</h1>${address}</div><div><h2>Invoice · USD</h2><strong>${esc(o.id)}</strong><br>${date(o.created)}<br>${esc(status)}</div></header>
 <section><div><strong>Bill to</strong><br>${billTo(o.billing)}</div><div><strong>Delivery</strong><br>${o.freight ? "Freight" : o.express ? "Express" : "Ground"}<br>${deliveryWindow(o)}</div></section>
 <table><thead><tr><th>Item</th><th>Qty</th><th>Unit</th><th>Amount</th></tr></thead><tbody>
 ${o.lines.map((l) => `<tr><td>${esc(l.name)}<br><small>${[l.id, l.color, l.size, ...l.parts].map(esc).join(" · ")}</small></td><td>${l.qty}</td><td>${money(l.price)}</td><td>${money(l.price * l.qty)}</td></tr>`).join("")}
 ${[["Subtotal", o.subtotal], ["Shipping", o.shipping], ["Sales tax", o.tax], ["Order total", o.total], ...(o.refund ? [["Refund", o.refund]] : [])].map(([k, n]) => `<tr><td colspan="3">${k}</td><td>${money(Number(n))}</td></tr>`).join("")}
 <tr><td colspan="3"><strong>Balance due</strong></td><td><strong>${money(due ? o.total : 0)}</strong></td></tr></tbody></table>
 ${due ? `<p>Our team will email bank transfer instructions to the checkout email. Use ${esc(o.id)} as the reference. Payment must clear by ${date(o.expires)}. If you have already paid, wait for confirmation before taking any further action.</p>` : "<p>No payment is requested. Contact customer care if you have questions about this order.</p>"}
 <footer>This document reflects the order when downloaded. Check the private order link for current status. Contact ${esc(seller.email)} to confirm instructions before sending any funds.</footer></body></html>`;
}
export function downloadInvoice(o: Invoice) {
  const url = URL.createObjectURL(
    new Blob([invoiceHtml(o)], { type: "text/html;charset=utf-8" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = "Apex-Relay-Invoice-" + o.id + ".html";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
