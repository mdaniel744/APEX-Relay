import { isDeepStrictEqual } from "node:util";
import {
  bucket,
  domain,
  project,
  publicMedia,
  emptyRows,
  hash,
  rowKey,
  tables,
  validStoreId,
  type Table,
  type Row,
  type Rows,
  type CatalogPlan,
} from "./ecom-catalog";

export interface SyncTarget {
  storeId: string;
  rows: (plan: Rows) => Promise<Rows>;
  media: (object: string, file: Buffer) => Promise<void>;
  insert: (table: Table, rows: Row[]) => Promise<void>;
  update: (
    table: Table,
    original: Row,
    patch: Record<string, unknown>,
  ) => Promise<void>;
}
export type Manifest = Record<string, string>;
const stable = (row: Row) =>
  JSON.stringify(row, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );
const fieldFor = (table: Table) =>
  table === "product_seo" ? "product_id" : "id";
const locked = new Set([
  "id",
  "store_id",
  "product_id",
  "sku",
  "slug",
  "status",
  "stock_quantity",
  "google_sync_status",
]);
function contents(r: Row) {
  return Object.fromEntries(
    Object.entries(r).filter(([k]) => !locked.has(k)),
  ) as Row;
}
const checksum = (row: Row) => hash(stable(contents(row)));
const identity = (t: Table, row: Row) => t + "/" + rowKey(row);
function assertScope(id: string, row: Row) {
  if (row.store_id !== id || !validStoreId(rowKey(row)))
    throw Error("Invalid ECOM record or mismatched tenant.");
}

// Check the full plan before uploading. A subsequent run resumes inserts using the same IDs.
export async function syncPlan(
  target: SyncTarget,
  plan: CatalogPlan,
  previous: Manifest,
  apply: boolean,
  progress = (message: string) => {
    void message;
  },
) {
  const { storeId } = target;
  const existing = await target.rows(plan.rows);
  const additions = emptyRows();
  const edits: { table: Table; before: Row; patch: Record<string, unknown> }[] =
    [];
  const preserved = new Set<string>();
  const manifest: Manifest = { ...previous };
  const frozen = new Set(
    existing.products.filter((r) => r.status !== "draft").map(rowKey),
  );
  for (const t of tables) {
    const byId = new Map(existing[t].map((row) => [rowKey(row), row]));
    const desired = new Set(plan.rows[t].map(rowKey));
    const natural = new Map<string, string>();
    for (const r of existing[t]) {
      assertScope(storeId, r);
      for (const k of ["sku", "slug"] as const)
        if (r[k]) natural.set(k + "/" + r[k].toLowerCase(), rowKey(r));
    }
    for (const next of plan.rows[t]) {
      assertScope(storeId, next);
      const id = rowKey(next),
        token = identity(t, next);
      const current = byId.get(id);
      for (const k of ["sku", "slug"] as const)
        if (next[k]) {
          const owner = natural.get(k + "/" + next[k]!.toLowerCase());
          if (owner && owner !== id)
            throw Error(
              "Existing " +
                t +
                " record already uses " +
                next[k] +
                ". Review the store before syncing.",
            );
        }
      if (
        ((t === "products" || t === "product_seo") && frozen.has(id)) ||
        (t === "product_families" && current && current.status !== "draft")
      ) {
        preserved.add(token);
        continue;
      }
      if (!current) {
        if (previous[token])
          throw Error(
            "A previously synced " +
              t +
              " record was removed in ECOM. Review before restoring it.",
          );
        additions[t].push(next);
        continue;
      }
      if (current.sku !== next.sku || current.slug !== next.slug)
        throw Error(
          "ECOM identity changed in " + t + ". Review before syncing.",
        );
      if (isDeepStrictEqual(contents(next), contents(current))) continue;
      // A staff edit wins over the import. New database fields and stock/status are never written on update.
      if (!previous[token] || previous[token] !== checksum(current)) {
        preserved.add(token);
        continue;
      }
      const patch = Object.fromEntries(
        Object.entries(contents(next)).filter(
          ([k, v]) => !isDeepStrictEqual(current[k], v),
        ),
      );
      edits.push({ table: t, before: current, patch });
    }
    if (desired.size !== plan.rows[t].length)
      throw Error("Duplicate import ID.");
  }
  const created = tables.reduce((n, t) => n + additions[t].length, 0);
  const summary = { created, updated: edits.length, preserved: preserved.size };
  if (!apply) return { ...summary, manifest };
  progress("Uploading and verifying product images and logos");
  const queue = Array.from(plan.media);
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      let item;
      while ((item = queue.shift())) await target.media(...item);
    }),
  );
  for (const t of tables) {
    const batches =
      t === "categories"
        ? [
            additions[t].filter((r) => !r.parent_id),
            additions[t].filter((r) => r.parent_id),
          ]
        : [additions[t]];
    progress("Syncing " + t + " (" + additions[t].length + " new)");
    for (const batch of batches)
      for (let i = 0; i < batch.length; i += 80)
        await target.insert(t, batch.slice(i, i + 80));
    for (const edit of edits.filter((e) => e.table === t))
      await target.update(t, edit.before, edit.patch);
  }
  const final = await target.rows(plan.rows);
  for (const t of tables) {
    const index = new Map(final[t].map((row) => [rowKey(row), row]));
    for (const row of plan.rows[t]) {
      const token = identity(t, row);
      const saved = index.get(rowKey(row));
      if (!saved && t === "product_seo" && preserved.has(token)) continue;
      if (!saved)
        throw Error("Missing " + t + " on verification. Run the sync again.");
      assertScope(storeId, saved);
      if (preserved.has(token)) continue;
      if (
        checksum(saved) !== checksum(row) ||
        saved.slug !== row.slug ||
        saved.sku !== row.sku
      )
        throw Error(
          "ECOM data differs from the import in " +
            t +
            ". Check the saved record before retrying.",
        );
      if (additions[t].includes(row)) {
        for (const key of ["status", "stock_quantity", "google_sync_status"])
          if (key in row && saved[key] !== row[key])
            throw Error("Review initial " + key + " in " + t);
      }
      manifest[token] = checksum(saved);
    }
  }
  return { ...summary, manifest };
}

