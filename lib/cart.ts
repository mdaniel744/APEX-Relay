import { byId, type Line, type Product, type Variant } from "./catalog";

export function validLine(value: unknown): value is Line {
  if (!value || typeof value !== "object") return false;
  const line = value as Line;
  return (
    typeof line.id === "string" &&
    Number.isSafeInteger(line.qty) &&
    line.qty >= 1 &&
    line.qty <= 20 &&
    (line.parts === undefined ||
      (Array.isArray(line.parts) &&
        line.parts.every((a) => typeof a === "string")))
  );
}

export function lineKey(l: Line) {
  return JSON.stringify([l.id, l.parts || []]);
}

export function merge(lines: Line[]) {
  const merged = new Map<string, Line>();
  for (const l of lines) {
    const key = lineKey(l),
      prev = merged.get(key);
    if (prev) prev.qty += l.qty;
    else merged.set(key, { ...l });
  }
  return Array.from(merged.values());
}

// A piece sold on its own and as part of a set draws on the same inventory.
export function remaining(lines: Line[], v: Variant, except?: number) {
  const used = lines.reduce(
    (qty, l, i) =>
      i !== except && (l.id === v.id || l.parts?.includes(v.id))
        ? qty + l.qty
        : qty,
    0,
  );
  return Math.max(0, Math.min(20, v.stock) - used);
}

export function maxQty(lines: Line[], all: Product[], i: number) {
  const { id, parts = [] } = lines[i];
  const p = byId(all, id);
  if (
    !p ||
    p.status !== "Published" ||
    (p.components?.length || 0) !== parts.length
  )
    return 0;
  let cap = remaining(
    lines,
    p.variants.find((v) => v.id === id)!,
    i,
  );
  for (const [k, sku] of parts.entries()) {
    const child = byId(all, sku);
    if (child?.status !== "Published" || child.slug !== p.components?.[k])
      return 0;
    const variant = child.variants.find((v) => v.id === sku)!;
    cap = Math.min(cap, remaining(lines, variant, i));
  }
  return cap;
}

export function canCheckout(lines: Line[], all: Product[]) {
  return (
    lines.length > 0 &&
    lines.length <= 80 &&
    lines.every((l, i) => validLine(l) && l.qty <= maxQty(lines, all, i))
  );
}

export function addToCart(
  cart: Line[],
  incoming: Line[],
  all: Product[],
): { ok: true; lines: Line[] } | { ok: false; message: string } {
  if (!incoming.length || !incoming.every(validLine))
    return { ok: false, message: "Choose a quantity from 1 to 20." };
  const next = merge([...cart, ...incoming]);
  if (next.length > 80)
    return {
      ok: false,
      message: "Your cart can contain up to 80 different items.",
    };

  // An old, unavailable selection must stay editable without blocking unrelated
  // additions. Shared inventory still counts, and checkout checks every line.
  const changed = new Set(incoming.map(lineKey));
  for (const [i, line] of next.entries()) {
    if (!changed.has(lineKey(line))) continue;
    const cap = maxQty(next, all, i);
    if (line.qty <= cap) continue;
    if (cap > 0)
      return {
        ok: false,
        message: `You can have up to ${cap} of this selection in your cart.`,
      };
    return {
      ok: false,
      message:
        "This selection is unavailable. Review your cart or choose a different option.",
    };
  }
  return { ok: true, lines: next };
}
