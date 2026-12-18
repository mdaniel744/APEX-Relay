import { adminKey, transact } from "../lib/storage";
transact((s) => s.products.length).then((n) =>
  console.log(
    "Store database ready.",
    n,
    "product records. Admin access code:",
    process.env.APEX_ADMIN_KEY ? "(configured)" : adminKey(),
  ),
);
