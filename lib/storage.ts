import { hash } from "./ecom-catalog";
import { catalogSource, projectOffers, type CatalogSource } from "./ecom-read";
import { publicContact, type PublicContact } from "./business";
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import postgres from "postgres";
import { randomBytes, createHmac, timingSafeEqual } from "node:crypto";
import { seed, slides, type Product, type Slide } from "./catalog";
import { migrateCatalog } from "./import-catalog";
import {
  configuredOrigin,
  requiresVerifiedCatalog,
  isVerified,
} from "./publication";
import { expire, type Order } from "./commerce";
import { publicReviews, reviewSummary, type Review } from "./reviews";
const dir = path.resolve(process.env.APEX_DATA_DIR || "data");
type Ticket = {
  id: string;
  kind: string;
  topic: string;
  email: string;
  body: string;
  created: number;
  state: string;
  owner: string;
};
export type State = {
  importedCatalogVersion?: number;
  products: Product[];
  slides: Slide[];
  orders: Order[];
  reviews?: Review[];
  tickets: Ticket[];
  policies: Record<string, string>;
  business?: PublicContact;
  audit: string[];
  events: Record<string, number>;
  mail: { to: string; subject: string; created: number }[];
  backup?: Product[];
};
function baseState(): State {
  return {
    products: seed(),
    slides,
    orders: [],
    reviews: [],
    tickets: [],
    policies: {},
    audit: [],
    events: {},
    mail: [],
  };
}
export function initial(): State {
  const state = baseState();
  migrateCatalog(state);
  return state;
}
const core = globalThis as unknown as {
  relayDb?: DatabaseSync;
  relayPg?: ReturnType<typeof postgres>;
};
export function secret() {
  if (
    (requiresVerifiedCatalog() || configuredOrigin()) &&
    (!process.env.APEX_SECRET || process.env.APEX_SECRET.length < 32)
  )
    throw Error(
      "Set a private APEX_SECRET of at least 32 characters on the server.",
    );
  if (process.env.APEX_SECRET) return process.env.APEX_SECRET;
  mkdirSync(dir, { recursive: true });
  const f = path.join(dir, "key");
  if (!existsSync(f))
    writeFileSync(f, randomBytes(32).toString("hex"), { mode: 0o600 });
  return readFileSync(f, "utf8").trim();
}
export const sign = (s: string) =>
  createHmac("sha256", secret()).update(s).digest("hex");
export const same = (a: string, b: string) =>
  !!a &&
  !!b &&
  timingSafeEqual(Buffer.from(sign(a), "hex"), Buffer.from(sign(b), "hex"));
export const adminKey = () =>
  process.env.APEX_ADMIN_KEY ||
  (configuredOrigin() || requiresVerifiedCatalog()
    ? ""
    : sign("admin-local").slice(0, 16));
