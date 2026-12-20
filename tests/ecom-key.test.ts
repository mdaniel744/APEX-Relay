import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { isPublicKey } from "../lib/ecom-run";
// The release script uses top-level await, so load it as ESM at run time.
const release = () => import("../deploy/prepare-release.mjs");

const jwt = (claims: Record<string, unknown>) =>
  [{ alg: "HS256", typ: "JWT" }, claims]
    .map((part) => Buffer.from(JSON.stringify(part)).toString("base64url"))
    .concat("signature-for-tests-only")
    .join(".");
const ref = "wizrktgdocaemfkzlkxp";
const anon = jwt({ iss: "supabase", ref, role: "anon" });
const secret = jwt({ iss: "supabase", ref, role: "service_role" });

test("the storefront and release tooling accept only the public key", async () => {
  const { isPublicKey: releaseKey } = await release();
  for (const check of [isPublicKey, releaseKey]) {
    assert.equal(check(anon), true);
    assert.equal(check(secret), false);
    assert.equal(
      check(jwt({ ref: "otherproject000000000", role: "anon" })),
      false,
    );
    assert.equal(check("sb_secret_" + "x".repeat(40)), false);
    assert.equal(check("not-a-key"), false);
  }
});

test("the release config swaps the service role key for the anon key", async () => {
  const { linkedConfig } = await release();
  const storeId = randomUUID();
  const previous = [
    "APEX_ORIGIN=https://www.apexrelaysports.com",
    "APEX_DATA_DIR=/var/lib/apex-relay",
    "APEX_SECRET=keep-me",
    "",
    "APEX_ECOM_STORE_ID=" + storeId,
    "APEX_ECOM_SERVICE_ROLE_KEY=" + secret,
    "APEX_ECOM_REQUIRED=1",
    "",
  ].join("\n");
  const next = linkedConfig(previous, { storeId, anonKey: anon });
  assert(!next.includes("SERVICE_ROLE"));
  assert(!next.includes(secret));
  assert(next.includes("APEX_SECRET=keep-me"));
  assert(next.includes("APEX_ECOM_ANON_KEY=" + anon));
  assert.equal(next.match(/APEX_ECOM_STORE_ID=/g)?.length, 1);
  assert.throws(() => linkedConfig(previous, { storeId, anonKey: secret }));
  assert.throws(() =>
    linkedConfig(previous, { storeId: randomUUID(), anonKey: anon }),
  );
});
