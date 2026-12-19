import test from "node:test";
import assert from "node:assert/strict";
import { receiver, seal, readPart } from "./console.mjs";

test("console release accepts only complete, ordered lines bound to the current VPS session", () => {
  const server = receiver();
  const settings = { storeId: "0".repeat(36), key: "test".repeat(55) };
  const lines = seal(server.hex, server.fingerprint, settings);
  assert.equal(lines.length, 3);
  assert.throws(() => seal(server.hex, "wrong", settings));
  assert.equal(readPart(lines[0].slice(0, -1), 1), null);
  assert.equal(readPart(lines[1], 1), null);
  assert.equal(readPart(lines[0], 1, 2), null);
  const packet = lines
    .map((line, i) => readPart(line, i + 1, lines.length).piece)
    .join("");
  assert.deepEqual(JSON.parse(server.open(packet)), settings);
  assert.throws(() => receiver().open(packet));
  const last = packet.endsWith("0") ? "1" : "0";
  assert.throws(() => server.open(packet.slice(0, -1) + last));
});