export function staffRole(cookie = "") {
  const [role, t, mac] = cookie.split(".");
  return ["admin", "catalog", "support"].includes(role) &&
    +t > Date.now() &&
    same(mac, sign(role + "." + t))
    ? role
    : "";
}
function applyTransaction<T>(
  s: State,
  fn: (state: State) => T,
  write: boolean,
) {
  const migrated = migrateCatalog(s);
  expire(s.products, s.orders);
  // A first request may be a read. Persist the migration without saving any
  // incidental changes made by a read-only callback.
  const beforeRead = migrated && !write ? JSON.stringify(s) : undefined;
  const result = fn(s);
  return { result, payload: write ? JSON.stringify(s) : beforeRead };
}
export function transact<T>(fn: (s: State) => T, write = true): Promise<T> {
  if (process.env.DATABASE_URL) {
    const pg = (core.relayPg ??= postgres(process.env.DATABASE_URL, {
      max: 4,
      ssl: process.env.PGSSL === "disable" ? false : "require",
      idle_timeout: 3,
    }));
    return pg.begin(async (sql) => {
      const [row] =
        await sql`select payload from apex_store.workspace where id=1 for update`;
      if (!row) throw Error("Run migration 001 and seed first.");
      const { result, payload } = applyTransaction(
        row.payload || baseState(),
        fn,
        write,
      );
      if (payload)
        await sql`update apex_store.workspace set payload=${payload}::jsonb, revision=revision+1 where id=1`;
      return result;
    }) as Promise<T>;
  }
  mkdirSync(dir, { recursive: true });
  const db = (core.relayDb ??= new DatabaseSync(
    path.join(dir, "store.sqlite"),
  ));
  db.exec(
    "PRAGMA busy_timeout=10000; CREATE TABLE IF NOT EXISTS workspace (id INTEGER PRIMARY KEY, payload TEXT NOT NULL); BEGIN IMMEDIATE;",
  );
  try {
    const row = db.prepare("SELECT payload FROM workspace WHERE id=1").get();
    const s: State = row ? JSON.parse(String(row.payload)) : bootstrap();

    const { result, payload } = applyTransaction(s, fn, write);
    if (payload)
      db.prepare("INSERT OR REPLACE INTO workspace VALUES (1,?)").run(payload);
    db.exec("COMMIT");
    return Promise.resolve(result);
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
// Carry over editorial work only. Old simulated payments and guest data stay in the prior database.
function bootstrap(): State {
  const s = baseState();
  const previous = path.join(dir, "preview.sqlite");
  if (!existsSync(previous) || requiresVerifiedCatalog()) return s;
  const old = new DatabaseSync(previous, { readOnly: true });
  try {
    const row = old.prepare("SELECT payload FROM workspace WHERE id=1").get();
    if (row) {
      const prior: State = JSON.parse(String(row.payload));
      const defaults = seed();
      for (const p of prior.products) {
        const fresh = defaults.find((d) => d.slug === p.slug);
        if (
          p.slug === "paddock-3" &&
          fresh &&
          p.desc === "The orange crew option for a future restock."
        ) {
          p.desc = fresh.desc;
          delete p.availability;
          delete p.date;
        }
      }
      for (const order of prior.orders)
        if (order.state === "Pending") {
          for (const p of prior.products)
            for (const v of p.variants)
              v.stock += order.totals.usage[v.id] || 0;
        }
      s.products = prior.products;
      s.slides = prior.slides;
      s.policies = prior.policies;
    }
  } finally {
    old.close();
  }
  return s;
}
export const published = (s: State) =>
  s.products.filter(
    (p) =>
      p.status === "Published" &&
      (!requiresVerifiedCatalog() || isVerified(p)) &&
      (!p.components ||
        p.components.every((id) =>
          s.products.some(
            (c) =>
              c.slug === id &&
              c.status === "Published" &&
              (!requiresVerifiedCatalog() || isVerified(c)),
          ),
        )),
  );
export function storefrontProducts(s: State, source: CatalogSource) {
  if (source.mode === "local") return published(s);
  if (source.mode === "unavailable") return [];
  return projectOffers(s.products, s.orders, source.data);
}
export async function snapshot() {
  const source = await catalogSource();
  return transact((s) => {
    const reviews =
      source.mode === "unavailable"
        ? {}
        : publicReviews(
            s,
            source.mode === "ecom" ? source.data.storeId : undefined,
          );
    const products = storefrontProducts(s, source).map((product) => {
      const list = reviews[product.slug];
      if (!list?.length) return product;
      const { count, average } = reviewSummary(list);
      return { ...product, rating: { count, average } };
    });
    const revision =
      source.mode === "ecom"
        ? hash(
            JSON.stringify([
              source.data.revision,
              products.flatMap((p) => p.variants.map((v) => [v.id, v.stock])),
            ]),
          ).slice(0, 20)
        : source.mode;
    return {
      catalogSource: source.mode,
      revision,
      reviews,
      products,
      slides: s.slides,
      policies: s.policies,
      contact: publicContact(s.business),
    };
  }, false);
}
export function notice(s: State, to: string, subject: string) {
  s.mail.unshift({ to, subject, created: Date.now() });
}
export function audit(s: State, action: string) {
  s.audit.unshift(new Date().toISOString() + " / " + action);
  s.audit.length = Math.min(s.audit.length, 400);
}
