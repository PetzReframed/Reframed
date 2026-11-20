import { NATIVE_PALETTE_SOURCE, NATIVE_PALETTE_EVIDENCE } from "./native-palette-state.js";

const source = NATIVE_PALETTE_SOURCE;
const inventory = [
  { kind: source.bitmapType, name: source.bitmapName, language: String(source.language),
    offset: 8233768, size: source.bitmapSize, sha256: source.bitmapSha256, path: source.bitmap, mode: "rb" },
  { kind: source.fallbackType, name: source.fallbackName, language: String(source.language),
    offset: 8235400, size: source.fallbackSize, sha256: source.fallbackSha256, path: source.fallback, mode: "rt" },
];
const fail = message => { throw new Error(`Native palette resources: ${message}.`); };
function keys(value, expected) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).length !== expected.length || expected.some(key => !Object.hasOwn(value, key))) {
    fail("unexpected payload shape");
  }
}
async function digest(bytes) {
  return [...new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", bytes))]
    .map(byte => byte.toString(16).padStart(2, "0")).join("");
}
// encoded: the bundle's bytes (a Uint8Array from a byte file, server/petz/native_application_bundle.py BYTE_KEYS) or canonical base64 text.
function decode(encoded, size) {
  if (encoded instanceof Uint8Array) {
    if (encoded.length !== size) fail("byte length mismatch");
    return encoded.slice();
  }
  if (typeof encoded !== "string" || encoded.length !== 4 * Math.ceil(size / 3) ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    fail("invalid bounded base64");
  }
  const text = atob(encoded);
  if (text.length !== size || btoa(text) !== encoded) fail("noncanonical base64 or byte length mismatch");
  return Uint8Array.from(text, character => character.charCodeAt(0));
}

// Acquisition is async; palette setup subsequently sees only verified original
// bytes through a synchronous boundary. This provides no colors or OS handles.
export async function loadNativePaletteResources({ fetchImpl = globalThis.fetch, signal } = {}) {
  signal?.throwIfAborted();
  if (typeof fetchImpl !== "function") fail("fetch implementation required");
  const response = await fetchImpl("/api/native-palette-sources", {
    signal, headers: { Accept: "application/json" },
  });
  signal?.throwIfAborted();
  if (!response?.ok) fail(`palette request failed (${response?.status ?? "no response"})`);
  const payload = await response.json();
  signal?.throwIfAborted();
  keys(payload, ["format", "source", "sourceSha256", "resources"]);
  if (payload.format !== "petz-native-palette-v1" || payload.source !== source.module ||
      payload.sourceSha256 !== NATIVE_PALETTE_EVIDENCE.executableSha256) fail("source identity mismatch");
  if (!Array.isArray(payload.resources) || payload.resources.length !== 2) fail("exactly two palette resources required");
  const loaded = new Map();
  for (const row of payload.resources) {
    keys(row, ["kind", "name", "language", "offset", "size", "sha256", "path", "encoded"]);
    const expected = inventory.find(item => item.path === row.path);
    if (!expected || loaded.has(row.path)) fail("unknown or duplicate palette resource");
    for (const field of ["kind", "name", "language", "offset", "size", "sha256", "path"]) {
      if (row[field] !== expected[field]) fail(`palette ${field} mismatch`);
    }
    const bytes = decode(row.encoded, expected.size);
    if (await digest(bytes) !== expected.sha256) fail("resource bytes SHA-256 mismatch");
    signal?.throwIfAborted();
    if (expected.mode === "rb" &&
        await digest(bytes.subarray(source.bitmapOffset, source.bitmapOffset + source.bytes)) !== source.paletteSha256) {
      fail("palette bytes SHA-256 mismatch");
    }
    signal?.throwIfAborted();
    loaded.set(expected.path, bytes);
  }
  const hostServices = Object.freeze({
    getNativeApplicationPaletteSource(path, mode) {
      const entry = inventory.find(item => item.path === path);
      if (!entry || entry.mode !== mode) fail("unsupported palette path/mode");
      // The caller cannot corrupt the privately retained, hash-verified source.
      return loaded.get(path).slice();
    },
  });
  return Object.freeze({
    source: source.module, sourceSha256: NATIVE_PALETTE_EVIDENCE.executableSha256,
    resources: Object.freeze(inventory.map(({ mode, ...entry }) => Object.freeze(entry))),
    hostServices,
  });
}
