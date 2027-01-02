import {legacyToyChildren} from './native-legacy-toy-load-info.js';
import {validateRestoredFamilyRoomArt} from './native-restored-family-room-art.js';
import {correctNativeStockCatAppearance} from './native-stock-cat-appearance.js';
import {nativeResourceFailure as fail,nativeResourceName as nameKey,isNativeResourceName,lnzResourceName,nativeLnzInventory as lnzInventory,validateNativeResourceBitmap} from './native-resource-inspection.js';
export {nativeLnzInventory,validateNativeResourceBitmap} from './native-resource-inspection.js';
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
const sharedToyRez=NATIVE_TOY_RESOURCE_INVENTORY.find(m=>m.container==='Petz 5 Rez.dll');
// Starter 3D toys whose stock LNZ lives in Petz 5 Rez.dll rather than the .toy module.
const sharedToyLnz=new Map([
 ['Toyz/Milk Bottle.toy','MILK'],
 ['Toyz/Bone.toy','BONE'],
 ['Toyz/Stick.toy','STIC'],
 ['Toyz/Tug Toy.toy','TUGS'],
]);
import {isRuntimeFilesystemSnapshot} from './browser-runtime-filesystem.js';
import {
  createBorrowedNativeResourceLibrary, createNativeResourceLibrary,
  NATIVE_RESOURCE_LIBRARY_SMALL_VTABLE, NATIVE_RESOURCE_LIBRARY_LARGE_VTABLE,
} from "./native-resource-library.js";
import { decodeNativeBase64, nativeEncodedLength } from "./native-base64.js";
import { nativeApplicationBytesProof } from "./native-application-loader.js";
import { NATIVE_PIG_BUNNY_ICONS } from "./native-pig-bunny-icons.js";
import { NATIVE_BUNNY_SOUND_FILES } from "./native-pig-bunny-sounds.js";
import { isNativeBreedChildDigest, nativeBreedEvidenceForDigest } from "./native-breed-startup-values.js";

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
// Restoration (server/petz/native_restored_breed_rows.py): Petz 4's
// Pig/Bunny rows Petz 5 left out, accepted only for that module or a verified
// child of it. They join the module's own resources after them.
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
// File Manager needs the original packets again when a breed is replaced.
// After an owned startup, keep only the verified snapshot. A later packet
// read receives a private array, never the registry's backing storage.
function breedReader(snapshot) {
  return () => {
    const copy = new Uint8Array(snapshot.bytes);
    verifiedTransported.set(copy, snapshot);
    return copy;
  };
}
export function compactOwnedBreedPackets(packets) {
  const checked = new WeakSet();
  for (const packet of packets) for (const module of packet.modules) for (const row of module.resources) {
    const field = Object.getOwnPropertyDescriptor(row, "encoded");
    if (!field?.configurable) continue;
    const snapshot = verifiedTransported.get(field.value);
    if (!snapshot || snapshot.sha256 !== row.sha256) continue;
    if (!checked.has(field.value)) {
      if (!sameBytes(snapshot.bytes, field.value)) continue;
      checked.add(field.value);
    }
    Object.defineProperty(row, "encoded", { get: snapshot.read ??= breedReader(snapshot) });
  }
}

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


