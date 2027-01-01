"use client";

import { createContext, useContext, useState, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Line,
  Product,
  isFreightItem,
  skuPrice,
  selectOffer,
  offerImage,
  byId,
  pathFor,
  money,
} from "../lib/catalog";
import { productContent } from "../lib/product-content";
import { sizeLabel as sizeText } from "../lib/size-options";
import { delivery, deliveryArea, states } from "../lib/commerce";
import {
  addRequestLine,
  requestLines,
  resolveRequests,
  type RequestLine,
  type RequestModel,
  type RequestSelection,
  type ResolvedRequest,
} from "../lib/request-cart";
import { RequestItems } from "./request-items";
import {
  addToCart,
  canCheckout,
  lineKey,
  maxQty,
  merge,
  remaining,
  validLine,
} from "../lib/cart";
import {
  X,
  Minus,
  Plus,
  Trash2,
  ArrowRight,
  ArrowLeft,
  ShoppingCart,
  Check,
  Truck,
} from "lucide-react";

export type Store = {
  all: Product[];
  requests: ResolvedRequest[];
  requestCount: number;
  addRequest: (selection: RequestSelection) => void;
  saveRequests: (lines: RequestLine[]) => boolean;
  cart: Line[];
  save: (lines: Line[]) => void;
  add: (lines: Line[], checkout?: boolean) => void;
  open: () => void;
  compare: string[];
  pick: (slug: string) => void;
  warning: string;
  ready: boolean;
  inventoryUnavailable: boolean;
  holdsOnly: boolean;
  regions: string[];
};
export const Context = createContext<Store>(null!);
export const useStore = () => useContext(Context);

export function useLocal<T>(k: string, empty: T) {
  const [data, set] = useState(empty),
    [ready, load] = useState(false);
  useEffect(() => {
    function read() {
      try {
        const value = JSON.parse(localStorage.getItem(k) || "null");
        if (k === "relay.bag")
          set((Array.isArray(value) ? value.filter(validLine) : []) as T);
        else if (k === "relay.compare")
          set(
            (Array.isArray(value)
              ? value.filter((a) => typeof a === "string").slice(0, 3)
              : []) as T,
          );
        else set(value ?? empty);
      } catch {}
      load(true);
    }
    function sync(e: StorageEvent) {
      if (e.key === k || e.key === null) read();
    }
    read();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", read);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", read);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [k]);
  function save(x: T) {
    try {
      localStorage.setItem(k, JSON.stringify(x));
      set(x);
      return true;
    } catch {
      return false;
    }
  }
  return [data, save, ready] as const;
}

