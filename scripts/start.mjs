import { fork, spawn } from "node:child_process";
import net from "node:net";
import {
  existsSync,
  readFileSync,
  rmSync,
  watchFile,
  writeFileSync,
} from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const host = "127.0.0.1";
const ports = [4548, 4547, ...Array.from({ length: 14 }, (_, i) => 4549 + i)];
const urlFor = (port) => "http://" + host + ":" + port + "/";
const control = ".next-search/.apex-preview";
const worker = process.argv[2] === "--serve" && !!process.send;

function canListen(port) {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", (error) => {
      if (["EADDRINUSE", "EACCES"].includes(error.code)) resolve(false);
      else reject(error);
    });
    server.listen(port, host, () => server.close(() => resolve(true)));
  });
}

async function verify(url, timeoutMs) {
  const options = { signal: AbortSignal.timeout(timeoutMs), redirect: "error" };
  const health = await fetch(url + "api/health", options);
  const status = health.ok ? await health.json() : {};
  if (
    !status.ready ||
    status.version !== 3 ||
    !status.catalogSource ||
    status.service !== "apex-relay"
  )
    throw new Error("The store database is not ready.");
  const home = await fetch(url, options);
  const html = await home.text();
  if (
    !home.ok ||
    !html.includes("Apex Relay home") ||
    !html.includes("data-product-catalog") ||
    !html.includes("footerPolicies") ||
    !html.includes("careFooter")
  )
    throw new Error(
      "The store home page failed its check (HTTP " + home.status + ").",
    );
  const report = {
    source: status.catalogSource,
    products: status.visibleProducts,
    variants: status.visibleVariants,
    checkedAt: new Date().toISOString(),
  };
  writeFileSync(".next-search/.catalog-check.json", JSON.stringify(report));
  if (report.source === "unavailable")
    console.warn(
      "ECOM is unavailable. Check the dashboard configuration and connection.",
    );
  if (report.source === "ecom")
    console.log(
      "ECOM connected. " +
        report.products +
        " visible models, " +
        report.variants +
        " visible SKUs.",
    );
}

function openStore(url) {
  if (process.platform !== "win32" || process.env.NO_OPEN) return;
  const opener = spawn("rundll32.exe", ["url.dll,FileProtocolHandler", url], {
    windowsHide: true,
    stdio: "ignore",
  });
  opener.on("error", () =>
    console.log("Open this address in your browser: " + url),
  );
  opener.unref();
}

