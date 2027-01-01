"use client";
import { FormEvent, useState, useEffect } from "react";
import type { State } from "../lib/storage";
import type { SyncSummary } from "../lib/ecom-run";
import { productContent } from "../lib/product-content";
import { money, picture } from "../lib/catalog";
import { ask, message } from "./request";
import { policies } from "../lib/info";
import { ProductResearch, type HelmetCandidate } from "./research";
import { ReviewDesk } from "./reviews";
import { deliveryWindow, downloadInvoice } from "../lib/invoice";
type Panel = State & {
  candidates: HelmetCandidate[];
  liveInventory?: { sku: string; name: string; price: number; stock: number }[];
  ecom?: {
    last?: SyncSummary;
    source: "local" | "ecom" | "unavailable";
    visible: number;
    checkedAt?: number;
  };
  role: string;
  failures: { sku: string; issues: string[] }[];
};
function download(data: string, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([data]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function fields(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget));
}
const paymentDeadline = (expires: number) =>
  new Date(expires).toLocaleString("en-US", {
    dateStyle: "medium",
    timeStyle: "long",
    timeZone: "America/Los_Angeles",
  });

function paymentDraft(o: State["orders"][number]) {
  const body = [
    "Thank you for your order. We have confirmed order " + o.id + ".",
    "Your invoice total is " +
      money(o.totals.total) +
      " USD. Use " +
      o.id +
      " as your bank transfer reference. Payment must clear by " +
      paymentDeadline(o.expires) +
      ".",
    "Estimated delivery is " + deliveryWindow(o.totals) + ".",
    "If you have already transferred the funds, please wait for confirmation before taking any further action.",
  ].join("\r\n\r\n");
  return (
    "mailto:" +
    encodeURIComponent(o.address.email).replace("%40", "@") +
    "?subject=" +
    encodeURIComponent("Apex Relay • Invoice " + o.id) +
    "&body=" +
    encodeURIComponent(body + "\r\n\r\n")
  );
}
export function Admin() {
  const [s, set] = useState<Panel>(),
    [msg, note] = useState(""),
    [tab, go] = useState("Inventory"),
    [q, filter] = useState(""),
    [csv, input] = useState(""),
    [ok, enable] = useState(false),
    [slug, pick] = useState(""),
    [policy, page] = useState("shipping");
  async function load() {
    const d = await ask<Panel>("dashboard");
    set(d);
    if (d.role === "support") go("Orders");
  }
  useEffect(() => {
    load().catch(() => {});
  }, []);
  async function post(a: string, data: object = {}) {
    note("");
    try {
      const v = await ask(a, data);
      if (a === "logout") {
        set(undefined);
        return;
      }
      if (a === "xml") {
        download(v.xml, "apex-relay-internal-review.xml");
        return;
      }
      if (v.valid) {
        enable(true);
        note(v.valid + " valid rows. Review before saving.");
        return;
      }
      await load();
      note(
        a === "login"
          ? ""
          : a === "ecom-sync"
            ? "Catalog sync verified in ECOM."
            : "Saved.",
      );
      enable(false);
    } catch (e) {
      note(message(e));
    }
  }
  if (!s)
    return (
      <form
        className="narrow stack box"
        onSubmit={(e) => post("login", fields(e))}
      >
        <h1>Staff access</h1>
        <label>
          Staff access code
          <input name="code" type="password" required />
        </label>
        <button className="primary">Sign in</button>

        <p role="alert">{msg}</p>
      </form>
    );
  const p = s.products.find((x) => x.slug === slug) || s.products[0];
  const awaitingTransfers = s.orders.filter(
    (o) => o.payment === "invoice" && o.state === "Pending",
  ).length;
  const editor = p ? productContent(p) : null;
  const rows = s.products
    .flatMap((a) => a.variants.map((v) => ({ p: a, v })))
    .filter(({ p, v }) =>
      [p.name, p.brand, v.id, ...productContent(p).tags]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase()),
    );
  function parse() {
    return csv.trim().startsWith("[")
      ? JSON.parse(csv)
      : csv
          .trim()
          .split(/\r?\n/)
          .slice(1)
          .map((r) =>
            Object.fromEntries(
              csv
                .split(/\r?\n/)[0]
                .split(",")
                .map((h, i) => [h.trim(), r.split(",")[i]?.trim()]),
            ),
          );
  }
  return (
    <div className="stack admin">
      <div className="row spread">
        <h1>Store desk</h1>
        <button className="under" onClick={() => post("logout")}>
          Sign out
        </button>
      </div>
      <b>
        Store · {s.role} · {s.orders.length} orders · {s.tickets.length} tickets
      </b>
      {awaitingTransfers > 0 && (
        <div className="note">
          <button type="button" className="under" onClick={() => go("Orders")}>
            {awaitingTransfers}{" "}
            {awaitingTransfers === 1 ? "invoice awaits" : "invoices await"}{" "}
            payment
          </button>
          . Check sent mail before emailing instructions. The internal mailbox
          records events only.
        </div>
      )}
      <div className="pills">
        {[
          "Inventory",
          "Products",
          "Import",
          "Product research",
          ...(s.role === "admin" ? ["ECOM", "Reviews"] : []),
          "Homepage",
          "Business details",
          "Policies",
          "Orders",
          "Support",
          "Mailbox",
          "Google",
          "History",
        ]
          .filter(
            (v) =>
              s.role === "admin" ||
              (s.role === "catalog" &&
                ![
                  "Business details",
                  "Policies",
                  "Orders",
                  "Support",
                  "Mailbox",
                ].includes(v)) ||
              (s.role === "support" &&
                ["Orders", "Support", "Mailbox"].includes(v)),
          )
          .map((v) => (
            <button
              key={v}
              aria-pressed={v === tab}
              onClick={() => {
                go(v);
                note("");
              }}
            >
              {v}
            </button>
          ))}
      </div>
      {msg && (
        <b className="note" role="status">
          {msg}
        </b>
      )}
      {tab === "Product research" && s.role !== "support" && (
        <ProductResearch candidates={s.candidates} />
      )}
      {tab === "Reviews" && s.role === "admin" && (
        <ReviewDesk reviews={s.reviews ?? []} post={post} />
      )}
      {tab === "ECOM" && s.ecom && s.role === "admin" && (
        <section className="stack box">
          <div className="eyebrow">
            <i />
            Apex Relay / ECOM
          </div>
          <h2>Product sync</h2>
          <p role="status">
            {s.ecom.source === "ecom"
              ? "Reading from ECOM · " +
                s.ecom.visible +
                " visible SKUs · checked " +
                new Date(s.ecom.checkedAt!).toLocaleTimeString("en-US")
              : s.ecom.source === "unavailable"
                ? "ECOM is unavailable. The storefront has paused product sales."
                : "Using the local catalog."}
          </p>
          <p>
            Set the USD price, stock quantity and publication status for each
            SKU in ECOM. Active sizes appear in the shop. Zero stock displays as
            sold out. Draft and archived sizes stay hidden.
          </p>
          <button
            className="secondary"
            onClick={() => load().catch((e) => note(message(e)))}
          >
            Refresh status
          </button>
          {s.ecom.last ? (
            <>
              <h3>Last verified sync</h3>
              <p>{new Date(s.ecom.last.verifiedAt).toLocaleString("en-US")}</p>
              <div className="row wrapitems">
                <b>{s.ecom.last.brands} brands</b>
                <b>{s.ecom.last.categories} categories</b>
                <b>{s.ecom.last.families} families</b>
                <b>{s.ecom.last.variants} SKUs</b>
                <b>{s.ecom.last.media} images</b>
              </div>
              <p>
                {s.ecom.last.created} new records, {s.ecom.last.updated}{" "}
                updates, {s.ecom.last.preserved} protected records. Active
                products and dashboard edits are preserved.
              </p>
            </>
          ) : (
            <p className="note">
              No sync receipt is stored here. The workstation keeps the record
              of each verified import.
            </p>
          )}
          <p className="note">
            Catalogue import runs from the workstation: Sync-Apex-ECOM.cmd
          </p>
          <p>
            The import adds new models as drafts with zero stock. Dashboard
            changes appear automatically. Orders and payments stay in Apex
            Relay.
          </p>
        </section>
      )}
      {tab === "Inventory" && (
        <>
          <input
            placeholder="Find SKU or model"
            aria-label="Find SKU"
            value={q}
            onChange={(e) => filter(e.target.value)}
          />
          {s.liveInventory ? (
            <>
              <p role="status">
                {s.ecom?.source === "unavailable"
                  ? "Unable to load ECOM stock."
                  : "Manage prices, stock and publication in ECOM. Available units exclude Apex Relay reservations."}
              </p>
              <button
                className="secondary"
                onClick={() => load().catch((e) => note(message(e)))}
              >
                Refresh inventory
              </button>
              {!s.liveInventory.length && s.ecom?.source !== "unavailable" && (
                <p>No active SKUs are visible in the shop yet.</p>
              )}
              {s.liveInventory
                .filter((item) =>
                  (item.sku + " " + item.name)
                    .toLowerCase()
                    .includes(q.toLowerCase()),
                )
                .map((item) => (
                  <div className="row spread wrapitems" key={item.sku}>
                    <b>{item.sku}</b>
                    <span>{item.name}</span>
                    <span>{money(item.price)}</span>
                    <span>
                      {item.stock ? item.stock + " available" : "Sold out"}
                    </span>
                  </div>
                ))}
            </>
          ) : (
            <>
              <p>
                Price and listing state apply to a whole family. Stock applies
                to the individual SKU. A new price ends its promotion.
              </p>
              {rows.slice(0, 30).map(({ p, v }) => (
                <form
                  key={v.id + p.price + v.stock + p.status}
                  className="editor"
                  onSubmit={(e) => post("change", { rows: [fields(e)] })}
                >
                  <b>{v.id}</b>
                  <input type="hidden" name="sku" value={v.id} />
                  <label>
                    USD
                    <input
                      name="price"
                      defaultValue={p.price / 100}
                      step=".01"
                      type="number"
                      min="1"
                      required
                    />
                  </label>
                  <label>
                    Units
                    <input
                      name="stock"
                      type="number"
                      min="0"
                      required
                      defaultValue={v.stock}
                    />
                  </label>
                  <label>
                    Listing
                    <select name="status" defaultValue={p.status}>
                      {["Draft", "Review", "Published", "Suspended"].map(
                        (t) => (
                          <option key={t}>{t}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <button className="secondary">Save</button>
                </form>
              ))}
              <p>First 30 matches shown. Search a model to narrow the list.</p>
            </>
          )}
        </>
      )}
      {s.liveInventory && ["Products", "Import"].includes(tab) && (
        <p className="note">
          These are local catalog records for preparing imports. Edit active
          listings in ECOM.
        </p>
      )}
      {tab === "Products" && p && (
        <>
          <select
            aria-label="Product"
            value={p.slug}
            onChange={(e) => pick(e.target.value)}
          >
            {s.products.map((x) => (
              <option key={x.slug} value={x.slug}>
                {x.name}
              </option>
            ))}
          </select>
          <form
            className="stack box"
            key={p.slug}
            onSubmit={(e) => post("content", { ...fields(e), slug: p.slug })}
          >
            <img
              width={170}
              src={picture(p.photo)}
              alt={editor?.imageAlt}
              title={editor?.imageTitle}
            />
            {p.demo && (
              <p>
                Supplier details and commercial image rights need verification
                before live sales.
              </p>
            )}
            <label>
              Product name
              <input name="name" defaultValue={p.name} />
            </label>
            <label>
              Short description
              <textarea name="desc" rows={4} defaultValue={p.desc} />
            </label>
            <p>
              Interface {p.fit || "unverified"} · Components{" "}
              {p.components?.join(", ") || "none"}
            </p>

            {editor && (
              <>
                <h3>Product SEO</h3>
                <div className="seo-preview">
                  <small>/products/{p.slug}</small>
                  <b>{editor.metaTitle} | Apex Relay</b>
                  <p>{editor.metaDescription}</p>
                </div>
                <p>
                  Each blank field uses the catalog text shown as its
                  placeholder. Save a custom value to override it.
                </p>
                <label>
                  Product heading
                  <input
                    name="title"
                    placeholder={editor.title}
                    defaultValue={p.editorial?.title}
                    maxLength={130}
                  />
                </label>
                <label>
                  Full description
                  <textarea
                    name="description"
                    rows={5}
                    defaultValue={p.editorial?.description}
                    placeholder={editor.description}
                    maxLength={3200}
                  />
                </label>
                <div className="quality-grid">
                  <label>
                    Page title
                    <input
                      name="metaTitle"
                      placeholder={editor.metaTitle}
                      defaultValue={p.editorial?.metaTitle}
                      maxLength={110}
                    />
                  </label>
                  <label>
                    Product tags, separated by commas
                    <input
                      name="tags"
                      placeholder={editor.tags.join(", ")}
                      defaultValue={p.editorial?.tags?.join(", ")}
                      maxLength={500}
                    />
                  </label>
                </div>
                <label>
                  Meta description
                  <textarea
                    name="metaDescription"
                    rows={3}
                    placeholder={editor.metaDescription}
                    defaultValue={p.editorial?.metaDescription}
                    maxLength={260}
                  />
                </label>
                <label>
                  Image title
                  <input
                    name="imageTitle"
                    placeholder={editor.imageTitle}
                    defaultValue={p.editorial?.imageTitle}
                    maxLength={170}
                  />
                </label>
                <label>
                  Image alt text
                  <input
                    name="imageAlt"
                    placeholder={editor.imageAlt}
                    defaultValue={p.editorial?.imageAlt}
                    maxLength={240}
                  />
                </label>
                <a
                  href={"/products/" + p.slug}
                  className="under"
                  target="_blank"
                  rel="noreferrer"
                >
                  View product
                </a>
              </>
            )}
            <button className="secondary">Update product</button>
          </form>
        </>
      )}
      {tab === "Import" && (
        <>
          <p>
            Update up to 500 existing SKUs. Use a JSON array or a simple CSV
            with headers sku,stock,price,status. Price is in USD. Check for
            duplicates before applying. This operation replaces family prices
            and status.
          </p>
          <input
            aria-label="Select local catalog"
            type="file"
            accept=".csv,.json"
            onChange={async (e) => {
              input((await e.target.files?.[0]?.text()) || "");
              enable(false);
            }}
          />
          <textarea
            rows={6}
            aria-label="Import rows"
            value={csv}
            onChange={(e) => {
              input(e.target.value);
              enable(false);
            }}
          />
          <div className="row wrapitems">
            {[true, false].map((dry) => (
              <button
                key={String(dry)}
                disabled={!dry && !ok}
                className="secondary"
                onClick={() => {
                  try {
                    post("import", { rows: parse(), dry });
                  } catch {
                    note("Invalid JSON");
                  }
                }}
              >
                {dry ? "Dry run" : "Apply changes"}
              </button>
            ))}
            <button
              className="under"
              onClick={() => {
                if (confirm("Restore the previous inventory snapshot?"))
                  post("rollback");
              }}
            >
              Undo last inventory update
            </button>
            <button
              className="under"
              onClick={() =>
                download(
                  "sku,stock,price,status\n" +
                    rows
                      .map(({ v, p }) =>
                        [v.id, v.stock, p.price / 100, p.status].join(","),
                      )
                      .join("\n"),
                  "apex-relay-inventory.csv",
                )
              }
            >
              Export filtered rows
            </button>
          </div>
        </>
      )}
      {tab === "Homepage" &&
        s.slides.map((item, i) => (
          <form
            className="stack box"
            key={i}
            onSubmit={(e) => post("slide", { ...fields(e), i })}
          >
            <img
              src={item.image}
              alt={item.alt}
              title={item.title}
              width={225}
            />
            <label>
              Title
              <input name="title" defaultValue={item.title} />
            </label>
            <label>
              Caption
              <input name="copy" defaultValue={item.copy} />
            </label>
            <label>
              Link text
              <input name="cta" defaultValue={item.cta} />
            </label>
            <button className="secondary">Save slide {i + 1}</button>
          </form>
        ))}
      {tab === "Business details" && s.role === "admin" && (
        <form
          className="box stack"
          onSubmit={(e) => post("business", fields(e))}
        >
          <h2>Public contact information</h2>
          <p>
            These details appear in the footer and on Contact us as soon as you
            save. Leave a field empty to hide it. Share return addresses with
            customers separately when you approve a return.
          </p>
          <label>
            Business name
            <input
              name="company"
              maxLength={140}
              defaultValue={s.business?.company}
            />
          </label>
          <label>
            Customer service email
            <input
              type="email"
              name="email"
              maxLength={254}
              defaultValue={s.business?.email}
            />
          </label>
          <label>
            Customer service phone
            <input
              type="tel"
              name="phone"
              maxLength={32}
              defaultValue={s.business?.phone}
            />
          </label>
          <label>
            Service hours and time zone
            <input
              name="hours"
              maxLength={180}
              defaultValue={s.business?.hours}
            />
          </label>
          <label>
            Public business address
            <input
              name="address"
              maxLength={240}
              defaultValue={s.business?.address}
            />
          </label>
          <p>
            Saving an email address creates a contact link. Messages submitted
            through the store form appear in Support.
          </p>
          <button className="secondary">Save business details</button>
        </form>
      )}
      {tab === "Policies" && (
        <form
          className="stack"
          onSubmit={(e) => post("policy", { page: policy, ...fields(e) })}
        >
          <select
            aria-label="Page"
            value={policy}
            onChange={(e) => page(e.target.value)}
          >
            {Object.keys(policies).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
          <p>
            Start with a short introduction. Leave a blank line before each new
            section, then put the heading on a line above its text.
            {policy === "shipping"
              ? " The rate table uses checkout prices and delivery estimates automatically."
              : ""}
          </p>
          <textarea
            name="text"
            minLength={10}
            maxLength={5000}
            required
            key={policy}
            rows={10}
            defaultValue={s.policies[policy] || policies[policy]}
          />
          <button className="secondary">Save page</button>
        </form>
      )}
      {tab === "Orders" &&
        s.orders.map((o) => (
          <div className="stack box" key={o.id}>
            <h3>
              {o.id} · {o.state} · {money(o.totals.total)}
            </h3>
            <p>
              {Object.values(o.address).join(" ")} · Refunded {money(o.refund)}
            </p>
            {o.payment === "invoice" && o.invoiceSeller && (
              <div className="row wrapitems">
                <button
                  className="secondary"
                  type="button"
                  onClick={() =>
                    downloadInvoice({
                      ...o,
                      ...o.totals,
                      billing: o.billing || o.address,
                    })
                  }
                >
                  Download invoice
                </button>
                {o.state === "Pending" && (
                  <>
                    <a
                      className="under"
                      href={paymentDraft(o)}
                      onClick={(e) => {
                        if (o.expires <= Date.now()) {
                          e.preventDefault();
                          note(
                            "Payment deadline passed. Refresh orders before contacting the customer.",
                          );
                        }
                      }}
                    >
                      Prepare confirmation email
                    </a>
                    <small>
                      Attach the invoice and add verified bank instructions
                      before sending from the store mailbox. Verify cleared
                      funds before shipping.
                    </small>
                  </>
                )}
              </div>
            )}
            {o.totals.lines.map((l, i) => (
              <p key={i}>
                {l.qty} × {l.id} {l.parts.join(" / ")}
              </p>
            ))}

            <p>
              <strong>
                {o.method === "bank"
                  ? "Bank transfer"
                  : o.method === "crypto"
                    ? "Cryptocurrency"
                    : o.method === "card" || o.payment !== "offline"
                      ? "Credit card"
                      : "Unspecified payment"}
              </strong>
              {o.payment === "test"
                ? " (Stripe test)"
                : o.payment === "offline"
                  ? " · Preference only"
                  : ""}
              {o.pendingIntent && " · Payment processing"}
              {o.bankReceipt && (
                <>
                  {" "}
                  · Receipt verified{" "}
                  {new Date(o.bankReceipt.recordedAt).toLocaleString()}
                </>
              )}
              {o.state === "Pending" && (
                <span>
                  {" "}
                  {o.payment === "invoice"
                    ? "· Payment due by " + paymentDeadline(o.expires)
                    : "· Reserved until " +
                      new Date(o.expires).toLocaleString()}
                </span>
              )}
            </p>

            {o.method === "bank" &&
              (o.payment === "live" || o.payment === "invoice") &&
              o.state === "Pending" &&
              s.role === "admin" && (
                <details className="stack box">
                  <summary>Match a bank transfer</summary>
                  <p>
                    Verify the deposit in your bank statement. Match its order
                    reference to {o.id} and the amount to{" "}
                    {money(o.totals.total)}.
                  </p>
                  <form
                    className="stack"
                    onSubmit={(e) => {
                      const d = fields(e);
                      if (
                        window.confirm(
                          "Confirm that " +
                            money(o.totals.total) +
                            " has cleared for order " +
                            o.id +
                            "?",
                        )
                      )
                        post("bank-receipt", {
                          id: o.id,
                          reference: d.reference,
                          amount: Math.round(Number(d.amount) * 100),
                          verified: d.verified === "on",
                        });
                    }}
                  >
                    <div className="quality-grid">
                      <label>
                        Amount received (USD)
                        <input
                          name="amount"
                          type="number"
                          min="0.01"
                          step="0.01"
                          required
                        />
                      </label>
                      <label>
                        Bank transaction reference
                        <input
                          name="reference"
                          minLength={4}
                          maxLength={100}
                          autoComplete="off"
                          required
                        />
                      </label>
                    </div>
                    <label className="check">
                      <input type="checkbox" name="verified" required /> I
                      verified the cleared funds in the receiving bank account.
                    </label>
                    <button className="secondary">
                      Record cleared transfer
                    </button>
                  </form>
                </details>
              )}
            {(((o.payment === "live" || o.payment === "invoice") &&
              (o.method === "bank" ? !!o.bankReceipt : !!o.intent) &&
              (o.state === "Paid" || o.state === "Shipped")) ||
              ((o.payment === "offline" || o.payment === "invoice") &&
                o.state === "Pending")) &&
              s.role === "admin" && (
                <form
                  className="row wrapitems"
                  onSubmit={(e) => {
                    const d = fields(e);
                    if (
                      o.state === "Pending" &&
                      !window.confirm(
                        "Cancel this unpaid order and release stock?",
                      )
                    )
                      return;
                    post("order", {
                      ...d,
                      id: o.id,
                      to:
                        o.state === "Pending"
                          ? "Canceled"
                          : o.state === "Paid"
                            ? "Shipped"
                            : "Delivered",
                    });
                  }}
                >
                  {o.state === "Paid" && (
                    <input
                      name="tracking"
                      placeholder="Tracking number"
                      aria-label="Tracking number"
                      required
                    />
                  )}
                  <button className="secondary">
                    {o.state === "Pending"
                      ? "Cancel unpaid order"
                      : o.state === "Paid"
                        ? "Mark shipped"
                        : "Mark delivered"}
                  </button>
                </form>
              )}
          </div>
        ))}
      {tab === "Support" &&
        s.tickets.map((t) => (
          <div className="box stack" key={t.id}>
            <b>
              {t.id} · {t.kind} · {t.topic} · {t.email}
            </b>
            <p>{t.body}</p>
            <select
              value={t.state}
              aria-label="Request state"
              onChange={(e) =>
                post("resolve", { id: t.id, to: e.target.value })
              }
            >
              {["Received", "Reviewing", "Approved", "Closed"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </div>
        ))}
      {tab === "Mailbox" &&
        s.mail.map((m, i) => (
          <p key={i}>
            {m.to} · {m.subject}
          </p>
        ))}
      {tab === "Google" && (
        <>
          <h2>Merchant Center readiness</h2>
          <p>
            {s.failures.filter((f) => !f.issues.length).length} of{" "}
            {s.failures.length} products pass the catalog checks. The internal
            XML includes all published products for review. Only use the
            verified server feed for Google.
          </p>
          <div className="row">
            <button className="secondary" onClick={() => post("xml")}>
              Internal XML
            </button>
            <button
              className="under"
              onClick={() =>
                download(JSON.stringify(s.failures, null, 2), "issues.json")
              }
            >
              Download checks
            </button>
          </div>
          {s.failures.map((f) => (
            <p key={f.sku}>
              <b>{f.sku}</b> · {f.issues.join(" · ") || "Ready for review"}
            </p>
          ))}
        </>
      )}
      {tab === "History" && s.audit.map((a, i) => <small key={i}>{a}</small>)}
      {["Orders", "Support", "Mailbox", "History"].includes(tab) &&
        !(
          tab === "Orders"
            ? s.orders
            : tab === "Support"
              ? s.tickets
              : tab === "Mailbox"
                ? s.mail
                : s.audit
        ).length && <p>No activity yet.</p>}
    </div>
  );
}