const moduleRegistries = new WeakMap();
// FindResource accepts WORD resource names for the four numeric Win32 types.
const wordResourceNames = Object.freeze({
  __proto__: null, BMP:false, LNZ:false, CLZ:false, BHD:false, BDT:false, SCP:false,
  TXT:false, SPR:false, FLH:false, FLM:false, SRF:false, WAV:false, 2:true, 5:true, 6:true, 10:true,
});
// Explicitly shared by breed and clothing acquisition. Separate registries
// remain isolated: identical metadata alone never authorizes a foreign handle.
export function createNativeResourceModuleRegistry(appearanceOverrides,trialOverrides) {
  const modules = new Map(), records = new WeakMap(), leases = new Map();
  const state = {modules, records, profile:null};
  let loadedBytes = 0, loads = 0, releases = 0;
  const live = module => {
    const row = records.get(module);
    if (!row) fail("foreign module handle");
    if (!row.pinned && row.references === 0) fail("released module handle");
    return row;
  };
  // A garment replacement can add textures and a shared-Rez 3D toy can override
  // its LNZ from Petz 5 Rez.dll. An editor trial of the stock item must still
  // see only the original resources plus its own trial map.
  const trialResource = (module, key) => {
    const rows = trialOverrides?.get(module.container);
    if (!(rows instanceof Map)) return undefined;
    const name = sharedToyLnz.get(module.container);
    if (!name || key !== 'LNZ:' + name || !rows.has(key)) return undefined;
    const shared = sharedToyLnzRow(state, module), bytes = rows.get(key);
    if (!shared || !(bytes instanceof Uint8Array)) return undefined;
    const cache = (state.trialResources ??= new WeakMap());
    let map = cache.get(rows);
    if (!map) { map = new Map(); cache.set(rows, map); }
    let entry = map.get(key);
    if (!entry || entry.bytes !== bytes) {
      entry = {
        resource: Object.freeze({ type: 'LNZ', name: shared.resource.name, language: shared.resource.language,
          container: module.container, offset: null, sha256: null, size: bytes.length, port: true }),
        bytes,
      };
      map.set(key, entry);
    }
    return entry;
  };
  const itemResource = (module, row, key) => {
    if (trialOverrides?.has(module.container)) return trialResource(module, key) ?? row.resources.get(key);
    return row.resources.get(key) ?? row.itemPictures?.get(key);
  };
  const resourceRecord = (module, resource) => {
    const row = live(module), key = `${resource?.type}:${resource?.name?.toUpperCase()}`;
    const variant = row.roomArt?.get(key), family = row.restoredArt?.get(key);
    const value = variant?.resource === resource ? variant : family?.resource === resource ? family : itemResource(module,row,key);
    if (!value || value.resource !== resource) fail("foreign module/resource handle");
    return value;
  };
  // A deferred row (a scene packet not fetched yet) has metadata only.
  // Port addition (native-asset-store.js, shadow mode only): told of each row a native call reads.
  let observer = null;
  function appearance(rows,resource,source){
    if(!rows||!['SPR','CLZ','LNZ','BMP'].includes(resource.type))return;
    const edit=rows.find(row=>row.type===resource.type&&row.name===resource.name&&String(row.language)===String(resource.language));
    if(edit?.bytes instanceof Uint8Array&&edit.bytes.length===source.length)return edit.bytes;
  }
  const loaded = (module,value) => {
    if (observer !== null) observer(value.resource);
    const source=value.bytes ?? fail(`deferred resource ${value.resource.container ?? ""}:${value.resource.type}:${value.resource.name} is not loaded`);
    // Trial bytes take precedence even for a previously drawn toy. Never
    // cache them on a module shared with the player's room.
    // A staged appearance is a delta against the original. Even unchanged
    // resources must not pick up a player's installed edits to this module.
    if(trialOverrides?.has(module.container)){
      const rows=trialOverrides.get(module.container);
      // The item reader converts older filmstrips and validates remodeled
      // toys against the stock module. Their resource sizes can change.
      if(rows instanceof Map)return rows.get(value.resource.type+':'+value.resource.name.toUpperCase())??source;
      return appearance(rows,value.resource,source)??source;
    }
    if(value.itemBytes)return value.itemBytes;
    if(value.appearanceBytes)return value.appearanceBytes;
    // File Manager replacements are complete files. Unedited resources
    // use the original bytes until the replacement is removed.
    if(appearanceOverrides instanceof Map&&!records.get(module).itemInstalled){
      const installed=appearance(appearanceOverrides.get(module.container),value.resource,source);
      if(installed)return installed; // The editor can install or restore this appearance during play.
    }
    const corrected=correctNativeStockCatAppearance(module,value.resource,source);
    if(corrected!==source)value.appearanceBytes=corrected;
    return corrected;
  };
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
      const acceptsWord = wordResourceNames[kind];
      if (acceptsWord === undefined) return null;
      if (acceptsWord && typeof name === "number") name = String(integer(name, 0, 65535));
      // FindResourceA answers NULL for a name its module does not hold, and no row here holds a name outside the
      // checked form. Two dog breeds' sound lists have such rows (forward slashes, a time typed into a file name):
      // the raw memory loader asks for them as they are, and the original plays nothing for them.
      if (typeof name === "string" && !isNativeResourceName(name)) return null;
      const key = `${kind}:${nameKey(name)}`;
      const art = state.profile === 'restored' ? row.roomArt : state.profile === null ? row.restoredArt : null;
      return (art?.get(key) ?? itemResource(module,row,key))?.resource ?? null;
    },
    sizeofResource(module, resource) { return loaded(module,resourceRecord(module, resource)).length; },
    loadResource(module, resource) {
      const source = loaded(module,resourceRecord(module, resource));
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
    itemAdjectives(module) {
      const container=module?.container;
      if(!container)return;
      const trial=trialOverrides?.has(container);
      if(trial){
        const rows=trialOverrides.get(container);
        return rows instanceof Map?rows.get('ADJ'):rows?.find(row=>row.type==='ADJ')?.values;
      }
      const record=records.get(module);
      if(record?.itemAdjectives)return record.itemAdjectives;
      if(record?.itemInstalled)return;
      const rows=appearanceOverrides?.get(container);
      return rows instanceof Map?rows.get('ADJ'):rows?.find(row=>row.type==='ADJ')?.values;
    },
    restoredRoomModule(name) {
      const container = state.profile === "restored" && state.restoredNames?.get(name);
      return modules.get(container) ?? null;
    },
    diagnostics: () => ({loads, releases, outstandingLoads: leases.size}),
  });
  state.observe = callback => { observer = callback; };
  moduleRegistries.set(registry, state);
  return registry;
}