export async function connect(
  key: string,
  expectedId?: string,
  request: typeof fetch = fetch,
): Promise<SyncTarget> {
  if (!key || key.length < 40)
    throw Error("The server credential for ECOM is missing.");
  const send = async (
    resource: string,
    init: RequestInit = {},
    pub = false,
  ) => {
    const headers = new Headers(init.headers);
    if (!pub) {
      headers.set("apikey", key);
      if (!key.startsWith("sb_secret_"))
        headers.set("Authorization", "Bearer " + key);
    }
    try {
      return await request(project + resource, {
        ...init,
        headers,
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(30000),
      });
    } catch {
      throw Error(
        "Cannot reach the configured ECOM Supabase project. Check this computer’s network and try again.",
      );
    }
  };
  async function rest(
    table: string,
    filter: Record<string, string>,
    method = "GET",
    data?: unknown,
  ) {
    const res = await send(
      "/rest/v1/" + table + "?" + new URLSearchParams(filter),
      {
        method,
        headers: {
          "Content-Type": "application/json",
          Prefer:
            method === "PATCH" ? "return=representation" : "return=minimal",
        },
        body: data === undefined ? undefined : JSON.stringify(data),
      },
    );
    if (!res.ok) {
      const code = (await res.json().catch(() => ({}))).code;
      throw Error(
        "ECOM " +
          method +
          " " +
          table +
          " failed (HTTP " +
          res.status +
          (typeof code === "string" && /^[A-Z0-9_]+$/.test(code)
            ? ", " + code
            : "") +
          ").",
      );
    }
    return method === "POST" ? [] : await res.json();
  }
  const apex = "apexrelaysports.com";
  const domains = [apex, domain].flatMap((h) => [
    h,
    "https://" + h,
    h + "/",
    "https://" + h + "/",
  ]);
  const stores = await rest("stores", {
    select:
      "id,domain,name,owner_user_id,google_content_language,product_url_path,source_locale_has_prefix",
    or: "(" + domains.map((h) => "domain.ilike." + h).join(",") + ")",
    limit: "2",
  });
  if (stores.length !== 1)
    throw Error(
      stores.length
        ? "Multiple Apex Relay domains found. Resolve the duplicates in ECOM."
        : "No Apex Relay store found. Save the store name Apex Relay and domain " +
            domain +
            " in ECOM Settings after signing in with its dedicated account.",
    );
  const store = stores[0],
    storeId = store.id;
  if (
    !validStoreId(storeId) ||
    !domains.includes(store.domain?.toLowerCase()) ||
    store.name?.trim().toLowerCase() !== "apex relay" ||
    (expectedId && expectedId !== storeId)
  )
    throw Error(
      "Store name, domain or linked ECOM store ID does not match Apex Relay.",
    );
  if (
    store.google_content_language !== "en" ||
    store.product_url_path !== "products" ||
    store.source_locale_has_prefix
  )
    throw Error(
      "Select English and the products URL path without an English prefix for Apex Relay in ECOM.",
    );
  if (!/^user_[a-zA-Z0-9]+$/.test(store.owner_user_id))
    throw Error("ECOM store has no Clerk owner.");
  const owners = await rest("store_members", {
    select: "store_id",
    store_id: "eq." + storeId,
    user_id: "eq." + store.owner_user_id,
    role: "eq.owner",
    removed_at: "is.null",
  });
  if (owners.length !== 1 || owners[0].store_id !== storeId)
    throw Error("An active Apex Relay owner membership is required.");
  const scope = { store_id: "eq." + storeId };
  return {
    storeId,
    async rows(plan) {
      const result = emptyRows();
      for (const t of tables) {
        const select = Object.keys(plan[t][0]).join(",");
        for (let offset = 0; ; offset += 100) {
          const batch: Row[] = await rest(t, {
            ...scope,
            select,
            order: fieldFor(t) + ".asc",
            offset: String(offset),
            limit: "100",
          });
          for (const r of batch) assertScope(storeId, r);
          result[t].push(...batch);
          if (batch.length < 100) break;
        }
      }
      return result;
    },
    async insert(t, batch) {
      for (const row of batch) assertScope(storeId, row);
      await rest(t, {}, "POST", batch);
    },
    async update(t, before, patch) {
      assertScope(storeId, before);
      const query: Record<string, string> = {
        ...scope,
        [fieldFor(t)]: "eq." + rowKey(before),
        select: fieldFor(t),
      };
      if (before.status) query.status = "eq.draft";
      if (t === "product_seo") {
        const p = await rest("products", {
          ...scope,
          id: "eq." + rowKey(before),
          select: "status",
        });
        if (p[0]?.status !== "draft")
          throw Error("Product left draft status during sync.");
      }
      // Compare edited values on the server too, so concurrent changes are never overwritten.
      for (const k of Object.keys(patch)) {
        if (locked.has(k)) throw Error("Cannot change " + k + " in ECOM.");
        const old = before[k];
        if (old === null) query[k] = "is.null";
        else if (Array.isArray(old))
          query[k] = "eq.{" + old.map((x) => JSON.stringify(x)).join(",") + "}";
        else
          query[k] =
            "eq." +
            (typeof old === "object" ? JSON.stringify(old) : String(old));
      }
      const changed = await rest(t, query, "PATCH", patch);
      if (changed.length !== 1)
        throw Error(
          "An ECOM record changed during the sync. Review and retry.",
        );
    },
    async media(object, bytes) {
      if (!object.startsWith(storeId + "/apex-relay/") || object.includes(".."))
        throw Error("Invalid media destination.");
      const url = "/storage/v1/object/" + bucket + "/" + object;
      const verify = async () => {
        const check = await send(
          publicMedia(object).slice(project.length),
          {},
          true,
        );
        return check.ok && Buffer.from(await check.arrayBuffer()).equals(bytes);
      };
      const found = await send(url, { method: "HEAD" });
      if (!found.ok) {
        const result = await send(url, {
          method: "POST",
          headers: {
            "Content-Type": "image/webp",
            "x-upsert": "false",
            "Cache-Control": "max-age=31536000",
          },
          body: new Uint8Array(bytes),
        });
        if (!result.ok && result.status !== 409 && result.status !== 400)
          throw Error("ECOM image upload failed (HTTP " + result.status + ").");
      }
      if (!(await verify()))
        throw Error(
          "Unable to verify the uploaded image " +
            object.split("/").at(-1) +
            ". Check the store-images bucket and retry.",
        );
    },
  };
}
