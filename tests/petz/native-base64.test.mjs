import test from "node:test";
import assert from "node:assert/strict";
import { decodeNativeBase64, nativeEncodedLength } from "../../web/petz/native-base64.js";

// The per-loader checks that decodeNativeBase64 replaced, kept verbatim as oracles.
// Loaders reject `encoded.length !== 4 * ceil(size / 3)` before decoding.
const bounded = (encoded, size) => encoded.length === 4 * Math.ceil(size / 3);
// Texture/LnZ/clothing: padding implied by size, then atob and a btoa roundtrip.
function sizedPadding(encoded, size) {
  const padding = (3 - size % 3) % 3;
  if (!encoded.endsWith("=".repeat(padding)) || /[^A-Za-z0-9+/]/.test(encoded.slice(0, encoded.length - padding))) return "invalid";
  const text = atob(encoded);
  if (text.length !== size || btoa(text) !== encoded) return "noncanonical";
  return Uint8Array.from(text, c => c.charCodeAt(0));
}
// Fixed/case resources: alphabet regex, then atob and a btoa roundtrip.
function selfPadding(encoded, size) {
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(encoded)) return "invalid";
  const text = atob(encoded);
  if (text.length !== size || btoa(text) !== encoded) return "noncanonical";
  return Uint8Array.from(text, c => c.charCodeAt(0));
}
// Palette/state names: quartet regex, then atob and a btoa roundtrip.
function quartets(encoded, size) {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) return "invalid";
  const text = atob(encoded);
  if (text.length !== size || btoa(text) !== encoded) return "noncanonical";
  return Uint8Array.from(text, c => c.charCodeAt(0));
}
// Plain atob/btoa roundtrip (UI, splash, icon and shell media resources).
function roundtrip(encoded, size) {
  let text;
  try { text = atob(encoded); } catch { return "invalid"; }
  if (btoa(text) !== encoded || text.length !== size) return "invalid";
  return Uint8Array.from(text, c => c.charCodeAt(0));
}
// The same mappings expressed with the shared decoder, as the loaders use it.
const mapped = {
  sizedPadding: result => typeof result !== "string" ? result : result === "noncanonical" ? "noncanonical" : "invalid",
  selfPadding: result => typeof result !== "string" ? result : result === "shape" ? "invalid" : "noncanonical",
  quartets: result => typeof result !== "string" ? result : result === "shape" ? "invalid" : "noncanonical",
  roundtrip: result => typeof result !== "string" ? result : "invalid",
};
const oracles = { sizedPadding, selfPadding, quartets, roundtrip };

function check(encoded, sizes) {
  for (const size of sizes) {
    if (!bounded(encoded, size)) continue;
    const result = decodeNativeBase64(encoded, size);
    for (const [name, oracle] of Object.entries(oracles)) {
      assert.deepEqual(mapped[name](result), oracle(encoded, size), `${name} ${JSON.stringify(encoded)} size ${size}`);
    }
  }
}
const sizesFor = encoded => { const n = encoded.length / 4 * 3; return [n - 2, n - 1, n, n + 1].filter(n => n >= 0); };

test("every four-character text over alphabet edges, padding and foreign characters matches the old checks", () => {
  const symbols = ["A", "B", "Q", "g", "9", "+", "/", "=", "-", " ", "\n", "\xff", "\u0100", "\u2603"];
  for (const a of symbols) for (const b of symbols) for (const c of symbols) for (const d of symbols) check(a + b + c + d, sizesFor("AAAA"));
});

test("two-quartet texts with every trailing pattern match the old checks", () => {
  const symbols = ["A", "P", "/", "=", "*", "\u0141"];
  for (const head of ["AAAA", "AA=A", "A=AA", "=AAA", "AAA*", "\u0100AAA"])
    for (const a of symbols) for (const b of symbols) for (const c of symbols) for (const d of symbols) check(head + a + b + c + d, sizesFor("AAAAAAAA"));
});

test("canonical encodings of random bytes decode exactly for all lengths", () => {
  let seed = 7;
  const next = () => (seed = (Math.imul(seed, 1103515245) + 12345) >>> 0) >>> 24;
  for (let length = 0; length < 300; length++) {
    const bytes = Uint8Array.from({ length }, next), encoded = btoa(String.fromCharCode(...bytes));
    assert.deepEqual(decodeNativeBase64(encoded, length), bytes);
    check(encoded, sizesFor(encoded));
  }
  const large = Uint8Array.from({ length: 1 << 20 }, next);
  let text = "";
  for (let i = 0; i < large.length; i += 4096) text += String.fromCharCode(...large.subarray(i, i + 4096));
  const encoded = btoa(text);
  assert.deepEqual(decodeNativeBase64(encoded, large.length), large);
});

test("single-character mutations and unused tail bits of canonical encodings match the old checks", () => {
  const replacements = ["A", "B", "=", "+", "/", "-", " ", "\xe9", "\u20ac"];
  for (const length of [1, 2, 3, 4, 5, 6, 7, 8, 9, 31, 32, 33]) {
    const bytes = Uint8Array.from({ length }, (_, i) => (i * 73 + 41) & 255), encoded = btoa(String.fromCharCode(...bytes));
    for (let i = 0; i < encoded.length; i++)
      for (const r of replacements) check(encoded.slice(0, i) + r + encoded.slice(i + 1), sizesFor(encoded));
    // Every unused-bit pattern in the final quartet.
    const tail = encoded.length - 4, padding = (3 - length % 3) % 3;
    if (padding) for (const r of "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/")
      check(encoded.slice(0, tail + 3 - padding) + r + encoded.slice(tail + 4 - padding), sizesFor(encoded));
  }
});

test("reports the first failing check in a fixed order", () => {
  assert.equal(decodeNativeBase64("AAA", 2), "shape");
  assert.equal(decodeNativeBase64("A*A=", 2), "shape");
  assert.equal(decodeNativeBase64("A*A=", 1), "shape");
  assert.equal(decodeNativeBase64("AAA=", 1), "size");
  assert.equal(decodeNativeBase64("AAB=", 1), "size");
  assert.equal(decodeNativeBase64("AAB=", 2), "noncanonical");
  assert.equal(decodeNativeBase64("AB==", 1), "noncanonical");
  assert.deepEqual(decodeNativeBase64("", 0), new Uint8Array(0));
  assert.deepEqual(decodeNativeBase64("/+8=", 2), Uint8Array.of(255, 239));
});

test("transported bytes stand for their canonical encoding and decode to fresh copies", () => {
  const bytes = Uint8Array.of(1, 2, 3, 4), copy = decodeNativeBase64(bytes, 4);
  assert.deepEqual(copy, bytes);
  assert.notEqual(copy, bytes);
  assert.notEqual(copy.buffer, bytes.buffer);
  assert.deepEqual(decodeNativeBase64(bytes), bytes);
  assert.equal(decodeNativeBase64(bytes, 5), "size");
  const borrowed = Buffer.from(bytes), isolated = decodeNativeBase64(borrowed, bytes.length);
  borrowed.fill(0);
  assert.deepEqual(isolated, bytes);
  for (let length = 0; length < 10; length++) {
    const value = new Uint8Array(length);
    assert.equal(nativeEncodedLength(value), btoa(String.fromCharCode(...value)).length);
  }
  assert.equal(nativeEncodedLength("AAAA"), 4);
  for (const value of [null, undefined, 4, [1, 2, 3], new Uint16Array(3), { length: 4 }]) assert.equal(nativeEncodedLength(value), -1);
});