// A restored profile overlays the ten room modules registered by the application.
// The two closets and five travel scenes get resource handles for their original modules.
export function setNativeRoomResourceProfile(registry, profile) {
  const state = moduleRegistries.get(registry);
  if (!state || (profile !== 'classic' && !(profile === 'restored' && state.restoredRooms))) {
    fail('room resource profile is unavailable');
  }
  state.profile = profile;
}

export async function installRestoredRoomSet(registry, roomSet) {
  await prepareRestoredRoomSet(registry, roomSet);
  setNativeRoomResourceProfile(registry, 'restored');
}

export async function prepareRestoredRoomSet(registry, roomSet) {
  const state = moduleRegistries.get(registry);
  if (!state) fail("explicit native resource module registry required");
  const [{restoredRoomInventory}, {verifyRestoredRoomSet}] = await Promise.all([
    import('./native-restored-room-inventory.js'), import('./native-restored-room-set.js')
  ]);
  const verified = await verifyRestoredRoomSet(roomSet), pending = new Map(), names = new Map(), originals = [];
  // The restored island uses the native ship animation. Verify its archived
  // sprite above, then let SPR lookup retain the canonical room resource.
  verified.get('South Seas Island').delete('SPR:PIRATESHIP');
  for (const [name, pin] of Object.entries(restoredRoomInventory)) {
    const [container,size,digest] = pin.module ?? pin.sourceModule, key = container.toLowerCase(), module = state.modules.get(key);
    names.set(name,key);
    if (pin.sourceModule && !module) originals.push({module:Object.freeze({container,size,sha256:digest}), resources:[]});
    const overlay = {container,size,digest,art:verified.get(name)};
    if (module) checkRestoredModule(module, overlay);
    pending.set(key, overlay);
  }
  // A room can first be registered when its deferred scene packet arrives.
  registerNativeResourceModules(registry,originals);
  state.restoredRooms ??= pending;
  state.restoredNames ??= names;
  for (const [key, overlay] of state.restoredRooms) {
    const owner = state.records.get(state.modules.get(key));
    if (owner) owner.roomArt ??= overlay.art;
  }
}

function checkRestoredModule(module, overlay) {
  if (module.container !== overlay.container || module.size !== overlay.size || module.sha256 !== overlay.digest) {
    fail('restored room requires the original module: ' + overlay.container);
  }
}

