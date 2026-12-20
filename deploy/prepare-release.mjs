// Invoked by the root-owned release script, outside the unprivileged Next.js build.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { parseEnv } from "node:util";
import { DatabaseSync, backup } from "node:sqlite";
import path from "node:path";

const projectRef = "wizrktgdocaemfkzlkxp";
// Only the public anon (or publishable) key may reach the server.
export function isPublicKey(key) {
  if (typeof key !== "string" || !/^[A-Za-z0-9._-]{40,2048}$/.test(key))
    return false;
  if (key.startsWith("sb_publishable_")) return true;
  const parts = key.split(".");
  if (parts.length !== 3) return false;
  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString());
    return claims?.role === "anon" && claims?.ref === projectRef;
  } catch {
    return false;
  }
}

export function linkedConfig(previous, { storeId, anonKey }) {
  const settings = parseEnv(previous);
  if (
    settings.APEX_ORIGIN !== "https://www.apexrelaysports.com" ||
    settings.APEX_DATA_DIR !== "/var/lib/apex-relay" ||
    (settings.APEX_ECOM_STORE_ID && settings.APEX_ECOM_STORE_ID !== storeId) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      storeId,
    ) ||
    !isPublicKey(anonKey)
  ) {
    throw Error(
      "Apex Relay configuration mismatch. Stopping before the release.",
    );
  }
  // Drops any dashboard secret left from older releases.
  const keep = previous
    .split(/\r?\n/)
    .filter(
      (l) =>
        !/^\s*APEX_ECOM_(STORE_ID|ANON_KEY|SERVICE_ROLE_KEY|REQUIRED)\s*=/.test(
          l,
        ),
    );
  while (keep.length && !keep.at(-1).trim()) keep.pop();
  return [
    ...keep,
    "APEX_ECOM_STORE_ID=" + storeId,
    "APEX_ECOM_ANON_KEY=" + anonKey,
    "APEX_ECOM_REQUIRED=1",
    "",
  ].join("\n");
}

// Runs on the VPS with the public key only. The owner, name and domain checks
// need the dashboard secret, so deploy/publish.mjs runs them on the workstation
// before anything is sent here.
async function prepare() {
  process.umask(0o077);
  const { storeId, anonKey } = JSON.parse(readFileSync(0, "utf8"));
  const config = linkedConfig(readFileSync("/etc/apex-relay.env", "utf8"), {
    storeId,
    anonKey,
  });
  const project = "https://" + projectRef + ".supabase.co/rest/v1/";
  async function get(table, params) {
    const res = await fetch(
      project + table + "?" + new URLSearchParams(params),
      {
        headers: { apikey: anonKey, Authorization: "Bearer " + anonKey },
        redirect: "error",
        signal: AbortSignal.timeout(18000),
      },
    );
    if (!res.ok)
      throw Error(
        "ECOM preflight failed on " + table + " (HTTP " + res.status + ").",
      );
    return res.json();
  }
  const stores = await get("stores", { id: "eq." + storeId, select: "id" });
  if (stores.length !== 1 || stores[0].id !== storeId)
    throw Error("The store ID is not visible in ECOM.");
  const active = await get("products", {
    store_id: "eq." + storeId,
    select: "id",
    status: "eq.active",
    currency: "eq.USD",
    limit: "1000",
  });
  if (!active.length) throw Error("No active products in ECOM.");
  console.log(
    "ECOM preflight passed for Apex Relay with " +
      active.length +
      " active SKUs.",
  );
  writeFileSync(path.join(process.argv[2], "connected.env"), config, {
    flag: "wx",
    mode: 0o600,
  });
}

async function snapshot() {
  process.umask(0o077);
  const dbFile = "/var/lib/apex-relay/store.sqlite";
  if (!existsSync(dbFile)) return;
  const directory = "/opt/apex-relay/backups";
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(dbFile, { readOnly: true });
  try {
    await backup(db, path.join(directory, "before-" + Date.now() + ".sqlite"));
    console.log("Saved a private backup of the Apex Relay order database.");
  } finally {
    db.close();
  }
}

if (import.meta.main) {
  try {
    if (process.argv[2] === "--backup") await snapshot();
    else await prepare();
  } catch (error) {
    console.error(
      error instanceof SyntaxError
        ? "Invalid deployment settings."
        : error.message,
    );
    process.exitCode = 1;
  }
}
