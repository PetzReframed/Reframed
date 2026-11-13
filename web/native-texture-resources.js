import {NATIVE_CASE_TOY_RESOURCE_INVENTORY} from './native-case-toy-resource-inventory.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from './native-family-room-toy-resource-inventory.js';
import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY} from './native-enchanted-box-resource-inventory.js';
import {NATIVE_GARMENT_RESOURCE_INVENTORY} from './native-garment-resource-inventory.js';
// Existing fixed catalogs, not caller payload: keep only identity triples here.
const publishedSnapshotModules=new Map();
for(const rows of [NATIVE_CASE_TOY_RESOURCE_INVENTORY,NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY,NATIVE_TOY_RESOURCE_INVENTORY,NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY,NATIVE_GARMENT_RESOURCE_INVENTORY])for(const m of rows){
 if(!/\.(toy|clo)$/i.test(m.container))continue;
 const key=m.container.toLowerCase(),old=publishedSnapshotModules.get(key);
 if(old&&(old.size!==m.size||old.sha256!==m.sha256))throw Error('Conflicting published snapshot module identity.');
 if(!old)publishedSnapshotModules.set(key,{size:m.size,sha256:m.sha256});
}
import {isRuntimeFilesystemSnapshot} from './browser-runtime-filesystem.js';
import {
  createBorrowedNativeResourceLibrary, createNativeResourceLibrary,
  NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE,
} from "./native-resource-library.js";
import { decodeNativeBase64, nativeEncodedLength } from "./native-base64.js";
import { nativeApplicationBytesProof } from "./native-application-loader.js";
import { NATIVE_PIG_BUNNY_ICONS } from "./native-pig-bunny-icons.js";
import { NATIVE_BUNNY_SOUND_FILES } from "./native-pig-bunny-sounds.js";