// The original rows still receive deferred scene bytes. Older handles and outstanding
// leases keep their original contents while new FindResource calls see the restored art.
export async function installRestoredFamilyRoomArt(registry, familyModule, rows) {
  const records = moduleRegistries.get(registry)?.records;
  const owner = records?.get(familyModule);
  if (!owner) fail("foreign Family Room module handle");
  if (familyModule.container !== 'Area/Family Room.env' || familyModule.size !== 15849282 ||
      familyModule.sha256 !== 'aa780ca840e5b7834451639e9aad0c655eb1e113fc49b4de0933074569bd58cb') {
    fail("restored Family Room art requires the original Family Room module");
  }
  const art = await validateRestoredFamilyRoomArt(rows);
  if (records.get(familyModule) !== owner) fail("foreign Family Room module handle");
  owner.restoredArt ??= art;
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
// Release only the catalog name while switching a verified breed. Existing
// actors and libraries keep their old handles until their last use.
export function detachNativeBreedModule(registry,module){
  const state=moduleRegistries.get(registry),key=module.container.toLowerCase();
  if(!/^(catz\/[^/]+\.cat|dogz\/[^/]+\.dog)$/.test(key)||state.modules.get(key)!==module)fail('registered breed module');
  state.modules.delete(key);
  return ()=>state.modules.set(key,module);
}
export function registerNativeResourceModules(registry, entries, {pinned = true, onRollback} = {}) {
  const state = moduleRegistries.get(registry);
  if (!state) fail("explicit native resource module registry required");
  for (const {module, resources} of entries) {
    const overlay = state.restoredRooms?.get(module.container.toLowerCase());
    if (overlay) checkRestoredModule(module, overlay);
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
    const existing = canonical !== undefined;
    if (!existing) {
      canonical = module; state.modules.set(key, canonical);
      state.records.set(canonical, {resources:new Map(), pinned:false, references:0});
      onRollback?.(() => { state.modules.delete(key); state.records.delete(canonical); });
    }
    const row = state.records.get(canonical);
    const overlay = state.restoredRooms?.get(key);
    if (overlay) row.roomArt ??= overlay.art;
    if(existing && !row.pinned && pinned)onRollback?.(() => { row.pinned=false; });
    row.pinned ||= pinned;
    for (const {metadata, bytes} of resources) {
      const key = `${metadata.type}:${nameKey(metadata.name)}`;
      const previous = row.resources.get(key);
      if (!previous) {
        if(existing)onRollback?.(() => { row.resources.delete(key); });
        row.resources.set(key, {resource:metadata, bytes});
      } else if (previous.bytes === null && bytes !== null) {
        if(existing)onRollback?.(() => { previous.bytes=null; });
        previous.bytes = bytes;
      }
    }
    // Port addition (native-pig-bunny-icons.js): Pig's and Bunny's port-drawn icons stand
    // in for bitmap 1050 and their icon sprites from the first registration on.
    const iconOwner = isNativeBreedChildDigest(canonical.sha256) ? nativeBreedEvidenceForDigest(canonical.sha256).sha256 : canonical.sha256;
    for (const [key, bytes] of NATIVE_PIG_BUNNY_ICONS[iconOwner] ?? []) {
      if (row.resources.get(key)?.port) continue;
      if(existing&&onRollback){
        const previous=row.resources.get(key);
        onRollback(() => { if(previous)row.resources.set(key,previous);else row.resources.delete(key); });
      }
      const [type, name] = key.split(":");
      row.resources.set(key, {resource:Object.freeze({name, type, language:"1033", offset:null, size:bytes.length,
        sha256:null, container:canonical.container, port:true}), bytes, port:true});
    }
    return canonical;
  });
}

const itemAppearance=new Set(['SPR','LNZ','CLZ','BMP']);
const itemBannerRows=new Map([['Toyz/Candy Hearts.toy','BEVENT_TREA_H1']]);
const allowsItemRow=(container,type,name)=>itemAppearance.has(type)||
 type==='TXT'&&itemBannerRows.get(container)===nameKey(name);
function itemTemplate(state,template){
  const identity=template&&publishedSnapshotModules.get(template.container.toLowerCase());
  const owner=state?.records.get(template);
  if(!owner?.pinned||!identity||identity.sha256!==template.sha256||identity.size!==template.size)fail('verified item template required');
  return owner;
}
function sharedToyLnzRow(state,template){
  const name=template&&sharedToyLnz.get(template.container);
  if(!name||!sharedToyRez)return null;
  const rez=state?.modules.get('petz 5 rez.dll'),owner=rez&&state.records.get(rez);
  if(!owner?.pinned||rez.sha256!==sharedToyRez.sha256||rez.size!==sharedToyRez.size)return null;
  return owner.resources.get('LNZ:'+name)??null;
}
// A file may be a range of a shared transport packet. Read the verified
// records directly, without consulting personal appearances or the Test Pen.
export function nativeItemTemplateResources(registry,container,{readonly=false}={}){
  const state=moduleRegistries.get(registry),template=state?.modules.get(container.toLowerCase());
  const result=[];
  for(const {resource:{type,name,language},bytes} of itemTemplate(state,template).resources.values()){
    if(!allowsItemRow(template.container,type,name))continue;
    if(!bytes)fail('unloaded item appearance');
    result.push({type,name,language,bytes:readonly?bytes:bytes.slice()});
  }
  const shared=sharedToyLnzRow(state,template);
  if(shared){
    if(!shared.bytes)fail('unloaded item appearance');
    const {type,name,language}=shared.resource;
    result.push({type,name,language,bytes:readonly?shared.bytes:shared.bytes.slice()});
  }
  return result;
}

