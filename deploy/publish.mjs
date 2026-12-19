// Run from the linked workstation. Send the settings over verified SSH stdin only.
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("../", import.meta.url));
const repo = "https://github.com/mdaniel744/APEX-Relay.git";
const project = "https://wizrktgdocaemfkzlkxp.supabase.co";

export function remoteCommand(sha) {
  if (!/^[a-f0-9]{40}$/.test(sha || ""))
    throw Error("Supply the exact GitHub commit ID.");
  return [
    "set -eu",
    "test $(id -u) = 0",
    "test -f /etc/apex-relay.env",
    "systemctl is-active --quiet apex-relay",
    "install -d -m 700 /opt/apex-relay/sources",
    "cd /opt/apex-relay/sources",
    "src=$(mktemp -d ./release.XXXXXXXX)",
    'cd "$src"',
    "git init -q </dev/null",
    "GIT_TERMINAL_PROMPT=0 git fetch --quiet --depth=1 --no-tags " +
      repo +
      " refs/heads/main </dev/null",
    'test "$(git rev-parse FETCH_HEAD)" = ' +
      sha +
      " || { echo 'GitHub main changed. No deployment made.'; exit 1; }",
    "git -c advice.detachedHead=false checkout -q --detach " +
      sha +
      " </dev/null",
    "echo Deploying " + sha,
    "exec bash deploy/namecheap.sh release",
  ].join("; ");
}

export function workstationSettings() {
  const env = process.env;
  const data = path.resolve(root, env.APEX_DATA_DIR || "data");
  const { summary } = JSON.parse(
    readFileSync(path.join(data, "ecom-sync.json"), "utf8"),
  );
  if (
    !summary?.storeId ||
    (env.APEX_ECOM_STORE_ID && env.APEX_ECOM_STORE_ID !== summary.storeId)
  )
    throw Error("The Apex Relay store link does not match.");
  const source =
    env.APEX_ECOM_DASHBOARD_ENV ||
    path.resolve(root, "../../ECOM Dashboard/.env.local");
  const settings = parseEnv(readFileSync(source, "utf8"));
  if (settings.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "") !== project)
    throw Error("The dashboard is linked to another Supabase project.");
  const key = settings.SUPABASE_SERVICE_ROLE_KEY;
  if (!key || key.length < 40)
    throw Error("The dashboard server credential is missing.");
  return { storeId: summary.storeId, key };
}

async function publish() {
  const remote = remoteCommand(process.argv[2]);
  const settings = workstationSettings();
  console.log("Connecting to Namecheap using the configured SSH identity.");
  const ssh = spawn(
    "ssh",
    [
      "-T",
      "-o",
      "StrictHostKeyChecking=yes",
      "-o",
      "ConnectTimeout=20",
      "-o",
      "ServerAliveInterval=20",
      "-o",
      "ForwardAgent=no",
      "root@209.74.72.36",
      remote,
    ],
    {
      stdio: ["pipe", "inherit", "inherit"],
    },
  );
  ssh.stdin.on("error", () => {});
  ssh.stdin.end(JSON.stringify(settings));
  const code = await new Promise((resolve, reject) => {
    ssh.once("error", reject);
    ssh.once("close", resolve);
  });
  if (code !== 0)
    throw Error("Deployment did not finish. Check the last message above.");
  console.log(
    "Apex Relay release verified at https://www.apexrelaysports.com/",
  );
}

if (import.meta.main)
  publish().catch((e) => {
    console.error(
      e instanceof SyntaxError
        ? "Could not read the local store link."
        : e.message,
    );
    process.exitCode = 1;
  });
