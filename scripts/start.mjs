import { spawn } from "node:child_process";
import net from "node:net";
import { existsSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";
import { fileURLToPath } from "node:url";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const host = "127.0.0.1";
const firstPort = 4547;
const urlFor = (port) => "http://" + host + ":" + port + "/";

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
  if (!status.ready || status.version !== 3)
    throw new Error("The store database is not ready.");
  const home = await fetch(url, options);
  const html = await home.text();
  if (
    !home.ok ||
    !html.includes("Apex Relay home") ||
    !html.includes("Shop by category")
  )
    throw new Error(
      "The store home page failed its check (HTTP " + home.status + ").",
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
  let port = firstPort;
  while (!(await canListen(port))) {
    let isStore = false;
    try {
      await verify(urlFor(port), 3000);
      isStore = true;
    } catch {
      console.log("Port " + port + " is unavailable. Trying the next port.");
    }
    if (isStore) {
      console.log("Apex Relay is already running at " + urlFor(port));
      openStore(urlFor(port));
      return;
    }
    if (++port >= firstPort + 16)
      throw new Error("No local port is available between 4547 and 4562.");
  }
  await import("./setup.mjs");
  const url = urlFor(port);
  const production = existsSync(".next-payments/BUILD_ID");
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
    { stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } },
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
  console.error(error.message);
  process.exitCode = 1;
});
