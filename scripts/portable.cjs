// Launcher for a self-contained Next.js standalone directory on Windows.
const { spawn } = require("node:child_process");
const net = require("node:net"),
  path = require("node:path"),
  fs = require("node:fs");
const { setTimeout: wait } = require("node:timers/promises");
const { createHmac } = require("node:crypto");
async function launch() {
  if (+process.versions.node.split(".")[0] < 24)
    throw Error("Please install Node.js 24 or newer.");
  const dir = __dirname;
  process.chdir(dir);
  const host = "127.0.0.1";
  let port = 4547;
  while (
    !(await new Promise((resolve) => {
      const s = net.createServer();
      s.once("error", () => resolve(false));
      s.listen(port, host, () => s.close(() => resolve(true)));
    }))
  )
    if (++port >= 4563) throw Error("No available port between 4547 and 4562.");
  const url = "http://" + host + ":" + port;
  const data =
    process.env.APEX_SMOKE_ONLY === "1"
      ? fs.mkdtempSync(
          path.join(require("node:os").tmpdir(), "relay-standalone-"),
        )
      : path.join(dir, "data");
  Object.assign(process.env, {
    NODE_ENV: "production",
    HOSTNAME: host,
    PORT: String(port),
    NEXT_TELEMETRY_DISABLED: "1",
    APEX_DATA_DIR: data,
    DATABASE_URL: "",
    APEX_CATALOG_VERIFIED: "",
    APEX_PUBLIC_STORE: "",
    APEX_GOOGLE_FEED: "",
    APEX_LIVE_PAYMENTS: "",
    APEX_BANK_TRANSFER_ENABLED: "false",
    APEX_CRYPTO_PROVIDER: "",
    SALES_TAX_BPS: "{}",
    APEX_ORIGIN: url,
    STRIPE_SECRET_KEY: "",
    STRIPE_WEBHOOK_SECRET: "",
    APEX_SECRET: "",
    APEX_ADMIN_KEY: "",
  });
  fs.mkdirSync(data, { recursive: true });
  const key = path.join(data, "key");
  if (!fs.existsSync(key))
    fs.writeFileSync(
      key,
      require("node:crypto").randomBytes(32).toString("hex"),
      { mode: 0o600 },
    );
  const code = createHmac("sha256", fs.readFileSync(key, "utf8").trim())
    .update("admin-local")
    .digest("hex")
    .slice(0, 16);
  require("./server.js");
  for (let i = 0; i < 90; i++) {
    try {
      const h = await fetch(url + "/api/health", {
        signal: AbortSignal.timeout(5000),
      });
      if (h.ok && (await h.json()).ready) {
        const html = await (await fetch(url)).text();
        if (!html.includes("Shop by category"))
          throw Error("Missing storefront");
        console.log("Apex Relay is ready at " + url);
        if (process.env.APEX_SMOKE_ONLY === "1") {
          const files = [
            "/hero.webp",
            "/gear/white-orange-full-face-helmet-copper-visor.webp",
            "/cart",
            "/sitemap.xml",
            "/products/lean?variant=LEAN-38",
            "/helmets",
            "/checkout",
            "/admin",
            "/communications/kit-builder",
            html.match(/href="([^"]+\.css[^"]*)"/)?.[1],
          ].filter(Boolean);
          for (const f of files) {
            const r = await fetch(url + f);
            if (!r.ok) throw Error("Cannot load " + f);
            await r.arrayBuffer();
          }
          const login = await fetch(url + "/api/store", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "login", code }),
          });
          if (!login.ok) throw Error("Staff login failure");
          console.log("Standalone pages, assets, CSS and staff login passed.");
          process.exit(0);
        }
        console.log(
          "Staff access code: " +
            code +
            "\nKeep this window open. Press Ctrl+C to stop.",
        );
        if (!process.env.NO_OPEN)
          spawn("rundll32.exe", ["url.dll,FileProtocolHandler", url], {
            windowsHide: true,
          });
        return;
      }
    } catch (e) {
      if (i > 10) throw e;
    }
    await wait(350);
  }
  throw Error(
    "Local startup timed out. Make sure the entire folder is extracted.",
  );
}
launch().catch((e) => {
  console.error(e);
  process.exit(1);
});
