import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { catalogPlan } from "../lib/ecom-catalog";
import { dashboardCredential, runSync } from "../lib/ecom-run";
import type { Product } from "../lib/catalog";

async function run() {
  const mode = process.argv[2] || "--check";
  if (
    !["--plan", "--check", "--apply"].includes(mode) ||
    process.argv.length > 3
  )
    throw Error("Use --plan, --check or --apply.");
  let products: Product[];
  if (process.env.DATABASE_URL) {
    const { snapshot } = await import("../lib/storage");
    products = (await snapshot()).products;
  } else {
    const file = path.resolve(
      process.env.APEX_DATA_DIR || "data",
      "store.sqlite",
    );
    if (!existsSync(file))
      throw Error(
        "Open the local Apex Relay store first to initialize its catalog.",
      );
    const db = new DatabaseSync(file, { readOnly: true });
    try {
      const record = db
        .prepare(
          "SELECT json_extract(payload, '$.products') AS products FROM workspace WHERE id=1",
        )
        .get();
      if (!record?.products) throw Error("No saved store catalog was found.");
      products = JSON.parse(String(record.products));
    } finally {
      db.close();
    }
  }
  const { rows, media, skipped } = catalogPlan(
    products,
    "00000000-0000-4000-8000-000000000000",
  );
  console.log(
    "Apex Relay | " +
      rows.brands.length +
      " brands | " +
      rows.categories.length +
      " categories | " +
      rows.product_families.length +
      " families | " +
      rows.products.length +
      " SKUs | " +
      media.size +
      " images.",
  );
  console.log(
    "Excluded " +
      skipped +
      " sample, bundle or unpublished records. New variants enter ECOM as drafts with zero sellable stock.",
  );
  if (mode === "--plan") {
    console.log("Local checks passed. No remote requests.");
    return;
  }
  const source =
    process.env.APEX_ECOM_DASHBOARD_ENV ||
    path.resolve("..", "..", "ECOM Dashboard", ".env.local");
  if (!process.env.APEX_ECOM_SERVICE_ROLE_KEY && !existsSync(source))
    throw Error(
      "No dashboard configuration found. Set APEX_ECOM_DASHBOARD_ENV to the dashboard environment file.",
    );
  const key =
    process.env.APEX_ECOM_SERVICE_ROLE_KEY || dashboardCredential(source);
  const summary = await runSync(products, key, mode === "--apply", console.log);
  console.log(
    mode === "--apply"
      ? "ECOM sync verified."
      : "Read-only check complete. No writes.",
  );
  console.log(
    summary.created +
      " new records | " +
      summary.updated +
      " changes | " +
      summary.preserved +
      " records protected.",
  );
  if (mode === "--apply")
    console.log(
      summary.families +
        " families and " +
        summary.variants +
        " SKU records verified. See ECOM > Products > Drafts.",
    );
}
run().catch((e) => {
  console.error(
    e instanceof Error ? e.message : "Could not finish the ECOM sync.",
  );
  process.exitCode = 1;
});