// Only appearance rows from the item's reader can enter the registry. A
// separate item borrows its template's original data, never an installed
// replacement or trial. The stock snapshot remains available for verification.
export function installNativeItemResources(registry,template,{container,id,originalId,kind,adjectives},edits){
  const state=moduleRegistries.get(registry),owner=itemTemplate(state,template);
  const descriptor=owner.resources.get('10:1003')?.bytes;
  if(!descriptor||descriptor.length<76)fail('item descriptor required');
  const data=new DataView(descriptor.buffer,descriptor.byteOffset,descriptor.length);
  if(data.getInt16(0x44,true)!==originalId)fail('item template ID mismatch');
  const replaces=container===template.container;
  if(!replaces){
    const count=data.getInt32(0,true),childFlags=count===2&&descriptor.length===148?data.getInt32(144,true):-1;
    if(!(data.getInt32(0x48,true)&2)||count!==1&&
       !(count===2&&kind==='toy'&&legacyToyChildren.has(template.container)&&(childFlags===0||childFlags===1)))
      fail('a supported closet item is required');
    if(state.modules.has(container.toLowerCase()))fail('item path already in use');
    // Reserve secondary selectors too. They share the catalog with the
    // primary IDs, even if the corresponding toy stays out of the Closet.
    if(!state.itemIds){
      state.itemIds=new Set();
      for(const stock of state.modules.values()){
        if(!publishedSnapshotModules.has(stock.container.toLowerCase()))continue;
        const bytes=state.records.get(stock).resources.get('10:1003')?.bytes;
        if(!bytes)continue;
        const rows=new DataView(bytes.buffer,bytes.byteOffset,bytes.length);
        for(let offset=0x44;offset+2<=bytes.length;offset+=72)state.itemIds.add(rows.getUint16(offset,true));
      }
    }
    if(state.itemIds.has(id))fail('item ID already in use');
  }
  const changes=new Map(),pictures=new Map();
  const hasToyLnz=kind==='toy'&&template.container.startsWith('Toyz/')&&container.startsWith('Toyz/')&&
    ([...owner.resources.keys()].some(k=>k.startsWith('LNZ:'))||Boolean(sharedToyLnzRow(state,template)));
  for(const {type,name,language,bytes} of edits){
    const key=type+':'+nameKey(name),row=owner.resources.get(key);
    if(!allowsItemRow(template.container,type,name)||!(bytes instanceof Uint8Array)||!bytes.length||changes.has(key)||pictures.has(key))fail('invalid item appearance');
    if(!row&&type==='BMP'&&((kind==='clothes'&&template.container.startsWith('Clothes/')&&container.startsWith('Clothes/'))||hasToyLnz)){
      if(typeof language!=='string'||!/^\d{1,5}$/.test(language)||Number(language)>65535||bytes.length>RESOURCE_LIMIT)fail('invalid item appearance');
      validateNativeResourceBitmap(bytes);
      const resource=Object.freeze({type,name,language,container,offset:null,sha256:null,size:bytes.length,port:true});
      pictures.set(key,{resource,bytes:new Uint8Array(bytes)});
      continue;
    }
    if(!row&&type==='LNZ'&&kind==='toy'&&template.container.startsWith('Toyz/')&&container.startsWith('Toyz/')){
      const shared=sharedToyLnzRow(state,template);
      if(!shared?.bytes||key!=='LNZ:'+shared.resource.name.toUpperCase()||String(shared.resource.language)!==String(language)||bytes.length>RESOURCE_LIMIT)
        fail('invalid item appearance');
      const resource=Object.freeze({type,name:shared.resource.name,language:shared.resource.language,container,offset:null,sha256:null,size:bytes.length,port:true});
      pictures.set(key,{resource,bytes:new Uint8Array(bytes)});
      continue;
    }
    if(!row?.bytes||String(row.resource.language)!==String(language))fail('invalid item appearance');
    changes.set(key,bytes.slice());
  }
  if(replaces){
    if(owner.itemInstalled)fail('item already replaced');
    for(const [key,bytes] of changes)owner.resources.get(key).itemBytes=bytes;
    owner.itemPictures=pictures;
    owner.itemAdjectives=adjectives;
    owner.itemInstalled=true;
    return template;
  }
  const module=Object.freeze({container,importedItem:true}),resources=[];
  for(const [key,{resource,bytes}] of owner.resources){
    const value=changes.get(key)??bytes;
    resources.push({metadata:Object.freeze({...resource,container,offset:null,sha256:null,size:value.length,port:true}),bytes:value});
  }
  registerNativeResourceModules(registry,[{module,resources}]);
  const record=state.records.get(module);
  record.itemPictures=pictures;
  record.itemAdjectives=adjectives;
  state.itemIds.add(id);
  return module;
}
// Only retire the name and ID. A shelf, garment or pending FreeLibrary
// can still hold the old module until it releases its own resources.
export function detachNativeItemResources(registry,module,id){
  const state=moduleRegistries.get(registry),key=module.container.toLowerCase();
  if(state.modules.get(key)!==module)fail('registered item required');
  if(module.importedItem){
    state.modules.delete(key);
    state.itemIds.delete(id);
    return ()=>{state.modules.set(key,module);state.itemIds.add(id);};
  }
  const owner=itemTemplate(state,module),previous=[];
  if(!owner.itemInstalled)fail('installed appearance required');
  for(const row of owner.resources.values()){
    if(row.itemBytes){previous.push([row,row.itemBytes]);delete row.itemBytes;}
  }
  const pictures=owner.itemPictures,adjectives=owner.itemAdjectives;
  delete owner.itemPictures;
  delete owner.itemAdjectives;
  owner.itemInstalled=false;
  return ()=>{for(const [row,bytes] of previous)row.itemBytes=bytes;owner.itemPictures=pictures;owner.itemAdjectives=adjectives;owner.itemInstalled=true;};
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
// Keep the verified recordings in the registry. Only the selected clip leaves it.
export function nativeSoundFolder({moduleRegistry, modules}) {
  const module = modules[0], records = moduleRegistries.get(moduleRegistry).records.get(module);
  const clips = [];
  // The two-letter breed list includes extensions. Bunny also has a legacy BUNNYSND list.
  let list = "", listName = "";
  for (const {resource, bytes} of records.resources.values()) {
    if (resource.type === "WAV") {
      clips.push({name: resource.name + ".wav", size: bytes.length, sha256: resource.sha256, read: () => bytes.slice()});
    } else if (resource.type === "TXT" && /^..SND$/i.test(resource.name)) {
      listName = resource.name;
      list = new TextDecoder("windows-1252").decode(bytes);
    }
  }
  return {container: module.container, clips, list, listName};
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


export function createNativeTextureResourcesFromPayload(options) {
  return createNativeResourcesFromPayload(options, false);
}

export function createNativeLnzResourcesFromPayload(options) {
  return createNativeResourcesFromPayload(options, true);
}

export function createNativeStartupResourcesFromPayload(options) {
  return createNativeResourcesFromPayload(options, true, true);
}

async function createNativeResourcesFromPayload({ payload, breedId, signal, moduleRegistry = createNativeResourceModuleRegistry(), onRollback }, includeLnz, includeStartup = false) {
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
  const parent = isNativeBreedChildDigest(modules[0].sha256) ? nativeBreedEvidenceForDigest(modules[0].sha256) : null;
  const original = parent ? {sha256: parent.sha256, container: folder + "/" + parent.name} : modules[0];
  if (packet.restored !== undefined) {
    const pin = PETZ4_RESTORED[original.sha256];
    if (!Array.isArray(packet.restored) || !pin || pin[0] !== original.container) fail("unpinned restored resources");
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
  // only for Bunny.cat and its verified children, with these exact bytes.
  if (packet.port !== undefined) {
    const pin = NATIVE_BUNNY_SOUND_FILES[original.sha256];
    if (!Array.isArray(packet.port) || !pin || pin[0] !== original.container || !includeStartup) fail("unpinned port resources");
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
  })), {onRollback});
  // The provider closures keep this scope alive. Drop the temporary jobs
  // and their input arrays once the registry has its verified records.
  jobs.length = 0;
  resourceRecords.clear();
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
