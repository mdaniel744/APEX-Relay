import data from "./brands.json";

// These descriptions are editorial guides. Sellable products only come from the store snapshot.
export const brands = data;
export type Brand = (typeof brands)[number];
export type Model = Brand["models"][number];

const byRoute = new Map(brands.map((b) => ["brands/" + b.slug, b]));
const byName = new Map(brands.map((b) => [b.name.toLowerCase(), b.slug]));
export const brandFor = (route: string) => byRoute.get(route);
export function brandPath(name: string) {
  const key = name.trim().toLowerCase();
  return "brands/" + (byName.get(key) ?? key);
}
export function inDepartment(model: Model, dept: string) {
  return (
    !dept ||
    model.category.startsWith(dept + "/") ||
    (dept === "karting" && model.category === "helmets/karting") ||
    (dept === "helmets" && model.category === "motorcycle/helmets")
  );
}
const clean = (term: string) => term.toLowerCase().replace(/[^a-z0-9]/g, "");
export function matchingBrands(query: string, dept = "") {
  const words = query
    .trim()
    .slice(0, 180)
    .split(/\s+/)
    .map(clean)
    .filter(Boolean);
  if (query.trim() && !words.length) return [];
  return brands.filter((b) =>
    b.models.some((m) => {
      if (!inDepartment(m, dept)) return false;
      if (!words.length) return true;
      const text = clean(b.name + " " + m.name + " " + m.category);
      return words.every((w) => text.includes(w));
    }),
  );
}
