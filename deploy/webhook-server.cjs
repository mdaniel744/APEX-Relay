// GitHub push-to-deploy listener for Apex Relay (same shape as the abox-storage
// and hahn-container listeners on this VPS). Verifies the HMAC-SHA256 signature
// over the raw body, accepts only pushes to DEPLOY_BRANCH and starts
// deploy/deploy.sh detached, one run at a time. A push that arrives during a run
// queues one follow-up run, so the newest commit always gets deployed.
// Runs under pm2 as `apex-relay-webhook` on 127.0.0.1:9014. No dependencies.
const http = require("node:http");
const crypto = require("node:crypto");
const fs = require("node:fs");
const { spawn } = require("node:child_process");
const path = require("node:path");

// The secret lives outside the repo so it never reaches git or pm2's dump.
const ENV_FILE =
  process.env.WEBHOOK_ENV_FILE || "/root/.config/apex-relay/webhook.env";
function fromEnvFile(name) {
  try {
    const line = fs
      .readFileSync(ENV_FILE, "utf8")
      .split(/\r?\n/)
      .find((l) => l.startsWith(name + "="));
    return line
      ? line
          .slice(name.length + 1)
          .trim()
          .replace(/^["']|["']$/g, "")
      : undefined;
  } catch {
    return undefined;
  }
}

const PORT = Number(process.env.WEBHOOK_PORT || 9014);
const SECRET = process.env.WEBHOOK_SECRET || fromEnvFile("WEBHOOK_SECRET");
const DEPLOY_PATH = process.env.DEPLOY_PATH || path.join(__dirname, "..");
const BRANCH = process.env.DEPLOY_BRANCH || "main";
const LOG_FILE = process.env.DEPLOY_LOG || "/var/log/apex-relay-deploy.log";
const MAX_BODY = 5 * 1024 * 1024;

if (!SECRET) {
  console.error(
    "WEBHOOK_SECRET is not set (env or " + ENV_FILE + "). Refusing to start.",
  );
  process.exit(1);
}

function verifySignature(payload, signatureHeader) {
  if (
    typeof signatureHeader !== "string" ||
    !signatureHeader.startsWith("sha256=")
  )
    return false;
  const expected = Buffer.from(
    crypto.createHmac("sha256", SECRET).update(payload).digest("hex"),
    "utf8",
  );
  const provided = Buffer.from(signatureHeader.slice(7), "utf8");
  return (
    expected.length === provided.length &&
    crypto.timingSafeEqual(expected, provided)
  );
}

let running = false;
let queued = false;
function runDeploy() {
  if (running) {
    queued = true;
    console.log("[deploy] run in progress; queued one follow-up run");
    return;
  }
  running = true;
  queued = false;
  // Detached with its output in a log file, so a webhook restart never kills a
  // release half way through.
  const log = fs.openSync(LOG_FILE, "a", 0o600);
  const deploy = spawn(
    "bash",
    [path.join(DEPLOY_PATH, "deploy", "deploy.sh")],
    {
      cwd: DEPLOY_PATH,
      env: { ...process.env, DEPLOY_BRANCH: BRANCH },
      detached: true,
      stdio: ["ignore", log, log],
    },
  );
  fs.closeSync(log);
  console.log(`[deploy] started pid ${deploy.pid}, log ${LOG_FILE}`);
  deploy.on("exit", (code) => {
    running = false;
    console.log(`[deploy] finished with exit code ${code}`);
    if (queued) runDeploy();
  });
  deploy.on("error", (error) => {
    running = false;
    console.error(`[deploy] failed to start: ${error.message}`);
  });
}

const server = http.createServer((req, res) => {
  if (req.method !== "POST" || req.url.split("?")[0] !== "/deploy-hook") {
    res.writeHead(404).end("Not found");
    return;
  }
  // Keep the raw bytes: the HMAC is computed over them.
  const chunks = [];
  let size = 0;
  req.on("data", (chunk) => {
    size += chunk.length;
    if (size > MAX_BODY) {
      res.writeHead(413).end("Payload too large");
      req.destroy();
      return;
    }
    chunks.push(chunk);
  });
  req.on("end", () => {
    if (res.writableEnded) return;
    const body = Buffer.concat(chunks);
    if (!verifySignature(body, req.headers["x-hub-signature-256"])) {
      console.warn("Rejected webhook: bad signature");
      res.writeHead(401).end("Invalid signature");
      return;
    }
    const event = req.headers["x-github-event"];
    if (event === "ping") {
      res.writeHead(200).end("pong");
      return;
    }
    if (event !== "push") {
      res.writeHead(200).end(`Ignored event ${event}`);
      return;
    }
    let payload;
    try {
      payload = JSON.parse(body.toString("utf8"));
    } catch {
      res.writeHead(400).end("Invalid JSON");
      return;
    }
    if (payload.ref !== `refs/heads/${BRANCH}` || payload.deleted) {
      res.writeHead(200).end(`Ignored (not a push to ${BRANCH})`);
      return;
    }
    console.log(
      `Deploy hook accepted for ${payload.after} by ${payload.pusher?.name || "unknown"}`,
    );
    res.writeHead(202).end("Deploy triggered");
    runDeploy();
  });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`apex-relay webhook listener on 127.0.0.1:${PORT}`);
});