// Imported resource bytes only. Await acquisition/verification before XLoad.
// This is NOT an engine world: compose hostServices with the caller's allocator,
// error state, diagnostics, live globals and native-resource-library allocators.
// library is an opaque borrowed root; constructors obtain native Large clones.
// Its virtual bridge clones are native-owned, outside the public acquisition
// ledger. Public getRawMemoryLibrary/deleteRawMemoryLibrary track only their
// own acquisitions. Native Small/Large aggregates use the shared lifecycle;
// findResource still validates each actual module identity before lookup.
// No module loading/unloading, heap success or global state is fabricated.
const RESOURCE_LIMIT = 4 * 1024 * 1024;
const TOTAL_LIMIT = 16 * 1024 * 1024;
const MODULE_LIMIT = 512 * 1024 * 1024;
const fail = message => { throw new Error(`Native texture resources: ${message}.`); };
// Owner-approved restoration (petz/native_petz4_breed_resources.py): Petz 4's
// Pig/Bunny rows Petz 5 left out, accepted only for the unchanged Petz 5 module
// and these exact bytes. They join the module's own resources after them.
const PETZ4_RESTORED = Object.freeze({
  "be9ef0311d2a7bea351b88704f6e7d54b755f94a323e281e4751ae8589ccd6e8": ["Dogz/Pig.dog", {
    "6:69": [86, "ae90f7c527560afbc944bb9d2b0029144209cbc9e46a2b2825c195c5a201a048"],
    "2:1050": [1424, "c909f0fe6376c3a3b5bcd204a588b94143eb22245d3bff47f82d9c315d5993c5"] }],
  "8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a": ["Catz/Bunny.cat", {
    "6:69": [94, "82c74a1548daeab485ab2a2376f739966821787ac9d1eafd5c12e74ed8501607"],
    "2:1050": [1424, "c909f0fe6376c3a3b5bcd204a588b94143eb22245d3bff47f82d9c315d5993c5"],
    "BMP:COTTONGREY": [2100, "d0c23018f327a669dfe6c98b57eb741d0b3f3a825e7c71a53f5f43b8a1fec41b"] }],
});
const object = value => {
  if (!value || typeof value !== "object" || Array.isArray(value)) fail("expected object");
  return value;
};
const integer = (value, low, high) => {
  if (!Number.isSafeInteger(value) || value < low || value > high) fail("integer outside bounds");
  return value;
};
const nameKey = value => {
  if (typeof value !== "string" || !/^[\x20-\x7e]{1,123}$/.test(value) || /[\\/]/.test(value)) {
    fail("invalid bounded ANSI resource name");
  }
  return value.toUpperCase();
};
const digestText = value => {
  if (typeof value !== "string" || !/^[0-9a-f]{64}$/.test(value)) fail("invalid SHA-256");
  return value;
};
function breedIdentity(breedId) {
  if (typeof breedId !== "string" || !/^(cat|dog)-[0-9a-f]{16}$/.test(breedId)) fail("invalid breedId");
  return breedId.slice(0, 3);
}
async function sha256(bytes) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    byte => byte.toString(16).padStart(2, "0")).join("");
}
// Breed packets share transported species and common resource arrays. The
// first verified decoded copy of each is kept: while the array still equals
// it and the same digest is expected, it is neither decoded nor hashed again.
const verifiedTransported = new WeakMap();
function sameBytes(a, b) {
  if (a.length !== b.length) return false;
  let i = 0;
  if (a.byteOffset % 4 === 0 && b.byteOffset % 4 === 0) {
    const n = a.length >> 2, x = new Uint32Array(a.buffer, a.byteOffset, n), y = new Uint32Array(b.buffer, b.byteOffset, n);
    for (; i < n; i++) if (x[i] !== y[i]) return false;
    i = n << 2;
  }
  for (; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}

// Validate without synthesizing a BMP file header around original DIB bytes.
export function validateNativeResourceBitmap(bytes) {
  const file = bytes[0] === 66 && bytes[1] === 77, base = file ? 14 : 0;
  if (bytes.length < base + 40) fail("truncated bitmap header");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getInt32(base + 4, true), height = view.getInt32(base + 8, true);
  const colors = view.getUint32(base + 32, true) || 256;
  if (view.getUint32(base, true) !== 40 || width <= 0 || height === 0 ||
      width * Math.abs(height) > 1024 * 1024 || view.getUint16(base + 12, true) !== 1 ||
      view.getUint16(base + 14, true) !== 8 || view.getUint32(base + 16, true) !== 0 ||
      colors > 256) fail("requires bounded uncompressed indexed bitmap");
  const paletteEnd = base + 40 + colors * 4;
  const start = file ? view.getUint32(10, true) : paletteEnd;
  const stride = Math.ceil(width / 4) * 4;
  if (start < paletteEnd || start + stride * Math.abs(height) > bytes.length) fail("truncated bitmap pixels/palette");
  for (let y = 0; y < Math.abs(height); y++) {
    for (let x = 0; x < width; x++) if (bytes[start + y * stride + x] >= colors) fail("pixel exceeds palette");
  }
}

const moduleRegistries = new WeakMap();
// Explicitly shared by breed and clothing acquisition. Separate registries
// remain isolated: identical metadata alone never authorizes a foreign handle.
export function createNativeResourceModuleRegistry() {
  const modules = new Map(), records = new Map(), leases = new Map();
  let loadedBytes = 0, loads = 0, releases = 0;
  const live = module => {
    const row = records.get(module);
    if (!row) fail("foreign module handle");
    if (!row.pinned && row.references === 0) fail("released module handle");
    return row;
  };
  const resourceRecord = (module, resource) => {
    const row = live(module), value = row.resources.get(`${resource?.type}:${resource?.name?.toUpperCase()}`);
    if (!value || value.resource !== resource) fail("foreign module/resource handle");
    return value;
  };
  // A deferred row (a scene packet not fetched yet) has metadata only.
  // Port addition (native-asset-store.js, shadow mode only): told of each row a native call reads.
  let observer = null;
  const loaded = value => { if (observer !== null) observer(value.resource); return value.bytes ?? fail(`deferred resource ${value.resource.container ?? ""}:${value.resource.type}:${value.resource.name} is not loaded`); };
  const lease = handle => {
    const bytes = leases.get(handle);
    if (!bytes) fail("foreign or released resource handle");
    return bytes;
  };
  const hostServices = Object.freeze({
    findResource(module, name, type) {
      const row = live(module);
      if (typeof type === "number") type = String(integer(type, 0, 65535));
      if (typeof type !== "string") fail("resource type must be a string or WORD ID");
      const kind = type.toUpperCase();
      if ((["2", "5", "6", "10"].includes(kind)) && typeof name === "number") name = String(integer(name, 0, 65535));
      if (!["BMP", "LNZ", "CLZ", "BHD", "BDT", "SCP", "TXT", "SPR", "FLH", "FLM", "SRF", "WAV", "2", "5", "6", "10"].includes(kind)) return null;
      return row.resources.get(`${kind}:${nameKey(name)}`)?.resource ?? null;
    },
    sizeofResource(module, resource) { return loaded(resourceRecord(module, resource)).length; },
    loadResource(module, resource) {
      const source = loaded(resourceRecord(module, resource));
      if (loadedBytes + source.length > TOTAL_LIMIT || leases.size >= 768) fail("loaded resource budget exceeded");
      const bytes = source.slice(), handle = Object.freeze({});
      leases.set(handle, bytes); loadedBytes += bytes.length; loads++;
      return handle;
    },
    lockResource(handle) { return lease(handle); },
    freeResource(handle) { loadedBytes -= lease(handle).length; leases.delete(handle); releases++; return true; },
  });
  const registry = Object.freeze({
    hostServices,
    diagnostics: () => ({loads, releases, outstandingLoads: leases.size}),
  });
  moduleRegistries.set(registry, {modules, records, observe(callback) { observer = callback; }});
  return registry;
}

// observer(resource) is called for every row SizeofResource/LoadResource read from then on (null: none).
export function observeNativeResourceReads(registry, observer) {
  const state = moduleRegistries.get(registry);
  if (!state || (observer !== null && typeof observer !== "function")) fail("explicit registry and read observer");
  state.observe(observer);
}

// Optional post-validation deduplication. Only authenticated private filesystem
// snapshots qualify; mutable leases and canonical handle identities are untouched.
export async function shareVerifiedEnvironmentResourceSnapshots(registry,snapshots){return shareVerifiedSnapshots(registry,snapshots,false);}
export async function shareVerifiedPublishedResourceSnapshots(registry,snapshots){return shareVerifiedSnapshots(registry,snapshots,true);}
async function shareVerifiedSnapshots(registry,snapshots,published){
 const state=moduleRegistries.get(registry);
 if(!state)fail('explicit native resource module registry required');
 const empty=()=>({modules:0,resources:0,bytes:0}),staged=[];
 for(const {container,bytes:snapshot} of snapshots){
  if(!isRuntimeFilesystemSnapshot(snapshot))fail('private filesystem snapshot required');
  const module=state.modules.get(container.toLowerCase());
  if(!module||!Object.isFrozen(module))continue;
  const owner=state.records.get(module),environment=module.container.toLowerCase().endsWith('.env'),fixed=publishedSnapshotModules.get(module.container.toLowerCase());
  if(!environment&&(!published||!owner.pinned||!fixed||fixed.size!==module.size||fixed.sha256!==module.sha256))continue;
  if(snapshot.length!==module.size||await sha256(snapshot)!==module.sha256)return empty();
  for(const [key,row] of owner.resources){
   const r=row.resource,source=row.bytes;
   if(row.port||r.port||r.conversion||r.restored||!source||!Object.isFrozen(r)||!Number.isSafeInteger(r.offset)||r.offset<0||!Number.isSafeInteger(r.size)||r.size<0||r.offset+r.size>snapshot.length)continue;
   if(source.buffer===snapshot.buffer&&source.byteOffset===snapshot.byteOffset+r.offset&&source.length===r.size)continue;
   const view=snapshot.subarray(r.offset,r.offset+r.size);
   if(source.length!==r.size||!sameBytes(source,view)||await sha256(view)!==r.sha256)return empty();
   staged.push({module,owner,key,row,resource:r,source,view});
  }
 }
 // All awaits precede this atomic recheck/commit. A replaced namespace file is
 // a new snapshot; existing captured snapshots and resource leases remain valid.
 for(const p of staged)if(state.records.get(p.module)!==p.owner||p.owner.resources.get(p.key)!==p.row||p.row.resource!==p.resource||p.row.bytes!==p.source||!sameBytes(p.source,p.view))return empty();
 for(const p of staged)p.row.bytes=p.view;
 return{modules:new Set(staged.map(p=>p.module)).size,resources:staged.length,bytes:staged.reduce((n,p)=>n+p.view.length,0)};
}

// Providers call this only after all payload bytes and metadata are verified.
// Validate the complete transaction before adding a canonical module/resource.
// bytes null registers a deferred row: its metadata (the resource handle) is
// final, and a later registration with verified bytes supplies them in place.
export function registerNativeResourceModules(registry, entries, {pinned = true} = {}) {
  const state = moduleRegistries.get(registry);
  if (!state) fail("explicit native resource module registry required");
  for (const {module, resources} of entries) {
    const existing = state.modules.get(module.container.toLowerCase());
    if (existing && (existing.size !== module.size || existing.sha256 !== module.sha256)) fail("module identity conflict");
    if (!existing) continue;
    const rows = state.records.get(existing).resources;
    for (const {metadata, bytes} of resources) {
      const previous = rows.get(`${metadata.type}:${nameKey(metadata.name)}`);
      if (previous && !previous.port && ["offset", "size", "sha256", "language", "conversion"].some(key => previous.resource[key] !== metadata[key])) {
        fail("module resource identity conflict");
      }
      if (bytes !== null && !(bytes instanceof Uint8Array)) fail("verified resource bytes required");
    }
  }
  return entries.map(({module, resources}) => {
    const key = module.container.toLowerCase();
    let canonical = state.modules.get(key);
    if (!canonical) {
      canonical = module; state.modules.set(key, canonical);
      state.records.set(canonical, {resources:new Map(), pinned:false, references:0});
    }
    const row = state.records.get(canonical); row.pinned ||= pinned;
    for (const {metadata, bytes} of resources) {
      const key = `${metadata.type}:${nameKey(metadata.name)}`;
      const previous = row.resources.get(key);
      if (!previous) row.resources.set(key, {resource:metadata, bytes});
      else if (previous.bytes === null && bytes !== null) previous.bytes = bytes;
    }
    // Port addition (native-pig-bunny-icons.js): Pig's and Bunny's port-drawn icons stand
    // in for bitmap 1050 and their icon sprites from the first registration on.
    for (const [key, bytes] of NATIVE_PIG_BUNNY_ICONS[canonical.sha256] ?? []) {
      if (row.resources.get(key)?.port) continue;
      const [type, name] = key.split(":");
      row.resources.set(key, {resource:Object.freeze({name, type, language:"1033", offset:null, size:bytes.length,
        sha256:null, container:canonical.container, port:true}), bytes, port:true});
    }
    return canonical;
  });
}
// The canonical module registered for container and the metadata of its
// deferred rows (null when no such module is registered).
export function nativeDeferredResourceRows(registry, container) {
  const state = moduleRegistries.get(registry);
  if (!state) fail("explicit native resource module registry required");
  const module = state.modules.get(container.toLowerCase());
  if (!module) return null;
  return {module, resources:[...state.records.get(module).resources.values()].filter(row => row.bytes === null).map(row => row.resource)};
}
export function retainNativeResourceModule(registry, module) {
  const row = moduleRegistries.get(registry)?.records.get(module);
  if (!row) fail("foreign module handle");
  row.references++; return module;
}
export function releaseNativeResourceModule(registry, module) {
  const row = moduleRegistries.get(registry)?.records.get(module);
  if (!row || row.references === 0) fail("foreign or unacquired module handle");
  row.references--; return true;
}
export function nativeResourceModuleReferences(registry, module) {
  const row = moduleRegistries.get(registry)?.records.get(module);
  if (!row) fail("foreign module handle");
  return row.references;
}

function lnzResourceName(path) {
  if (typeof path !== "string" || !/^[\x20-\x7e]{1,259}$/.test(path) || /[/:]/.test(path) ||
      path.split("\\").some(part => part === "." || part === "..")) fail("unsupported LnZ resource reference");
  const name = path.slice(path.lastIndexOf("\\") + 1);
  if (!/\.lnz$/i.test(name)) fail("unsupported LnZ resource reference");
  return nameKey(name.slice(0, -4));
}

// This proves static dependency closure, not LnZ parsing or variation selection.
// Payload bytes remain untouched; only XLoad's rt path may strip CR/append NUL.
function lnzInventory(bytes) {
  if (!bytes.length || bytes.some(byte => ![9, 10, 13].includes(byte) && (byte < 32 || byte >= 127))) {
    fail("LnZ requires bounded ASCII text without NUL");
  }
  let section = "", adult = false, directives = false;
  const references = new Map();
  for (let line of new TextDecoder().decode(bytes).replaceAll("\r", "").split("\n")) {
    line = line.replace(/^[ \t\v\f]+/, "");
    if (line.startsWith(";") || line.startsWith("//")) continue;
    if (line.startsWith("[")) {
      if (!line.includes("]")) fail("unterminated LnZ header");
      section = line.slice(0, line.indexOf("]") + 1);
      adult ||= section === "[Ballz Info]";
      if (["[Default Linez File]", "[Little one]"].includes(section) && directives) {
        fail("LnZ dependency after random directives is unprovable");
      }
    } else if (!line) section = "";
    else if (line.startsWith("#")) {
      directives = true;
      if (["[Default Linez File]", "[Little one]"].includes(section)) fail("conditional LnZ dependency is unprovable");
    } else if (["[Default Linez File]", "[Little one]"].includes(section)) {
      if (references.has(section)) fail("requires a single static LnZ dependency per header");
      if (section === "[Little one]") {
        const comment = line.search(/;|\/\//);
        if (comment >= 0) line = line.slice(0, comment).replace(/[ \t]+$/, "");
      }
      references.set(section, lnzResourceName(line));
    }
  }
  return { adult, references };
}
// The packet builder for a player's breed file applies the same rule (custom-breed-file.js).
export { lnzInventory as nativeLnzInventory };

export function createNativeTextureResourcesFromPayload(options) {
  return createNativeResourcesFromPayload(options, false);
}

export function createNativeLnzResourcesFromPayload(options) {
  return createNativeResourcesFromPayload(options, true);
}

export function createNativeStartupResourcesFromPayload(options) {
  return createNativeResourcesFromPayload(options, true, true);
}

async function createNativeResourcesFromPayload({ payload, breedId, signal, moduleRegistry = createNativeResourceModuleRegistry() }, includeLnz, includeStartup = false) {
  signal?.throwIfAborted();
  const species = breedIdentity(breedId), packet = object(payload);
  if (packet.version !== 1 || packet.scope !== (includeStartup ? "breed-startup-resources" : includeLnz ? "breed-lnz-resources" : "breed-texture-list") ||
      packet.breedId !== breedId || packet.species !== species) fail("packet identity/version mismatch");
  const lnzPacket = includeLnz ? object(packet.lnz) : null;
  if (includeStartup && (!Array.isArray(lnzPacket.entries) || !lnzPacket.entries.length || lnzPacket.entries.length > 256)) fail("bounded startup LnZ entries");
  const entries = includeStartup ? Object.freeze(lnzPacket.entries.map(entry => {
    if (typeof entry !== 'string' || /\\/.test(entry)) fail("LnZ entry must be a breed resource basename");
    lnzResourceName(entry); return entry;
  })) : null;
  const lnz = includeLnz ? Object.freeze({ entry: lnzPacket.entry, ...(includeStartup ? { entries } : {}) }) : null;
  const entryName = includeLnz && !(includeStartup && lnz.entry === null) ? lnzResourceName(lnz.entry) : null;
  if (includeLnz && /\\/.test(lnz.entry)) fail("LnZ entry must be a breed resource basename");
  if (!Array.isArray(packet.textures) || packet.textures.length > 256 ||
      !Array.isArray(packet.modules) || packet.modules.length !== 3) fail("invalid texture/module inventory");
  const names = new Set();
  const textures = packet.textures.map((row, index) => {
    object(row);
    if (row.index !== index || row.type !== "BMP" || !Number.isInteger(row.mode) ||
        row.mode < 0 || row.mode >= 150 || (row.mode >= 2 && row.mode < 10)) fail("invalid texture declaration");
    const name = nameKey(row.name);
    names.add(name);
    return Object.freeze({ index, name, type: "BMP", mode: row.mode });
  });
  const folder = species === "cat" ? "Catz" : "Dogz";
  const expected = [null, `${folder} 5 Rez.dll`, "Petz 5 Rez.dll"];
  let total = 0, count = 0;
  const found = new Set(), jobs = [];
  // Reserve every encoded byte before decoding or awaiting, and snapshot every
  // supplied value so caller mutation during digest awaits cannot redirect IO.
  const modules = packet.modules.map((row, index) => {
    object(row);
    if (typeof row.container !== "string" || (index === 0
      ? !new RegExp(`^${folder}/[^/\\\\:]+\\.${species}$`).test(row.container)
      : row.container !== expected[index]) || /[\x00-\x1f]/.test(row.container)) fail("unexpected module owner/order");
    const size = integer(row.size, 1, MODULE_LIMIT), digest = digestText(row.sha256);
    if (!Array.isArray(row.resources) || row.resources.length > (includeStartup ? 768 : 256)) fail("invalid resource inventory");
    const module = Object.freeze({ container: row.container, size, sha256: digest });
    const identities = new Set();
    for (const resource of row.resources) {
      object(resource);
      const name = nameKey(resource.name);
      const type = resource.type;
      if (!(type === "BMP" && names.has(name)) && !(includeLnz && type === "LNZ") &&
          !(includeStartup && ["BHD", "BDT", "SCP", "TXT"].includes(type)) &&
          !(includeStartup && index === 0 && ["SPR", "BMP", "WAV"].includes(type)) &&
          !(includeStartup && index === 1 && type === "BMP" && name === "LOGO") &&
          !(includeStartup && index === 0 && ((type === "6" && name === "63") ||
            (type === "10" && name === "1003")))) fail("undeclared resource identity");
      const key = `${type}:${name}`;
      if (identities.has(key)) fail("duplicate resource identity");
      identities.add(key);
      if (typeof resource.language !== "string" || !/^[0-9]{1,5}$/.test(resource.language) ||
          Number(resource.language) > 65535) fail("invalid resource language");
      const length = integer(resource.size, 1, RESOURCE_LIMIT);
      integer(resource.offset, 0, size - length);
      total += length;
      if (total > TOTAL_LIMIT || ++count > 768) fail("packet exceeds resource budget");
      const encoded = resource.encoded;
      if (nativeEncodedLength(encoded) !== 4 * Math.ceil(length / 3)) {
        fail("invalid bounded base64");
      }
      jobs.push({ module, name, key, encoded, length, sha256: digestText(resource.sha256),
        metadata: Object.freeze({ name: resource.name, type, language: resource.language,
          offset: resource.offset, size: length, sha256: resource.sha256, container: row.container }) });
      if (type === "BMP") found.add(name);
    }
    return module;
  });
  if (packet.restored !== undefined) {
    const pin = PETZ4_RESTORED[modules[0].sha256];
    if (!Array.isArray(packet.restored) || !pin || pin[0] !== modules[0].container) fail("unpinned restored resources");
    const identities = new Set();
    for (const resource of packet.restored) {
      object(resource);
      const name = nameKey(resource.name), type = resource.type, key = `${type}:${name}`, row = pin[1][key];
      if (!row || identities.has(key) || row[0] !== resource.size || row[1] !== resource.sha256 || resource.language !== "1033" ||
          (type === "BMP" ? !names.has(name) : !includeStartup)) fail("unpinned restored resource");
      identities.add(key);
      total += row[0];
      if (total > TOTAL_LIMIT || ++count > 768) fail("packet exceeds resource budget");
      if (nativeEncodedLength(resource.encoded) !== 4 * Math.ceil(row[0] / 3)) fail("invalid bounded base64");
      jobs.push({ module: modules[0], name, key, encoded: resource.encoded, length: row[0], sha256: row[1], restored: true,
        metadata: Object.freeze({ name: resource.name, type, language: resource.language,
          offset: null, size: row[0], sha256: row[1], container: modules[0].container, restored: resource.source }) });
      if (type === "BMP") found.add(name);
    }
  }
  // Port addition (native-pig-bunny-sounds.js): Bunny's own rabbit recordings, accepted
  // only beside the unchanged Petz 5 Bunny.cat and only with these exact bytes.
  if (packet.port !== undefined) {
    const pin = NATIVE_BUNNY_SOUND_FILES[modules[0].sha256];
    if (!Array.isArray(packet.port) || !pin || pin[0] !== modules[0].container || !includeStartup) fail("unpinned port resources");
    const identities = new Set();
    for (const resource of packet.port) {
      object(resource);
      const name = nameKey(resource.name), key = `${resource.type}:${name}`, row = pin[1][name];
      if (!row || resource.type !== "WAV" || identities.has(key) || row[0] !== resource.size || row[1] !== resource.sha256 ||
          resource.language !== "1033") fail("unpinned port resource");
      identities.add(key);
      total += row[0];
      if (total > TOTAL_LIMIT || ++count > 768) fail("packet exceeds resource budget");
      if (nativeEncodedLength(resource.encoded) !== 4 * Math.ceil(row[0] / 3)) fail("invalid bounded base64");
      jobs.push({ module: modules[0], name, key, encoded: resource.encoded, length: row[0], sha256: row[1], port: true,
        metadata: Object.freeze({ name: resource.name, type: "WAV", language: resource.language,
          offset: null, size: row[0], sha256: row[1], container: modules[0].container, port: resource.source }) });
    }
  }
  let breedEncoded = null, breedModuleBytes = null;
  if (includeStartup) {
    const size = integer(modules[0].size, 1, RESOURCE_LIMIT);
    breedEncoded = object(packet.breedModule).encoded;
    if (nativeEncodedLength(breedEncoded) !== 4 * Math.ceil(size / 3)) fail("invalid bounded breed module base64");
    total += size;
    if (total > TOTAL_LIMIT) fail("packet exceeds resource budget");
    for (const type of ["BHD", "SCP"]) {
      if (!jobs.some(job => job.module === modules[1] && job.metadata.type === type && job.name === species.toUpperCase())) {
        fail("requires original species BHD and SCP resources");
      }
    }
  }
  // Startup must preserve missing source resources (e.g. Bunny COTTONGREY).
  // Native XLoad/texture logic decides what happens when lookup returns null.
  if (!includeStartup && [...names].some(name => !found.has(name))) fail("declared texture resource is missing");
  const filename = modules[0].container.slice(folder.length + 1);
  const ownerId = (await sha256(new TextEncoder().encode(filename.toLowerCase()))).slice(0, 16);
  if (`${species}-${ownerId}` !== breedId) fail("breed container identity mismatch");
  if (includeStartup) {
    breedModuleBytes = decodeNativeBase64(breedEncoded, modules[0].size);
    if (breedModuleBytes === "shape" || breedModuleBytes === "size") fail("invalid bounded breed module base64");
    if (breedModuleBytes === "noncanonical") fail("noncanonical breed module base64");
    if (await sha256(breedModuleBytes) !== modules[0].sha256) fail("breed module SHA-256 mismatch");
    signal?.throwIfAborted();
  }
  const resourceRecords = new Map();
  for (const job of jobs) {
    signal?.throwIfAborted();
    // A transported array equal to its verified copy, for the same digest, is
    // read through that copy (registered bytes are only ever read or sliced).
    const transported = job.encoded instanceof Uint8Array, known = transported ? verifiedTransported.get(job.encoded) : undefined;
    const reuse = known !== undefined && known.sha256 === job.sha256 && job.encoded.length === job.length && sameBytes(known.bytes, job.encoded);
    const bytes = reuse ? known.bytes : decodeNativeBase64(job.encoded, job.length);
    if (bytes === "shape" || bytes === "size") fail("invalid bounded base64");
    if (bytes === "noncanonical") fail("noncanonical base64 or size mismatch");
    if (!reuse) {
      // The bundle's builder and the loader already proved this digest for a transported array (bytes is its copy).
      if (nativeApplicationBytesProof(job.encoded) !== job.sha256 && await sha256(bytes) !== job.sha256) fail("resource SHA-256 mismatch");
      if (transported) verifiedTransported.set(job.encoded, { sha256: job.sha256, bytes });
    }
    signal?.throwIfAborted();
    if (job.metadata.type === "BMP") validateNativeResourceBitmap(bytes);
    else if (job.metadata.type === "LNZ") job.lnz = lnzInventory(bytes);
    if (includeStartup && job.module === modules[0] && !job.restored && !job.port) {
      for (let i = 0, at = job.metadata.offset; i < bytes.length; i++) {
        if (bytes[i] !== breedModuleBytes[at + i]) fail("breed resource differs from original module bytes");
      }
    }
    const resource = job.metadata;
    resourceRecords.set(resource, { module: job.module, bytes });
  }
  if (includeLnz) {
    const lnzJobs = jobs.filter(job => job.lnz);
    const adults = lnzJobs.filter(job => job.module === modules[0] && job.lnz.adult);
    if (includeStartup) {
      const entryNames = new Set(entries.map(lnzResourceName));
      if (entryNames.size !== entries.length || adults.length !== entries.length ||
          adults.some(job => !entryNames.has(job.name)) ||
          (adults.length === 1 ? adults[0].name !== entryName : lnz.entry !== null)) fail("startup LnZ entry inventory mismatch");
    } else if (adults.length !== 1 || adults[0].name !== entryName) fail("ambiguous or missing breed LnZ entry");
    const resolve = name => lnzJobs.find(job => job.name === name);
    const pending = lnzJobs.filter(job => job.module === modules[0]), reached = new Set();
    for (let index = 0; index < pending.length; index++) {
      const job = pending[index];
      if (reached.has(job)) continue;
      reached.add(job);
      for (const target of job.lnz.references.values()) {
        const dependency = resolve(target);
        if (!dependency) fail("missing allowlisted LnZ dependency");
        pending.push(dependency);
      }
    }
    if (reached.size !== lnzJobs.length) fail("undeclared LnZ resource outside dependency closure");
    for (let job of lnzJobs) {
      const chain = new Set();
      while (job.lnz.references.has("[Default Linez File]")) {
        if (chain.has(job)) fail("LnZ default linez dependency cycle");
        chain.add(job);
        job = resolve(job.lnz.references.get("[Default Linez File]"));
      }
    }
  }
  signal?.throwIfAborted();
  const canonicalModules = registerNativeResourceModules(moduleRegistry, modules.map(module => ({module,
    resources:jobs.filter(job => job.module === module).map(job => ({metadata:job.metadata,bytes:resourceRecords.get(job.metadata).bytes})),
  })));
  modules.splice(0, modules.length, ...canonicalModules);
  const library = Object.freeze({ breedId });
  const borrowedLibrary = createBorrowedNativeResourceLibrary(modules), libraries = new Set();
  let libraryClones = 0, libraryDeletes = 0;
  const nativeLibrary = value => value?.field0 === NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE
    || value?.field0 === NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE;
  const hostServices = Object.freeze({
    ...moduleRegistry.hostServices,
    cloneNativeResourceLibraryVirtual(value) {
      if (value !== library) fail("foreign resource library");
      return createNativeResourceLibrary(this).clone(borrowedLibrary);
    },
    getNativeResourceLibraryHandlesVirtual(value) {
      if (value !== library) fail("foreign resource library");
      return [...modules, null];
    },
    deleteNativeResourceLibraryVirtual(value) {
      fail(value === library ? "borrowed resource library" : "foreign resource library");
    },
    getRawMemoryLibrary(value) {
      if (value !== library && !libraries.has(value) && !nativeLibrary(value)) fail("foreign resource library");
      const clone = createNativeResourceLibrary(this).clone(value === library ? borrowedLibrary : value);
      if (clone !== null && clone !== 0) { libraries.add(clone); libraryClones++; }
      return clone;
    },
    getRawMemoryLibraryHandles(value) {
      if (value === library) return [...modules, null];
      if (!libraries.has(value) && !nativeLibrary(value)) fail("foreign resource library");
      return createNativeResourceLibrary(this).handles(value);
    },
    deleteRawMemoryLibrary(value, flags) {
      if (!libraries.has(value) && !nativeLibrary(value)) fail("foreign or borrowed resource library");
      const result = createNativeResourceLibrary(this).deleteLibrary(value, flags);
      if ((flags & 1) && libraries.delete(value)) libraryDeletes++;
      return result;
    },
  });
  return Object.freeze({
    breedId, species, library, moduleRegistry, modules: Object.freeze(modules), textures: Object.freeze(textures), hostServices,
    ...(includeLnz ? { lnz } : {}),
    ...(includeStartup ? { breedModuleBytes } : {}),
    diagnostics: () => ({ sourceBytes: total, resources: count, ...moduleRegistry.diagnostics(),
      libraryClones, libraryDeletes, outstandingLibraries: libraries.size }),
  });
}

export async function loadNativeTextureResources({ breedId, fetchImpl = globalThis.fetch, signal, moduleRegistry }) {
  return loadNativeResources({ breedId, fetchImpl, signal, moduleRegistry }, false);
}

export async function loadNativeLnzResources({ breedId, fetchImpl = globalThis.fetch, signal, moduleRegistry }) {
  return loadNativeResources({ breedId, fetchImpl, signal, moduleRegistry }, true);
}

export async function loadNativeStartupResources({ breedId, fetchImpl = globalThis.fetch, signal, moduleRegistry }) {
  return loadNativeResources({ breedId, fetchImpl, signal, moduleRegistry }, true, true);
}

async function loadNativeResources({ breedId, fetchImpl, signal, moduleRegistry }, includeLnz, includeStartup = false) {
  breedIdentity(breedId);
  signal?.throwIfAborted();
  if (typeof fetchImpl !== "function") fail("fetch implementation is required");
  const route = includeStartup ? "native-startup-resources" : includeLnz ? "native-lnz-resources" : "native-texture-resources";
  const response = await fetchImpl(`/api/${route}/${encodeURIComponent(breedId)}`, { signal });
  signal?.throwIfAborted();
  if (!response.ok) fail(`HTTP ${response.status}`);
  const payload = await response.json();
  signal?.throwIfAborted();
  return createNativeResourcesFromPayload({ payload, breedId, signal, moduleRegistry }, includeLnz, includeStartup);
}