export function Modal({
  title,
  close,
  children,
  side = false,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
  side?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    d.showModal();
    const old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      d.close();
      document.body.style.overflow = old;
    };
  }, []);
  return (
    <dialog
      aria-label={title}
      ref={ref}
      className={side ? "drawer" : ""}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="modalbody">
        <div className="row spread">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon"
            aria-label="Close dialog"
            onClick={close}
          >
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function CartEmpty() {
  return (
    <div className="empty purchase-empty">
      <ShoppingCart size={44} strokeWidth={1.45} />
      <h2>Your cart is empty</h2>
      <p>Choose your gear to get started.</p>
      <a className="primary" href="/shop">
        Browse equipment <ArrowRight size={18} />
      </a>
    </div>
  );
}

function CartItem({
  line,
  index,
  remove,
}: {
  line: Line;
  index: number;
  remove: () => void;
}) {
  const { cart, all, save } = useStore(),
    model = byId(all, line.id);
  const v = model?.variants.find((x) => x.id === line.id);
  const p = model && v ? selectOffer(model, v) : model;
  const seo = p && productContent(p),
    cap = maxQty(cart, all, index);
  function edit(ch: Partial<Line>) {
    save(merge(cart.map((r, j) => (index === j ? { ...r, ...ch } : r))));
  }
  function picker(
    item: Product,
    selected: string,
    onChange: (sku: string) => void,
  ) {
    const multipleColors =
      new Set(item.variants.map((o) => o.listing?.color || item.color)).size >
      1;
    return (
      <label className="purchase-size">
        <span>
          {item === p
            ? multipleColors
              ? "Color and size"
              : "Size"
            : item.name}
        </span>
        <select
          aria-label={
            (multipleColors ? "Color and size of " : "Size of ") + item.name
          }
          value={selected}
          onChange={(e) => onChange(e.target.value)}
        >
          {item.variants.map((opt) => {
            const available = remaining(cart, opt, index);
            return (
              <option
                key={opt.id}
                value={opt.id}
                disabled={available < line.qty}
              >
                {multipleColors && (opt.listing?.color || item.color) + " · "}
                {sizeText(item, opt.size)}
                {available === 0
                  ? " · Unavailable"
                  : available < line.qty
                    ? " · " + available + " left"
                    : ""}
              </option>
            );
          })}
        </select>
      </label>
    );
  }
  return (
    <article className="purchase-line">
      {p && v && seo ? (
        <a className="photo" href={pathFor(p, line.id)}>
          <img
            src={offerImage(p, line.id)}
            alt={seo.imageAlt}
            title={seo.imageTitle}
          />
        </a>
      ) : (
        <div className="photo">
          <ShoppingCart size={22} />
        </div>
      )}
      <div className="purchase-line-detail">
        {p && v ? (
          <>
            <div className="purchase-name">
              <div>
                <small className="purchase-brand">{p.brand}</small>
                <a className="strong" href={pathFor(p, line.id)}>
                  {p.name}
                </a>
              </div>
              <div className="purchase-amount">
                <b>{money(skuPrice(p, line.id) * line.qty)}</b>
                {line.qty > 1 && (
                  <small>{money(skuPrice(p, line.id))} each</small>
                )}
              </div>
            </div>
            <small>
              {p.color}
              {p.variants.length === 1 && v.size !== "One"
                ? " · " + sizeText(p, v.size)
                : ""}
            </small>
            {p.variants.length > 1 && picker(p, v.id, (id) => edit({ id }))}
            {line.parts?.map((sku, k) => {
              const item = byId(all, sku);
              return (
                <div key={k}>
                  {item ? (
                    picker(item, sku, (id) =>
                      edit({
                        parts: line.parts!.map((x, j) => (k === j ? id : x)),
                      }),
                    )
                  ) : (
                    <span className="error">Part unavailable</span>
                  )}
                </div>
              );
            })}
          </>
        ) : (
          <b>Item no longer available</b>
        )}
        {line.qty > cap && (
          <p className="error">
            {cap
              ? "Only " + cap + " available. Reduce the quantity."
              : "This selection is unavailable. Change it or remove the item."}
          </p>
        )}
        <div className="purchase-tools">
          <div
            className="qty"
            role="group"
            aria-label={"Quantity for " + (p?.name || line.id)}
          >
            <button
              type="button"
              disabled={line.qty <= 1}
              onClick={() => edit({ qty: line.qty - 1 })}
              aria-label="Decrease quantity"
            >
              <Minus />
            </button>
            <span aria-live="polite">{line.qty}</span>
            <button
              type="button"
              disabled={line.qty >= cap}
              onClick={() => edit({ qty: line.qty + 1 })}
              aria-label="Increase quantity"
            >
              <Plus />
            </button>
          </div>
          <button
            type="button"
            className="purchase-remove"
            aria-label={"Remove " + (p?.name || line.id)}
            onClick={remove}
          >
            <Trash2 size={15} />
            Remove
          </button>
        </div>
      </div>
    </article>
  );
}

export function Bag({ close }: { close?: () => void }) {
  const {
    cart,
    save,
    all,
    ready,
    inventoryUnavailable,
    holdsOnly,
    regions,
    requests,
    saveRequests,
  } = useStore();
  const [receipt, received] = useState("");
  const hasRequests = requests.length > 0;
  const [undo, setUndo] = useState<{
    before: Line[];
    after: Line[];
    name: string;
  }>();
  const count = cart.reduce((n, l) => n + l.qty, 0);
  const freight = cart.some((l) => isFreightItem(byId(all, l.id)));
  const valid = canCheckout(cart, all);
  const subtotal = cart.reduce((sum, l) => {
    const p = byId(all, l.id);
    return sum + (p ? skuPrice(p, l.id) * l.qty : 0);
  }, 0);
  const shipping = delivery(subtotal, freight, false);
  const requestGroup = (
    <>
      {receipt && (
        <p role="status" className="purchase-undo">
          Request {receipt} received. No order was placed. Keep this reference
          for customer care.
        </p>
      )}
      {hasRequests && (
        <RequestItems
          items={requests}
          save={saveRequests}
          received={received}
          mixed={cart.length > 0}
        />
      )}
    </>
  );
  const items = (
    <div className="purchase-items">
      {requestGroup}
      {hasRequests && cart.length > 0 && (
        <h3 className="request-heading">
          {holdsOnly ? "Ready to reserve" : "Checkout items"}
        </h3>
      )}
      {undo && cart === undo.after && (
        <div className="purchase-undo" role="status">
          <span>{undo.name} removed</span>
          <button
            type="button"
            className="under"
            onClick={() => {
              save(undo.before);
              setUndo(undefined);
            }}
          >
            Undo
          </button>
        </div>
      )}
      {cart.map((line, i) => (
        <CartItem
          key={lineKey(line)}
          index={i}
          line={line}
          remove={() => {
            const after = cart.filter((_, j) => i !== j);
            setUndo({
              before: cart,
              after,
              name: byId(all, line.id)?.name || "Item",
            });
            save(after);
          }}
        />
      ))}
      {ready && !cart.length && !hasRequests && !receipt && <CartEmpty />}
    </div>
  );
  if (!ready) return <p role="status">Loading cart…</p>;
  if (!cart.length)
    return hasRequests || receipt ? (
      <div className={close ? "purchase-mini" : "request-only"}>
        {items}
        <div className="purchase-mini-base row spread">
          {close ? (
            <>
              <a className="under" href="/cart">
                View cart
              </a>
              <button type="button" className="under" onClick={close}>
                Continue shopping
              </button>
            </>
          ) : (
            <a className="arrow" href="/shop">
              <ArrowLeft size={16} /> Continue shopping
            </a>
          )}
        </div>
      </div>
    ) : (
      items
    );
  if (inventoryUnavailable)
    return (
      <div className="stack">
        {requestGroup}
        <p role="status">
          We couldn't check prices and stock. Your cart is saved. Please try
          again in a moment.
        </p>
        <a className="secondary" href="/cart">
          Reload cart
        </a>
      </div>
    );
  const proceed = valid ? (
    <a className="primary full" href="/checkout">
      {holdsOnly ? "Reserve for 24 hours" : "Guest checkout"}
      <ArrowRight size={18} />
    </a>
  ) : (
    <p role="alert" className="error">
      {cart.length > 80
        ? "Your cart can contain up to 80 different items."
        : "Resolve the unavailable selections before checkout."}
    </p>
  );
  const shippingNotice = (
    <div className="purchase-shipping">
      <Truck size={19} />
      {freight ? (
        "A race seat in your cart requires freight delivery."
      ) : shipping ? (
        <span>
          Spend <b>{money(30000 - subtotal)}</b> more for free ground shipping.
        </span>
      ) : (
        <span>
          Your order qualifies for <b>free ground shipping.</b>
        </span>
      )}
    </div>
  );
  if (close)
    return (
      <div className="purchase-mini">
        {valid && shippingNotice}
        {items}
        <div className="purchase-mini-base">
          <div className="row spread" aria-live="polite">
            <b>
              {hasRequests ? "Excluding requests" : "Subtotal"} ({count})
            </b>
            <b>{money(subtotal)}</b>
          </div>
          <small>
            Delivery and taxes calculated at checkout.{" "}
            {regions.length < states.length && (
              <>Delivery to {deliveryArea(regions)} only.</>
            )}
          </small>
          {proceed}
          <div className="row spread">
            <a className="under" href="/cart">
              View cart
            </a>
            <button type="button" className="under" onClick={close}>
              Continue shopping
            </button>
          </div>
        </div>
      </div>
    );
  return (
    <div className="purchase-layout">
      <div>
        {items}
        <a href="/shop" className="arrow purchase-return">
          <ArrowLeft size={16} />
          Continue shopping
        </a>
      </div>
      <aside className="purchase-summary">
        <h2>{holdsOnly ? "Reservation summary" : "Order summary"}</h2>
        {hasRequests && (
          <small>Items awaiting confirmation are excluded.</small>
        )}
        {valid && shippingNotice}
        <div className="purchase-totals" aria-live="polite">
          <div>
            <span>
              Subtotal ({count} {count === 1 ? "item" : "items"})
            </span>
            <b>{money(subtotal)}</b>
          </div>
          <div>
            <span>{freight ? "Freight" : "Ground"} shipping</span>
            <b>{shipping ? money(shipping) : "Free"}</b>
          </div>
          <div>
            <span>Sales tax</span>
            <span>At checkout</span>
          </div>
          <div className="purchase-total">
            <b>
              Before tax <small>USD</small>
            </b>
            <b>{money(subtotal + shipping)}</b>
          </div>
        </div>
        {proceed}
        <small>Delivery to {deliveryArea(regions)}.</small>
      </aside>
    </div>
  );
}

export function CartPage() {
  return (
    <section className="purchase-shell">
      <h1>Shopping cart</h1>
      <Bag />
    </section>
  );
}

export function StoreProvider({
  holdsOnly = false,
  regions = states,
  requestModels,
  revision,
  all,
  children,
}: {
  all: Product[];
  requestModels: RequestModel[];
  holdsOnly?: boolean;
  regions?: string[];
  revision: string;
  children: React.ReactNode;
}) {
  const [cart, persist, cartReady] = useLocal<Line[]>("relay.bag", []),
    [rawRequests, persistRequests, requestsReady] = useLocal<RequestLine[]>(
      "relay.requests",
      [],
    ),
    [compare, setCompare] = useLocal<string[]>("relay.compare", []),
    [open, show] = useState(false),
    [warning, warn] = useState("");
  const route = usePathname(),
    router = useRouter();
  const ready = cartReady && requestsReady;
  const requests = resolveRequests(rawRequests, requestModels);
  const requestCount = requests.reduce((n, row) => n + row.qty, 0);
  function saveRequests(lines: RequestLine[]) {
    const resolved = resolveRequests(lines, requestModels);
    if (resolved.length !== lines.length) {
      warn("Choose a listed color and size for this model.");
      return false;
    }
    if (!persistRequests(requestLines(resolved))) {
      warn("Enable browser storage to save your cart, then try again.");
      return false;
    }
    warn("");
    return true;
  }
  function addRequest(selection: RequestSelection) {
    if (!ready) return warn("Your cart is loading. Please try again.");
    try {
      if (saveRequests(addRequestLine(requests, selection))) show(true);
    } catch (error) {
      warn(
        error instanceof Error ? error.message : "Could not save this item.",
      );
    }
  }
  useEffect(() => {
    if (revision === "local" || route === "/admin" || route === "/checkout")
      return;
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (document.hidden || pending) return;
      pending = true;
      try {
        const res = await fetch("/api/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (res.ok && (await res.json()).revision !== revision)
          router.refresh();
      } catch {
      } finally {
        pending = false;
      }
    }
    const timer = setInterval(refresh, 20000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [revision, route, router]);
  function save(lines: Line[]) {
    if (persist(lines)) {
      warn("");
      return true;
    }
    warn("Enable browser storage to save your cart, then try again.");
    return false;
  }
  function add(lines: Line[], checkout = false) {
    if (!ready) {
      warn("Your cart is loading. Please try again.");
      return;
    }
    const result = addToCart(cart, lines, all);
    if (!result.ok) {
      warn(result.message);
      return;
    }
    if (!save(result.lines)) return;
    if (checkout && canCheckout(result.lines, all)) {
      router.push("/checkout");
      return;
    }
    show(true);
  }
  function pick(s: string) {
    if (compare.includes(s)) {
      setCompare(compare.filter((a) => a !== s));
      return;
    }
    const c = all.find((p) => p.slug === compare[0]);
    if (
      compare.length >= 3 ||
      (c && c.cat !== all.find((p) => p.slug === s)?.cat)
    ) {
      warn("Choose up to three products from the same category.");
      return;
    }
    setCompare([...compare, s]);
  }
  return (
    <Context.Provider
      value={{
        all,
        cart,
        requests,
        requestCount,
        addRequest,
        saveRequests,
        save,
        ready,
        holdsOnly,
        regions,
        inventoryUnavailable: revision === "unavailable",
        add,
        compare,
        pick,
        warning,
        open: () => show(true),
      }}
    >
      {children}
      {open && (
        <Modal title="Shopping cart" close={() => show(false)} side>
          <Bag close={() => show(false)} />
        </Modal>
      )}
      {warning && (
        <div role="alert" className="toast">
          {warning}
          <button type="button" aria-label="Dismiss" onClick={() => warn("")}>
            <X size={19} />
          </button>
        </div>
      )}
      {compare.length > 0 &&
        ![
          "/cart",
          "/checkout",
          "/order-confirmation",
          "/orders/track",
          "/account",
        ].includes(route) && (
          <div className="comparebar">
            <a href="/compare">
              <Check size={16} /> Compare ({compare.length}/3)
            </a>
            <button
              aria-label="Clear comparison"
              onClick={() => setCompare([])}
            >
              <X size={17} />
            </button>
          </div>
        )}
    </Context.Provider>
  );
}
