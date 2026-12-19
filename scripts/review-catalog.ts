import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { loadEnvFile } from "node:process";
import sharp from "sharp";
import { z } from "zod";
import { importedProducts } from "../lib/imported-products";
import { type Product, seed } from "../lib/catalog";
import { merchantIssues, configuredOrigin } from "../lib/publication";
import { productImages } from "../lib/seo";
import { illustrationHashes } from "./illustration-hashes";

const text = (limit: number) => z.string().trim().min(1).max(limit);
const verified = z.literal(true);
const expiry = z.iso
  .datetime()
  .refine((v) => Date.parse(v) > Date.now(), "Use a future UTC timestamp");
const family = z.strictObject({
  slug: text(100),
  brand: text(90),
  name: text(130),
  color: text(90),
  fit: z.string().trim().max(60),
  desc: text(3000).min(20),
  priceCents: z.int().positive().max(5000000),
  ageGroup: z.enum(["adult", "kids", "toddler", "infant", "newborn", ""]),
  gender: z.enum(["male", "female", "unisex", ""]),
  title: text(130),
  metaTitle: text(110),
  metaDescription: text(260),
  imageTitle: text(170),
  imageAlt: text(240),
  tags: z
    .array(text(55).refine((s) => !/[|,]/.test(s)))
    .min(1)
    .max(16),
  identifiers: z.enum(["gtin", "mpn", "none"]),
  noIdentifiersReason: z.string().trim().max(400),
  variants: z
    .array(
      z.strictObject({
        id: text(60),
        size: text(30),
        stock: z.int().min(0).max(5000),
        gtin: z.string().trim().max(14),
        mpn: z.string().trim().max(70),
      }),
    )
    .min(1),
  images: z.array(text(250)).min(1),
  rightsReference: text(400),
  evidence: z.strictObject({
    sellerVerified: verified,
    checkoutVerified: verified,
    returnTerms: verified,
    shippingVerified: verified,
    model: text(130),
    document: z.url({ protocol: /^https$/ }).refine((s) => {
      const u = new URL(s);
      return !u.username && !u.password && !u.search && !u.hash;
    }, "Use a public source URL without credentials or parameters"),
    reviewedUntil: expiry,
    rightsEnd: expiry,
    eligiblePhoto: verified,
    bundleVerified: z.boolean(),
  }),
  priceAndStockVerified: verified,
  sizesAndFitVerified: verified,
});
type Family = z.infer<typeof family>;
const known = [...importedProducts(), ...seed()].filter(
  (p) => p.slug !== "archived",
);

