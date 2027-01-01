import { requestPath, type RequestGear } from "./sourcing";

// These selections are requests for information. They never become order lines.
export type RequestSelection = { slug: string; color: string; size: string };
export type RequestLine = RequestSelection & { qty: number };
export type RequestModel = {
  slug: string;
  name: string;
  href: string;
  priceCents: number;
  finishes: { color: string; sizes: string[]; image?: string }[];
};

export function requestModel(g: RequestGear): RequestModel {
  return {
    slug: g.slug,
    name: g.brand + " " + g.model,
    href: requestPath(g),
    priceCents: g.priceCents,
    finishes: [...new Set(g.variants.map((v) => v.color))].map((color) => ({
      color,
      sizes: [
        ...new Set(
          g.variants.filter((v) => v.color === color).map((v) => v.size),
        ),
      ],
      image: g.photos.find((p) => p.color === color)?.url,
    })),
  };
}
export const requestKey = ({ slug, color, size }: RequestSelection) =>
  JSON.stringify([slug, color, size]);
export const requestLimit = 12;
export const quantityLimit = 10;

export function resolveRequests(input: unknown, models: RequestModel[]) {
  const lines: (RequestLine & {
    model: RequestModel;
    image?: string;
    link: string;
  })[] = [];
  if (!Array.isArray(input)) return lines;
  const keys = new Set<string>();
  for (const row of input.slice(0, requestLimit)) {
    if (!row || typeof row !== "object") continue;
    const { slug, color, size, qty } = row;
    if (!Number.isInteger(qty) || qty < 1 || qty > quantityLimit || !size)
      continue;
    const model = models.find((m) => m.slug === slug);
    const finish = model?.finishes.find((f) => f.color === color);
    if (!model || !finish?.sizes.includes(size)) continue;
    const key = requestKey(row);
    if (keys.has(key)) continue;
    keys.add(key);
    lines.push({
      slug,
      color,
      size,
      qty,
      model,
      image: finish.image,
      link: model.href + "?" + new URLSearchParams({ color, size }),
    });
  }
  return lines;
}
export type ResolvedRequest = ReturnType<typeof resolveRequests>[number];
export function requestLines(items: RequestLine[]) {
  return items.map(({ slug, color, size, qty }) => ({
    slug,
    color,
    size,
    qty,
  }));
}
export function addRequestLine(
  items: RequestLine[],
  selection: RequestSelection,
) {
  const existing = items.find((i) => requestKey(i) === requestKey(selection));
  if (existing) {
    if (existing.qty >= quantityLimit)
      throw Error(
        "For more than 10 of this size, please contact customer care.",
      );
    return requestLines(
      items.map((i) => (i === existing ? { ...i, qty: i.qty + 1 } : i)),
    );
  }
  if (items.length >= requestLimit)
    throw Error("Send your current request before adding more styles.");
  return requestLines([...items, { ...selection, qty: 1 }]);
}
export function requestMessage(rows: ResolvedRequest[]) {
  return [
    "Please confirm stock, final pricing and delivery for the following items.",
    ...rows.map(({ qty, model, color, size }) =>
      [qty + " × " + model.name, color, "Size " + size, model.slug].join(" | "),
    ),
  ].join("\n");
}