async function start() {
  const production = existsSync(".next-search/BUILD_ID");
  const restart = process.argv[2] === "--restart";
  const background = process.argv[2] === "--background" || restart;
  if (restart && !production)
    throw new Error("Build the new preview before restarting.");
  if (process.argv[2] === "--stop" || restart) {
    const registered = [
      control,
      ".next-ecom/.apex-preview",
      ".next-care/.apex-preview",
      ".next-motion/.apex-preview",
      ".next-products/.apex-preview",
    ].filter(existsSync);
    if (!registered.length && !restart)
      console.log("No background preview is registered.");
    for (const file of registered) {
      const { port } = JSON.parse(readFileSync(file, "utf8"));
      if (!ports.includes(port))
        throw new Error("Invalid local preview registration.");
      rmSync(file);
      console.log(
        "Requested shutdown of the Apex Relay background preview on " +
          port +
          ".",
      );
      for (let i = 0; i < 30 && !(await canListen(port)); i++) await wait(100);
    }
    if (!restart) return;
  }
  if (background && !production)
    throw new Error(
      "Run the launcher without --background for development mode.",
    );
  let port;
  if (worker) {
    port = Number(process.argv[3]);
    if (!ports.includes(port)) throw new Error("Invalid local preview port.");
  } else {
    // Prefer the bookmarked URL and reuse an existing preview on any fallback.
    for (const candidate of ports) {
      if (await canListen(candidate)) {
        port ??= candidate;
        continue;
      }
      try {
        await verify(urlFor(candidate), 3000);
      } catch {
        continue;
      }
      console.log("Apex Relay is already running at " + urlFor(candidate));
      openStore(urlFor(candidate));
      return;
    }
    if (!port)
      throw new Error("No local port is available between 4547 and 4562.");
    await import("./setup.mjs");
  }
  const url = urlFor(port);
  if (background) {
    const child = fork(
      fileURLToPath(import.meta.url),
      ["--serve", String(port)],
      {
        detached: true,
        windowsHide: true,
        stdio: ["ignore", "ignore", "ignore", "ipc"],
      },
    );
    await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", () =>
        reject(
          new Error("Preview failed. Run without --background for details."),
        ),
      );
      child.once("message", (message) => {
        if (message === "ready") resolve();
        else reject(new Error(String(message)));
      });
    });
    child.disconnect();
    child.unref();
    try {
      const report = JSON.parse(
        readFileSync(".next-search/.catalog-check.json", "utf8"),
      );
      if (report.source === "ecom")
        console.log(
          "ECOM connected. " +
            report.products +
            " visible models, " +
            report.variants +
            " visible SKUs.",
        );
      else if (report.source === "unavailable")
        console.warn(
          "ECOM unavailable. Check the dashboard configuration and connection.",
        );
    } catch {}
    console.log("Apex Relay is running in the background at " + url);
    console.log("Use Start-Racing-Store.cmd --stop to stop this preview.");
    openStore(url);
    return;
  }
  if (worker) {
    // This private marker only controls our own child. Never kill a saved PID.
    const marker = JSON.stringify({ port, pid: process.pid });
    writeFileSync(control, marker);
    const ownsPreview = () => {
      try {
        return readFileSync(control, "utf8") === marker;
      } catch {
        return false;
      }
    };
    process.on("exit", () => {
      if (ownsPreview()) rmSync(control, { force: true });
    });
    watchFile(control, { interval: 1000, persistent: false }, () => {
      if (!ownsPreview()) process.emit("SIGINT");
    });
  }
  if (!production)
    console.log("Compiling the store for the first time. Please wait.");
  const app = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      ...(production ? ["start"] : ["dev", "--webpack"]),
      "-H",
      host,
      "-p",
      String(port),
    ],
    {
      stdio: "inherit",
      env: {
        ...process.env,
        APEX_ECOM_DASHBOARD_ENV:
          process.env.APEX_ECOM_DASHBOARD_ENV ||
          fileURLToPath(
            new URL("../../../ECOM%20Dashboard/.env.local", import.meta.url),
          ),
        APEX_LOCAL_PREVIEW: "1",
        APEX_SEARCH_PREVIEW:
          process.env.APEX_ECOM_STORE_ID ||
          existsSync((process.env.APEX_DATA_DIR || "data") + "/ecom-sync.json")
            ? "1"
            : "0",
        NEXT_TELEMETRY_DISABLED: "1",
      },
    },
  );
  let stopping = false;
  app.on("error", (error) => {
    console.error(error.message);
    process.exit(1);
  });
  app.on("exit", (code) => {
    if (!stopping)
      console.error(
        "The store server stopped. See the startup messages above.",
      );
    process.exit(stopping ? 0 : code || 1);
  });
  process.on("SIGINT", () => {
    stopping = true;
    app.kill();
  });
  const deadline = Date.now() + 120000;
  let failure;
  while (Date.now() < deadline) {
    try {
      await verify(url, 30000);
      if (worker) {
        process.send("ready");
        return;
      }
      console.log("\nApex Relay is ready at " + url);
      console.log("Keep this window open. Press Ctrl+C to stop.");
      openStore(url);
      return;
    } catch (error) {
      failure = error;
    }
    await wait(450);
  }
  console.error(
    "Could not verify " +
      url +
      " - " +
      (failure?.cause?.message || failure?.message),
  );
  app.kill();
}
start().catch((error) => {
  if (worker && process.connected) process.send(error.message);
  console.error(error.message);
  process.exitCode = 1;
});