function template() {
  const rows = known.map((p) => ({
    slug: p.slug,
    brand: "",
    name: "",
    color: "",
    fit: "",
    desc: "",
    priceCents: null,
    ageGroup: "",
    gender: "",
    title: "",
    metaTitle: "",
    metaDescription: "",
    imageTitle: "",
    imageAlt: "",
    tags: [],
    identifiers: "",
    noIdentifiersReason: "",
    variants: p.variants.map(({ id, size }) => ({
      id,
      size,
      stock: null,
      gtin: "",
      mpn: "",
    })),
    images: productImages(p, known),
    rightsReference: "",
    evidence: {
      sellerVerified: false,
      checkoutVerified: false,
      returnTerms: false,
      shippingVerified: false,
      model: "",
      document: "",
      reviewedUntil: "",
      rightsEnd: "",
      eligiblePhoto: false,
      bundleVerified: false,
    },
    priceAndStockVerified: false,
    sizesAndFitVerified: false,
  }));
  mkdirSync("test-output", { recursive: true });
  const path = "test-output/review-catalog.json";
  writeFileSync(path, JSON.stringify(rows, null, 2) + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  console.log("Blank review template written to", path);
}

function imageBytes(src: string) {
  // Only paths independently derived from catalog slots reach this function.
  const file = "public" + src,
    stat = lstatSync(file);
  if (!stat.isFile() || stat.size > 16_000_000)
    throw Error("Invalid or oversized image " + src);
  const buf = readFileSync(file);
  const hash = createHash("sha256").update(buf).digest("hex");
  if (illustrationHashes.has(hash))
    throw Error("Replace the original illustration at " + src);
  return { buf, hash };
}
async function inspect(src: string) {
  const { buf, hash } = imageBytes(src);
  const img = sharp(buf, { limitInputPixels: 64_000_000, failOn: "warning" });
  const { width, height, format, pages } = await img.metadata();
  if (format !== "webp" || (pages || 1) !== 1 || Math.min(width, height) < 500)
    throw Error(
      "Use a single WebP at least 500 pixels on both sides for " + src,
    );
  await img.stats(); // Decode the entire image to catch truncated data.
  return { width, height, bytes: buf.length, hash };
}
type Photo = Awaited<ReturnType<typeof inspect>>;

function prepare(
  row: Family,
  photos: Map<string, Photo>,
  all: Product[],
): Product {
  const p = all.find((p) => p.slug === row.slug);
  if (!p) throw Error("Unknown product family " + row.slug);
  const fail = (message: string): never => {
    throw Error(row.slug + " - " + message);
  };
  const seedRow = known.find((item) => item.slug === row.slug);
  if (
    seedRow &&
    seedRow.name === row.name &&
    seedRow.brand === row.brand &&
    seedRow.desc === row.desc
  )
    fail(
      "Replace the original sample identity and description with supplier information",
    );
  const expected = productImages(p, all);
  if (JSON.stringify(expected) !== JSON.stringify(row.images))
    fail("Image paths must match every catalog view in order");
  if (
    new Set(expected.map((src) => photos.get(src)?.hash)).size !==
    expected.length
  )
    fail("Use distinct photographs for each gallery view");
  const first = photos.get(expected[0])!;
  if (row.identifiers === "none" && !row.noIdentifiersReason)
    fail("Document why no identifier was assigned");
  const variants = p.variants.map(({ id, size }) => {
    const v =
      row.variants.find((v) => v.id === id && v.size === size) ??
      fail("Missing SKU or size mismatch for " + id);
    if (
      (row.identifiers === "gtin") !== !!v.gtin ||
      (row.identifiers === "mpn" && !v.mpn) ||
      (row.identifiers === "none" && v.mpn)
    )
      fail("Identifier type and supplied codes disagree for " + id);
    return {
      id,
      size,
      stock: v.stock,
      ...(v.gtin ? { gtin: v.gtin } : {}),
      ...(v.mpn ? { mpn: v.mpn } : {}),
    };
  });
  if (variants.length !== row.variants.length) fail("Extra or duplicate SKU");
  const {
    slug,
    name,
    brand,
    desc,
    color,
    fit,
    title,
    metaTitle,
    metaDescription,
    imageTitle,
    imageAlt,
    tags,
  } = row;
  const product: Product = {
    slug,
    name,
    brand,
    desc,
    color,
    fit,
    ...(p.sourceModel && brand === p.brand && name === p.name
      ? { sourceModel: p.sourceModel }
      : {}),
    photo: p.photo,
    cat: p.cat,
    system: p.system,
    ...(p.components ? { components: p.components } : {}),
    price: row.priceCents,
    variants,
    status: "Published",
    demo: false,
    ...(row.ageGroup ? { ageGroup: row.ageGroup } : {}),
    ...(row.gender ? { gender: row.gender } : {}),
    editorial: {
      title,
      metaTitle,
      metaDescription,
      imageTitle,
      imageAlt,
      tags,
    },
    evidence: {
      ...row.evidence,
      domain: configuredOrigin(),
      verifiedPhotoUrl: configuredOrigin() + expected[0],
      assigned: row.identifiers === "gtin",
      noIdentifiers: row.identifiers === "none",
      width: first.width,
      height: first.height,
      bytes: first.bytes,
    },
  };
  const issues = merchantIssues(product);
  if (issues.length) fail(issues.join(", "));
  return product;
}
function reviewed(rows: Family[], photos: Map<string, Photo>, all: Product[]) {
  const updates = new Map(rows.map((r) => [r.slug, prepare(r, photos, all)]));
  if (updates.size !== rows.length) throw Error("Duplicate product family");
  const ids = new Set<string>();
  const next = all.map((p) => updates.get(p.slug) ?? p);
  for (const p of next) {
    if (updates.has(p.slug) && p.components?.some((slug) => !updates.has(slug)))
      throw Error("Include every component when reviewing " + p.slug);
    if (p.demo) continue;
    for (const v of p.variants) {
      const code = v.gtin
        ? "gtin:" + v.gtin.padStart(14, "0")
        : v.mpn
          ? "mpn:" + p.brand + "|" + v.mpn
          : "";
      if (!code) continue;
      if (ids.has(code)) throw Error("Repeated identifier on " + v.id);
      ids.add(code);
    }
  }
  return next;
}

async function main() {
  const [file, flag, approval, ...extra] = process.argv.slice(2);
  if (file === "--template" && !flag) return template();
  if (
    !file ||
    file.startsWith("-") ||
    extra.length ||
    (flag && (flag !== "--apply" || !approval))
  )
    throw Error("Use --template or reviewed.json [--apply <dry-run digest>]");
  if (existsSync(".env.local")) loadEnvFile(".env.local");
  const origin = configuredOrigin();
  if (!origin)
    throw Error("Configure APEX_ORIGIN with the reviewed HTTPS store origin.");
  const raw = readFileSync(file, "utf8");
  const rows = z
    .array(family)
    .min(1)
    .max(known.length)
    .parse(JSON.parse(raw.replace(/^\uFEFF/, "")));
  const digest = createHash("sha256").update(origin).update(raw);
  const photos = new Map<string, Photo>();
  for (const row of rows) {
    const product = known.find((p) => p.slug === row.slug);
    if (!product) throw Error("Unknown family " + row.slug);
    for (const src of productImages(product, known)) {
      if (photos.has(src)) continue;
      const photo = await inspect(src);
      digest.update(src).update(photo.hash);
      photos.set(src, photo);
    }
  }
  reviewed(rows, photos, known);
  const token = digest.digest("hex");
  console.log(
    "Validated",
    rows.length,
    "families and",
    photos.size,
    "images for",
    origin,
  );
  if (!flag) {
    console.log(
      "No database changes. To apply this review append --apply",
      token,
    );
    return;
  }
  if (approval !== token)
    throw Error("Review digest mismatch. Repeat the dry run.");
  const { transact, audit } = await import("../lib/storage");
  await transact((s) => {
    if (s.orders.some((o) => o.state === "Pending"))
      throw Error("Wait for all pending reservations to settle.");
    for (const [src, photo] of photos)
      if (imageBytes(src).hash !== photo.hash)
        throw Error("Image changed during review: " + src);
    const next = reviewed(rows, photos, s.products);
    s.backup = s.products;
    s.products = next;
    audit(
      s,
      "Catalog review " + token + " / " + rows.map((r) => r.slug).join(", "),
    );
  });
  console.log(
    "Catalog updated with one rollback snapshot. Keep the reviewed JSON and licenses privately.",
  );
}
main().catch((error) => {
  console.error(
    error instanceof z.ZodError
      ? error.issues
          .slice(0, 8)
          .map((i) => i.path.join(".") + " " + i.message)
          .join("\n")
      : error.message,
  );
  process.exitCode = 1;
});
