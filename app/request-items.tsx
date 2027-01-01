"use client";

import { useState, type FormEvent } from "react";
import { Minus, Plus, Trash2 } from "lucide-react";
import { money } from "../lib/catalog";
import {
  quantityLimit,
  requestKey,
  requestLines,
  requestMessage,
  type RequestLine,
  type ResolvedRequest,
} from "../lib/request-cart";
import { ask, message } from "./request";

export function RequestItems({
  items,
  save,
  received,
  mixed,
}: {
  items: ResolvedRequest[];
  save: (lines: RequestLine[]) => boolean;
  received: (id: string) => void;
  mixed: boolean;
}) {
  const [pending, send] = useState(false);
  const [error, fail] = useState("");
  const [sent, done] = useState("");
  const total = items.reduce(
    (sum, row) => sum + row.model.priceCents * row.qty,
    0,
  );
  const signature = JSON.stringify(requestLines(items));
  function edit(index: number, qty: number) {
    save(
      items
        .map((line, i) => (i === index ? { ...line, qty } : line))
        .filter((row) => row.qty > 0),
    );
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || sent === signature) return;
    const email = String(
      new FormData(event.currentTarget).get("email") || "",
    ).trim();
    send(true);
    fail("");
    try {
      const ticket = await ask("ticket", {
        kind: "Support",
        email,
        topic:
          "Stock and price request · " +
          items[0].model.name +
          (items.length > 1 ? " + " + (items.length - 1) : ""),
        body: requestMessage(items),
      });
      done(signature);
      received(ticket.id);
      // Leave any changes made in a second tab intact while this request was sending.
      if (localStorage.getItem("relay.requests") === signature) save([]);
    } catch (e) {
      fail(message(e));
    } finally {
      send(false);
    }
  }
  return (
    <section className="request-panel" aria-label="Items by request">
      <h3>Needs confirmation</h3>
      <p>
        Ask us to confirm stock, final price and delivery.{" "}
        {mixed
          ? "These items stay separate from checkout."
          : "No payment or reservation is required."}
      </p>
      {items.map((item, index) => {
        const { model, color, size, qty, link, image } = item;
        const label = [model.name, color, size].join(", ");
        return (
          <article key={requestKey(item)} className="purchase-line">
            <a className="photo" href={link} aria-label={label}>
              {image ? (
                <img
                  src={image}
                  alt={model.name + " in " + color}
                  loading="lazy"
                />
              ) : (
                <span>View style</span>
              )}
            </a>
            <div className="purchase-line-detail">
              <a className="strong" href={link}>
                {model.name}
              </a>
              <small>
                {color} · Size {size}
              </small>
              <div className="request-price">
                {money(model.priceCents)} <small>estimated each</small>
              </div>
              <div className="purchase-tools">
                <div
                  className="qty"
                  role="group"
                  aria-label={"Requested quantity for " + label}
                >
                  <button
                    type="button"
                    disabled={pending || qty <= 1}
                    aria-label="Decrease quantity"
                    onClick={() => edit(index, qty - 1)}
                  >
                    <Minus />
                  </button>
                  <span aria-live="polite">{qty}</span>
                  <button
                    type="button"
                    disabled={pending || qty >= quantityLimit}
                    aria-label="Increase quantity"
                    onClick={() => edit(index, qty + 1)}
                  >
                    <Plus />
                  </button>
                </div>
                <button
                  type="button"
                  disabled={pending}
                  className="purchase-remove"
                  aria-label={"Remove " + label}
                  onClick={() => edit(index, 0)}
                >
                  <Trash2 size={15} />
                  Remove
                </button>
              </div>
            </div>
          </article>
        );
      })}
      <form className="request-form" onSubmit={submit}>
        <div className="row spread">
          <b>Estimated subtotal</b>
          <b>{money(total)}</b>
        </div>
        <label>
          Email for our reply
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
          />
        </label>
        <button
          type="submit"
          disabled={pending || sent === signature}
          className={mixed ? "secondary full" : "primary full"}
        >
          {pending
            ? "Sending…"
            : sent === signature
              ? "Request sent"
              : "Request stock and price"}
        </button>
        <small>Sending a request does not place an order.</small>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
