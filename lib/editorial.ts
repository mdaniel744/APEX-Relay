import { z } from "zod";
import type { Product } from "./catalog";

const rule = (max: number) => z.string().trim().min(3).max(max).optional();
const contentSchema = z.object({
  title: rule(130),
  metaTitle: rule(110),
  metaDescription: rule(260),
  description: rule(3200),
  imageTitle: rule(170),
  imageAlt: rule(240),
  tags: z.string().max(500).optional(),
});
export function applyEditorial(p: Product, fields: Record<string, unknown>) {
  const copy = contentSchema.parse(
    Object.fromEntries(
      Object.entries(fields).filter(
        ([, v]) => typeof v !== "string" || v.trim(),
      ),
    ),
  );
  const { tags, ...custom } = copy;
  if (!Object.hasOwn(fields, "tags") && !Object.keys(custom).length) return;
  const values = Array.from(
    new Set(
      (tags || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  );
  if (
    values.length > 16 ||
    values.some((t) => t.length > 55 || t.includes("|"))
  )
    throw Error(
      "Use up to 16 comma-separated tags, each 55 characters or shorter.",
    );
  p.editorial = { ...custom, ...(values.length ? { tags: values } : {}) };
}
