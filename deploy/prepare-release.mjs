// Invoked by the root-owned release script, outside the unprivileged Next.js build.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { parseEnv } from "node:util";
import { DatabaseSync, backup } from "node:sqlite";
import path from "node:path";

export function linkedConfig(previous, { storeId, key }) {
  const settings = parseEnv(previous);
  if (
    settings.APEX_ORIGIN !== "https://www.apexrelaysports.com" ||
    settings.APEX_DATA_DIR !== "/var/lib/apex-relay" ||
    (settings.APEX_ECOM_STORE_ID && settings.APEX_ECOM_STORE_ID !== storeId) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(
      storeId,
    ) ||
    typeof key !== "string" ||
    !/^[A-Za-z0-9._-]{40,2048}$/.test(key)
  ) {
    throw Error(
      "Apex Relay configuration mismatch. Stopping before the release.",
    );
  }
  const keep = previous
    .split(/\r?\n/)
    .filter(
      (l) => !/^\s*APEX_ECOM_(STORE_ID|SERVICE_ROLE_KEY|REQUIRED)\s*=/.test(l),
    );
  return [
    ...keep,
    "APEX_ECOM_STORE_ID=" + storeId,
    "APEX_ECOM_SERVICE_ROLE_KEY=" + key,
    "APEX_ECOM_REQUIRED=1",
    "",
  ].join("\n");
}

async function prepare() {
  process.umask(0o077);
  const { storeId, key } = JSON.parse(readFileSync(0, "utf8"));
  const config = linkedConfig(readFileSync("/etc/apex-relay.env", "utf8"), {
    storeId,
    key,
  });
  const project = "https://wizrktgdocaemfkzlkxp.supabase.co/rest/v1/";
  async function get(table, params) {
    const res = await fetch(
      project + table + "?" + new URLSearchParams(params),
      {
        headers: {
          apikey: key,
          ...(key.startsWith("sb_secret_")
            ? {}
            : { Authorization: "Bearer " + key }),
        },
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
  const stores = await get("stores", {
    id: "eq." + storeId,
    select: "id,name,domain",
  });
  if (
    stores.length !== 1 ||
    stores[0].id !== storeId ||
    stores[0].name.trim().toLowerCase() !== "apex relay" ||
    !/^(https:\/\/)?(www\.)?apexrelaysports\.com\/?$/i.test(stores[0].domain)
  )
    throw Error("The store ID is not linked to Apex Relay.");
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
