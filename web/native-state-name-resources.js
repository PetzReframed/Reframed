// Verified original Petz 5.exe STBL resources. Acquisition is async; the
// returned resource services are synchronous and contain no executable code.
// STBL is raw NUL-separated ANSI names, not Windows RT_STRING length prefixes.
const source = "Petz 5.exe";
const sourceSha256 = "908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab";
const inventory = Object.freeze([
  Object.freeze({ kind: "STBL", name: "1000", language: "1033", offset: 2487392, size: 2249,
    sha256: "e223d20f75f8a62943ae24d4e8bbb40e3e2ad394dedf3f263fbe131eb0ed6511" }),
  Object.freeze({ kind: "STBL", name: "3000", language: "1033", offset: 2490096, size: 1125,
    sha256: "482f76d4ad375bfe7759eb227f867af4523aed17c50d62e326ae0a28fda3ad91" }),
]);
const fail = message => { throw new Error(`Native state-name resources: ${message}.`); };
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
function decode(encoded, size) {
  if (typeof encoded !== "string" || encoded.length !== 4 * Math.ceil(size / 3) ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    fail("invalid bounded base64");
  }
  const text = atob(encoded);
  if (text.length !== size || btoa(text) !== encoded) fail("noncanonical base64 or byte length mismatch");
  return Uint8Array.from(text, character => character.charCodeAt(0));
}

export async function loadNativeStateNameResources({ fetchImpl = globalThis.fetch, signal } = {}) {
  signal?.throwIfAborted();
  if (typeof fetchImpl !== "function") fail("fetch implementation required");
  const response = await fetchImpl("/api/native-state-name-sources", {
    signal, headers: { Accept: "application/json" },
  });
  signal?.throwIfAborted();
  if (!response?.ok) fail(`state-name request failed (${response?.status ?? "no response"})`);
  const payload = await response.json();
  signal?.throwIfAborted();
  keys(payload, ["format", "source", "sourceSha256", "resources"]);
  if (payload.format !== "petz-native-state-names-v1" || payload.source !== source ||
      payload.sourceSha256 !== sourceSha256) fail("source identity mismatch");
  if (!Array.isArray(payload.resources) || payload.resources.length !== 2) fail("exactly two state-name resources required");
  const loaded = new Map();
  for (const row of payload.resources) {
    keys(row, ["kind", "name", "language", "offset", "size", "sha256", "encoded"]);
    const expected = inventory.find(item => item.name === row.name);
    if (!expected || loaded.has(row.name)) fail("unknown or duplicate state-name resource");
    for (const field of ["kind", "name", "language", "offset", "size", "sha256"]) {
      if (row[field] !== expected[field]) fail(`state-name ${field} mismatch`);
    }
    const bytes = decode(row.encoded, expected.size);
    if (await digest(bytes) !== expected.sha256) fail("resource bytes SHA-256 mismatch");
    signal?.throwIfAborted();
    loaded.set(expected.name, bytes);
  }
  const module = Object.freeze({ source, sourceSha256 });
  const records = new Map(), handles = new Map(), leases = new Map();
  for (const row of inventory) {
    const handle = Object.freeze({});
    handles.set(Number(row.name), handle);
    records.set(handle, loaded.get(row.name));
  }
  let loads = 0, releases = 0;
  const checkModule = value => { if (value !== module) fail("foreign module handle"); };
  const resourceBytes = (owner, resource) => {
    checkModule(owner);
    const bytes = records.get(resource);
    if (!bytes) fail("foreign resource handle");
    return bytes;
  };
  const lease = handle => {
    const bytes = leases.get(handle);
    if (!bytes) fail("foreign or released resource handle");
    return bytes;
  };
  // Module and resource handles belong to this acquisition. Each load owns
  // separate mutable bytes; releasing it invalidates the lease, never the
  // private verified source. No global-memory allocator or shell is invented.
  const hostServices = Object.freeze({
    findResource(owner, numericId, type) {
      checkModule(owner);
      if (!Number.isInteger(numericId) || numericId < 0 || numericId > 65535) fail("numeric WORD resource ID required");
      if (typeof type !== "string") fail("resource type must be a string");
      return type.toUpperCase() === "STBL" ? handles.get(numericId) ?? null : null;
    },
    sizeofResource(owner, resource) { return resourceBytes(owner, resource).length; },
    loadResource(owner, resource) {
      const bytes = resourceBytes(owner, resource).slice(), handle = Object.freeze({});
      leases.set(handle, bytes); loads++;
      return handle;
    },
    lockResource(handle) { return lease(handle); },
    freeResource(handle) {
      lease(handle); leases.delete(handle); releases++;
      return true;
    },
  });
  return Object.freeze({
    source, sourceSha256, module, resources: inventory, hostServices,
    diagnostics: () => ({ sourceBytes: 3374, resources: 2, loads, releases, outstandingLoads: leases.size }),
  });
}
