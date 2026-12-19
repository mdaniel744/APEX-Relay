import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
  unlinkSync,
  openSync,
  closeSync,
} from "node:fs";
import path from "node:path";
import { parseEnv } from "node:util";
import { catalogPlan, project, validStoreId } from "./ecom-catalog";
import { connect, syncPlan, type Manifest } from "./ecom-sync";
import type { Product } from "./catalog";

export type SyncSummary = {
  storeId: string;
  verifiedAt: string;
  brands: number;
  categories: number;
  families: number;
  variants: number;
  media: number;
  created: number;
  updated: number;
  preserved: number;
};
type Connection = { summary: SyncSummary; manifest: Manifest };
function storage() {
  const dir = path.resolve(process.env.APEX_DATA_DIR || "data");
  return {
    dir,
    file: path.join(dir, "ecom-sync.json"),
    lock: path.join(dir, "ecom-sync.lock"),
  };
}
function readConnection(): Connection | undefined {
  const { file } = storage();
  if (!existsSync(file)) return;
  const data = JSON.parse(readFileSync(file, "utf8")) as Connection;
  if (!data?.summary || !validStoreId(data.summary.storeId) || !data.manifest)
    throw Error(
      "The saved ECOM link is incomplete. Check the local sync receipt.",
    );
  return data;
}
export function storefrontBinding() {
  const pin = process.env.APEX_ECOM_STORE_ID?.trim();
  const prior = readConnection()?.summary;
  const storeId = pin || prior?.storeId;
  if (
    !storeId &&
    !process.env.APEX_ECOM_SERVICE_ROLE_KEY &&
    process.env.APEX_ECOM_REQUIRED !== "1"
  )
    return null;
  if (
    !storeId ||
    !validStoreId(storeId) ||
    (pin && prior && pin !== prior.storeId)
  )
    throw Error("ECOM store ID does not match the verified link.");
  const file =
    process.env.APEX_LOCAL_PREVIEW === "1" &&
    process.env.APEX_ECOM_DASHBOARD_ENV;
  const key =
    process.env.APEX_ECOM_SERVICE_ROLE_KEY ||
    (file ? dashboardCredential(file) : "");
  if (!key) throw Error("Missing ECOM server configuration.");
  return { storeId, key };
}
export function ecomStatus() {
  const previous = readConnection()?.summary;
  const configured =
    !!process.env.APEX_ECOM_SERVICE_ROLE_KEY &&
    !!process.env.APEX_ECOM_STORE_ID;
  return {
    last: previous,
    canSync:
      configured ||
      !!(
        previous &&
        process.env.APEX_LOCAL_PREVIEW === "1" &&
        process.env.APEX_ECOM_DASHBOARD_ENV
      ),
  };
}
export function dashboardCredential(filename: string) {
  const env = parseEnv(readFileSync(filename, "utf8"));
  if (env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") !== project)
    throw Error(
      "The ECOM dashboard points to another project. No upload was made.",
    );
  if (!env.SUPABASE_SERVICE_ROLE_KEY)
    throw Error("The ECOM dashboard server configuration is incomplete.");
  return env.SUPABASE_SERVICE_ROLE_KEY;
}
export async function syncFromAdmin(products: Product[]) {
  if (!ecomStatus().canSync)
    throw Error("Finish linking this store with the ECOM sync command first.");
  const key =
    process.env.APEX_ECOM_SERVICE_ROLE_KEY ||
    dashboardCredential(process.env.APEX_ECOM_DASHBOARD_ENV!);
  return runSync(products, key, true);
}

export async function runSync(
  products: Product[],
  key: string,
  apply: boolean,
  log: (message: string) => void = () => {},
) {
  const { dir, file, lock } = storage();
  mkdirSync(dir, { recursive: true });
  let fd: number;
  try {
    fd = openSync(lock, "wx");
  } catch {
    throw Error(
      "ECOM sync is already running or the data directory is locked.",
    );
  }
  try {
    const prior = readConnection();
    const pin = process.env.APEX_ECOM_STORE_ID || prior?.summary.storeId;
    if (prior && prior.summary.storeId !== pin)
      throw Error("Store ID differs from the linked Apex Relay store.");
    const target = await connect(key, pin);
    log("Verified the Apex Relay domain, owner membership and store ID.");
    const plan = catalogPlan(products, target.storeId);
    const { manifest, ...totals } = await syncPlan(
      target,
      plan,
      prior?.manifest || {},
      apply,
      log,
    );
    const summary: SyncSummary = {
      storeId: target.storeId,
      verifiedAt: new Date().toISOString(),
      brands: plan.rows.brands.length,
      categories: plan.rows.categories.length,
      families: plan.rows.product_families.length,
      variants: plan.rows.products.length,
      media: plan.media.size,
      ...totals,
    };
    if (apply) {
      writeFileSync(file + ".tmp", JSON.stringify({ summary, manifest }), {
        mode: 0o600,
      });
      renameSync(file + ".tmp", file);
    }
    return summary;
  } finally {
    closeSync(fd);
    unlinkSync(lock);
  }
}
