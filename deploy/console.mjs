// For the authenticated Namecheap console when key-based SSH is unavailable.
// VPS: node deploy/console.mjs <pinned git commit>
// Workstation: node deploy/console.mjs seal <public hex> <fingerprint>
// Verify the public key in the provider's SSL console. Only paste sealed lines.
// No listening socket, new SSH access or persistent transfer keys are needed.
import {
  createCipheriv,
  createDecipheriv,
  createPublicKey,
  generateKeyPairSync,
  encapsulate,
  decapsulate,
  randomBytes,
  hash,
} from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { workstationSettings } from "./publish.mjs";

const checksum = (text) => hash("sha256", text).slice(0, 10);

export function receiver() {
  const { publicKey, privateKey } = generateKeyPairSync("x25519");
  const hex = Buffer.from(
    publicKey.export({ format: "jwk" }).x,
    "base64url",
  ).toString("hex");
  // Never write decrypted data to the terminal, including on authentication failure.
  function open(packet) {
    const data = Buffer.from(packet, "hex");
    const session = decapsulate(privateKey, data.subarray(0, 32));
    const decipher = createDecipheriv(
      "aes-256-gcm",
      session,
      data.subarray(32, 44),
    );
    decipher.setAuthTag(data.subarray(44, 60));
    return Buffer.concat([
      decipher.update(data.subarray(60)),
      decipher.final(),
    ]);
  }
  return { hex, fingerprint: checksum(hex), open };
}

export function seal(hex, fingerprint, settings) {
  if (!/^[0-9a-f]{64}$/.test(hex) || checksum(hex) !== fingerprint)
    throw Error("Check the public key shown on the VPS.");
  const key = createPublicKey({
    key: {
      kty: "OKP",
      crv: "X25519",
      x: Buffer.from(hex, "hex").toString("base64url"),
    },
    format: "jwk",
  });
  const { sharedKey, ciphertext } = encapsulate(key);
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", sharedKey, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(settings)),
    cipher.final(),
  ]);
  const packet = Buffer.concat([
    ciphertext,
    iv,
    cipher.getAuthTag(),
    encrypted,
  ]).toString("hex");
  // Keep individual lines under 250 keystrokes. Detect dropped keys before decryption.
  const parts = packet.match(/.{1,232}/g);
  return parts.map((part, i) => {
    const body =
      [i + 1, parts.length]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("") + part;
    return body + checksum(body);
  });
}

export function readPart(line, expected, total) {
  const body = line.trim().toLowerCase().slice(0, -10);
  const count = parseInt(body.slice(2, 4), 16);
  if (
    !/^[a-f0-9]{6,236}$/.test(body) ||
    body.length % 2 ||
    parseInt(body.slice(0, 2), 16) !== expected ||
    count < expected ||
    count > 24 ||
    (total && count !== total) ||
    checksum(body) !== line.trim().toLowerCase().slice(-10)
  )
    return null;
  return { count, piece: body.slice(4) };
}

async function release(commit) {
  if (
    !/^[a-f0-9]{40}$/.test(commit) ||
    execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim() !==
      commit
  )
    throw Error("Check the release commit.");
  execFileSync("git", ["diff", "--quiet", "HEAD", "--"]);
  const target = receiver();
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false,
  });
  console.log("One-time public key", target.hex);
  console.log("Fingerprint", target.fingerprint);
  let packet = "";
  let total;
  try {
    for (let i = 1; !total || i <= total;) {
      const line = await input.question("Encrypted line " + i + " > ");
      if (line.trim() === "cancel") return;
      const part = readPart(line, i, total);
      if (!part) {
        console.log("Incomplete line. Please resend this line.");
        continue;
      }
      total = part.count;
      packet += part.piece;
      i++;
    }
  } finally {
    input.close();
  }
  const settings = target.open(packet);
  try {
    const result = spawnSync("bash", ["deploy/namecheap.sh", "release"], {
      input: settings,
      stdio: ["pipe", "inherit", "inherit"],
    });
    if (result.status !== 0) throw Error("Release check failed.");
  } finally {
    settings.fill(0);
  }
}

if (import.meta.main) {
  try {
    if (process.argv[2] === "seal") {
      const parts = seal(
        process.argv[3],
        process.argv[4],
        await workstationSettings(),
      );
      console.log(parts.join("\n"));
    } else {
      await release(process.argv[2]);
    }
  } catch {
    console.error(
      "Apex Relay deployment stopped. Check the commit, input and status above.",
    );
    process.exitCode = 1;
  }
}
