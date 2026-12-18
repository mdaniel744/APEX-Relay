"use client";
import { FormEvent, useState, useEffect } from "react";
import type { State } from "../lib/storage";
import { productContent } from "../lib/product-content";
import { money, picture } from "../lib/catalog";
import { ask, message } from "./request";
import { policies } from "../lib/info";
type Panel = State & {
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
      note(a === "login" ? "" : "Saved.");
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
      <div className="pills">
        {[
          "Inventory",
          "Products",
          "Import",
          "Homepage",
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
                !["Policies", "Orders", "Support", "Mailbox"].includes(v)) ||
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
      {tab === "Inventory" && (
        <>
          <input
            placeholder="Find SKU or model"
            aria-label="Find SKU"
            value={q}
            onChange={(e) => filter(e.target.value)}
          />
          <p>
            Price and listing state apply to a whole family. Stock applies to
            the individual SKU. A new price ends its promotion.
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
                  {["Draft", "Review", "Published", "Suspended"].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
              <button className="secondary">Save</button>
            </form>
          ))}
          <p>First 30 matches shown. Search a model to narrow the list.</p>
        </>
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
          <textarea
            name="text"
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
                  · Reserved until {new Date(o.expires).toLocaleString()}
                </span>
              )}
            </p>

            {o.method === "bank" &&
              o.payment === "live" &&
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
            {((o.payment === "live" &&
              (o.method === "bank" ? !!o.bankReceipt : !!o.intent) &&
              (o.state === "Paid" || o.state === "Shipped")) ||
              (o.payment === "offline" && o.state === "Pending")) &&
              s.role === "admin" && (
                <form
                  className="row wrapitems"
                  onSubmit={(e) => {
                    const d = fields(e);
                    if (
                      o.payment === "offline" &&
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
