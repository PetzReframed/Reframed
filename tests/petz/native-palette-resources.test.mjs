import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { loadNativePaletteResources } from "../../web/petz/native-palette-resources.js";
import { NATIVE_PALETTE_SOURCE as source, NATIVE_PALETTE_EVIDENCE } from "../../web/petz/native-palette-state.js";

const digest = bytes => createHash("sha256").update(bytes).digest("hex");
function packet(original = false) {
  const exe = original ? readFileSync(join(process.env.PETZ_GAME_DIR, "Petz 5.exe")) : null;
  if (exe) assert.equal(digest(exe), NATIVE_PALETTE_EVIDENCE.executableSha256);
  return {
    format: "petz-native-palette-v1", source: source.module, sourceSha256: NATIVE_PALETTE_EVIDENCE.executableSha256,
    resources: [
      { kind: source.bitmapType, name: source.bitmapName, language: "1033", offset: 8233768,
        size: source.bitmapSize, sha256: source.bitmapSha256, path: source.bitmap },
      { kind: source.fallbackType, name: source.fallbackName, language: "1033", offset: 8235400,
        size: source.fallbackSize, sha256: source.fallbackSha256, path: source.fallback },
    ].map(row => ({ ...row, encoded: (exe ? exe.subarray(row.offset, row.offset + row.size) : Buffer.alloc(row.size)).toString("base64") })),
  };
}
const fetchPacket = value => async () => ({ ok: true, json: async () => value });

test("request endpoint, JSON Accept and signal are explicit; HTTP and network failures propagate", async () => {
  const controller = new AbortController();
  await assert.rejects(loadNativePaletteResources({
    signal: controller.signal,
    fetchImpl: async (url, options) => {
      assert.equal(url, "/api/native-palette-sources"); assert.equal(options.signal, controller.signal);
      assert.deepEqual(options.headers, { Accept: "application/json" }); return { ok: false, status: 404 };
    },
  }), /404/);
  await assert.rejects(loadNativePaletteResources({ fetchImpl: async () => { throw new Error("network"); } }), /network/);
  await assert.rejects(loadNativePaletteResources({ fetchImpl: null }), /fetch implementation/);
});
test("abort before fetch and after JSON parsing never publishes synchronous sources", async () => {
  const before = new AbortController(); before.abort();
  await assert.rejects(loadNativePaletteResources({ signal: before.signal, fetchImpl: () => assert.fail("must not fetch") }), { name: "AbortError" });
  const after = new AbortController();
  await assert.rejects(loadNativePaletteResources({ signal: after.signal, fetchImpl: async () => ({
    ok: true, json: async () => { after.abort(); return packet(); },
  }) }), { name: "AbortError" });
});
test("fixed envelope and first resource metadata reject substitutions before byte verification", async () => {
  const mutations = [
    p => p.format = "other", p => p.source = "breed.cat", p => p.sourceSha256 = "0".repeat(64),
    p => p.extra = true, p => p.resources.pop(), p => p.resources.push(p.resources[0]),
    p => p.resources[0].kind = "DIB", p => p.resources[0].name = "OTHER",
    p => p.resources[0].language = 1033, p => p.resources[0].offset++,
    p => p.resources[0].size++, p => p.resources[0].sha256 = "0".repeat(64),
    p => p.resources[0].path = "\\Art\\other.bmp", p => p.resources[0].extra = true,
  ];
  for (const mutate of mutations) {
    const value = packet(); mutate(value);
    await assert.rejects(loadNativePaletteResources({ fetchImpl: fetchPacket(value) }), /Native palette resources/);
  }
});
test("bounded canonical base64 and actual byte hashes are required, not merely metadata claims", async () => {
  for (const encoded of ["", "!!!!", "A".repeat(100000), "A".repeat(2176), packet().resources[0].encoded + "\n"]) {
    const value = packet(); value.resources[0].encoded = encoded;
    await assert.rejects(loadNativePaletteResources({ fetchImpl: fetchPacket(value) }), /base64|byte length/);
  }
  await assert.rejects(loadNativePaletteResources({ fetchImpl: fetchPacket(packet()) }), /bytes SHA-256 mismatch/);
});
test("verified executable resources publish defensive original-byte copies through synchronous exact path/mode services", {
  skip: !process.env.PETZ_GAME_DIR,
}, async () => {
  const value = packet(true);
  value.resources.reverse(); // Identity, not array position, selects each resource.
  const result = await loadNativePaletteResources({ fetchImpl: fetchPacket(value) });
  assert.equal(result.source, source.module);
  assert.equal(result.sourceSha256, NATIVE_PALETTE_EVIDENCE.executableSha256);
  assert.equal(result.resources.length, 2);
  const get = result.hostServices.getNativeApplicationPaletteSource;
  for (const [path, mode, hash] of [[source.bitmap, "rb", source.bitmapSha256], [source.fallback, "rt", source.fallbackSha256]]) {
    const bytes = get(path, mode);
    assert.ok(bytes instanceof Uint8Array); assert.equal(digest(bytes), hash);
    bytes.fill(0); assert.equal(digest(get(path, mode)), hash);
  }
  assert.throws(() => get(source.bitmap, "rt"), /path\/mode/);
  assert.throws(() => get(source.fallback, "rb"), /path\/mode/);
  assert.throws(() => get("\\Art\\other.bmp", "rb"), /path\/mode/);
  assert.throws(() => get(source.bitmap.toUpperCase(), "rb"), /path\/mode/);
});
test("a valid BMP cannot mask duplicate, corrupt, or misidentified fallback data", {
  skip: !process.env.PETZ_GAME_DIR,
}, async () => {
  for (const mutate of [
    p => p.resources[1] = p.resources[0],
    p => p.resources[1].name = "OTHER",
    p => { const data = Buffer.from(p.resources[1].encoded, "base64"); data[4] ^= 1; p.resources[1].encoded = data.toString("base64"); },
  ]) {
    const value = packet(true); mutate(value);
    await assert.rejects(loadNativePaletteResources({ fetchImpl: fetchPacket(value) }), /duplicate|mismatch/);
  }
});
