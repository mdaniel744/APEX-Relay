import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
if (existsSync(".env.local")) loadEnvFile(".env.local");
if (Number(process.versions.node.split(".")[0]) < 24)
  throw Error("Node 24 or later required");
if (!existsSync("node_modules/next/package.json"))
  execFileSync(
    process.platform === "win32" ? process.env.ComSpec || "cmd.exe" : "npm",
    [
      ...(process.platform === "win32" ? ["/d", "/c", "npm.cmd"] : []),
      "ci",
      "--no-audit",
      "--no-fund",
    ],
    { stdio: "inherit", shell: false },
  );
execFileSync(process.execPath, ["--import", "tsx", "scripts/seed.ts"], {
  stdio: "inherit",
});
