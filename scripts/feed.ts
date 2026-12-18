import { snapshot } from "../lib/storage";
import { productSchema } from "../lib/seo";
import { feed } from "../lib/merchant";
import { writeFileSync, mkdirSync, renameSync } from "node:fs";
import { execFileSync } from "node:child_process";
snapshot().then(({ products }) => {
  if (feed(products).includes("<item>")) throw Error("Demo leak");
  mkdirSync("test-output", { recursive: true });
  writeFileSync(
    "test-output/private-markup.json",
    JSON.stringify(
      products.map((p) => productSchema(p,products,"https://preview.invalid")),
      null,
      2,
    ),
  );
  const out = "test-output/preview.xml";
  writeFileSync(out + ".tmp", feed(products, true));
  execFileSync(
    process.platform === "win32" ? "python" : "python3",
    ["scripts/verify.py", out + ".tmp"],
    { stdio: "inherit" },
  );
  renameSync(out + ".tmp", out);
  console.log("Public offers: 0. Private test only.");
});
