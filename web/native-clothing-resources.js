import {
  registerNativeResourceModules, retainNativeResourceModule, releaseNativeResourceModule,
  nativeResourceModuleReferences, validateNativeResourceBitmap,
} from "./native-texture-resources.js";

// Preload verified original PE resources and export metadata; never execute DLL
// bytes. The explicit shared registry preserves CommonRez identity with breed
// libraries and caller-owned shell globals. resourceRoot is the caller's actual
// imported Resource path, not a manufactured shell/global default.
// Returned synchronous platform services own module references and resource
// leases. Native Small/Large library construction and deferred module unloading
// remain the engine's responsibility; there is no replacement library or queue.
const fail = message => { throw new Error(`Native clothing resources: ${message}.`); };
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
const identity = value => {
  if (typeof value !== "string" || !/^clothing-[0-9a-f]{16}$/.test(value)) fail("invalid clothingId");
  return value;
};
const nameKey = value => {
  if (typeof value !== "string" || !/^[\x20-\x7e]{1,123}$/.test(value) || /[\\/]/.test(value)) fail("invalid resource name");
  return value.toUpperCase();
};
async function digest(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(value => value.toString(16).padStart(2,"0")).join("");
}
function pathKey(value) {
  if (typeof value !== "string" || !/^[\x20-\x7e]{1,259}$/.test(value)) fail("bounded ANSI module path required");
  const parts = value.replaceAll("/", "\\").split("\\");
  if (parts.includes("..")) return null;
  return parts.filter(part => part !== ".").join("\\").replace(/\\+$/, "").toUpperCase();
}
function decodedBytes(encoded, size) {
  const padding = (3 - size % 3) % 3;
  if (typeof encoded !== "string" || encoded.length !== 4 * Math.ceil(size / 3) ||
      !encoded.endsWith("=".repeat(padding)) || /[^A-Za-z0-9+/]/.test(encoded.slice(0,encoded.length-padding))) fail("invalid bounded base64");
  const text = atob(encoded);
  if (text.length !== size || btoa(text) !== encoded) fail("noncanonical resource bytes");
  return Uint8Array.from(text, char => char.charCodeAt(0));
}
const platformRegistries = new WeakMap();

export async function createNativeClothingResourcesFromPayload({payload,clothingId,moduleRegistry,resourceRoot,signal}) {
  identity(clothingId); signal?.throwIfAborted();
  if (!moduleRegistry) fail("explicit shared module registry required");
  const root = pathKey(resourceRoot);
  if (!root) fail("explicit resourceRoot without traversal required");
  const packet = object(payload);
  if (packet.version !== 1 || packet.scope !== "clothing-resources" || packet.clothingId !== clothingId ||
      !Array.isArray(packet.modules) || packet.modules.length !== 2) fail("packet identity/version mismatch");
  let total=0, count=0;
  // Snapshot and reserve all bytes before any digest await. No caller mutation
  // can replace resources, exports, names or provenance during verification.
  const entries=packet.modules.map((raw,index)=>{
    object(raw);
    if (typeof raw.container !== "string" || (index === 0
      ? !/^Clothes\/[\x20-\x7e]{1,123}\.clo$/i.test(raw.container) || /[\\:]/.test(raw.container) || raw.container.slice(8).includes("/")
      : raw.container !== "Petz 5 Rez.dll")) fail("unexpected module owner/order");
    const module=Object.freeze({container:raw.container,size:integer(raw.size,1,512*1024*1024),sha256:digestText(raw.sha256)});
    if (!Array.isArray(raw.exports) || raw.exports.length>4096 || !Array.isArray(raw.resources) || raw.resources.length>768) fail("invalid module inventory");
    let previous="";
    const exports=raw.exports.map(row=>{
      object(row);
      if (typeof row.name !== "string" || !/^[\x21-\x7e]{1,255}$/.test(row.name) || row.name<=previous) fail("invalid or unsorted export name");
      previous=row.name;
      return Object.freeze({name:row.name,ordinal:integer(row.ordinal,0,0xffffffff),rva:integer(row.rva,1,0xffffffff),offset:integer(row.offset,0,module.size-1)});
    });
    const exportsSha256=digestText(raw.exportsSha256), names=new Set();
    const resources=raw.resources.map(row=>{
      object(row); const name=nameKey(row.name), type=row.type;
      if (type!=="BMP" && !(index===0 && type==="CLZ")) fail("unsupported clothing resource type");
      const key=`${type}:${name}`; if (names.has(key)) fail("duplicate resource identity"); names.add(key);
      if (typeof row.language!=="string" || !/^[0-9]{1,5}$/.test(row.language) || Number(row.language)>65535) fail("invalid resource language");
      const size=integer(row.size,1,4*1024*1024);
      total+=size; count++;
      if (total>16*1024*1024 || count>768) fail("resource budget exceeded");
      const metadata=Object.freeze({name:row.name,type,language:row.language,offset:integer(row.offset,0,module.size-size),
        size,sha256:digestText(row.sha256),container:module.container});
      const encoded=row.encoded;
      if (typeof encoded!=="string" || encoded.length!==4*Math.ceil(size/3)) fail("invalid bounded base64");
      return {metadata,encoded};
    });
    if (index===0 && !resources.some(row=>row.metadata.type==="CLZ")) fail("missing original CLZ resources");
    return {module,exports,exportsSha256,resources};
  });
  const looseNames=new Set(), looseRows=packet.looseTextures??[];
  if (!Array.isArray(looseRows) || looseRows.length>768) fail("invalid loose texture inventory");
  const looseTextures=looseRows.map(raw=>{
    object(raw);
    if (typeof raw.name!=="string" || !/^[\x20-\x7e]{1,119}\.bmp$/i.test(raw.name) || /[\\/:]/.test(raw.name) ||
        raw.container!==`Downloaded_Textures/${raw.name}`) fail("invalid loose texture path");
    const key=raw.name.toUpperCase();
    if (looseNames.has(key)) fail("duplicate loose texture path");
    looseNames.add(key);
    if (raw.offset!==undefined || raw.type!==undefined || raw.language!==undefined) fail("loose texture must not impersonate a PE resource");
    const size=integer(raw.size,1,4*1024*1024);
    total+=size; count++;
    if (total>16*1024*1024 || count>768) fail("resource budget exceeded");
    return {metadata:Object.freeze({name:raw.name,container:raw.container,size,sha256:digestText(raw.sha256)}),
      encoded:raw.encoded};
  });
  for (const row of looseTextures) {
    // Decode before the first await: caller mutation cannot change this snapshot.
    row.bytes=decodedBytes(row.encoded,row.metadata.size);
  }
  const filename=entries[0].module.container.slice(8).toLowerCase();
  if (`clothing-${(await digest(new TextEncoder().encode(filename))).slice(0,16)}`!==clothingId) fail("clothing container identity mismatch");
  for (const entry of entries) {
    signal?.throwIfAborted();
    if (await digest(new TextEncoder().encode(JSON.stringify(entry.exports)))!==entry.exportsSha256) fail("export metadata SHA-256 mismatch");
    for (const row of entry.resources) {
      signal?.throwIfAborted(); const bytes=decodedBytes(row.encoded,row.metadata.size);
      if (await digest(bytes)!==row.metadata.sha256) fail("resource SHA-256 mismatch");
      signal?.throwIfAborted();
      if (row.metadata.type==="BMP") validateNativeResourceBitmap(bytes);
      row.bytes=bytes;
    }
  }
  for (const row of looseTextures) {
    signal?.throwIfAborted();
    if (await digest(row.bytes)!==row.metadata.sha256) fail("loose texture SHA-256 mismatch");
    validateNativeResourceBitmap(row.bytes);
  }
  signal?.throwIfAborted();
  const platform=platformRegistries.get(moduleRegistry)??{paths:new Map(),exports:new Map(),exportDigests:new Map(),acquired:new Map(),loads:0,releases:0};
  for (const entry of entries) {
    const previous=platform.exportDigests.get(entry.module.container.toUpperCase());
    if (previous && previous!==entry.exportsSha256) fail("canonical module export metadata conflict");
  }
  const modules=registerNativeResourceModules(moduleRegistry,entries,{pinned:false});
  for (let index=0;index<modules.length;index++) {
    const module=modules[index];
    platform.paths.set(`${root}\\${module.container.replaceAll("/","\\").toUpperCase()}`,module);
    platform.exportDigests.set(module.container.toUpperCase(),entries[index].exportsSha256);
    if (!platform.exports.has(module)) platform.exports.set(module,new Map(entries[index].exports.map(row=>[row.name,Object.freeze({module,...row})])));
  }
  platformRegistries.set(moduleRegistry,platform);
  function load(path) {
    const module=platform.paths.get(pathKey(path));
    if (!module) return null;
    retainNativeResourceModule(moduleRegistry,module);
    platform.acquired.set(module,(platform.acquired.get(module)??0)+1); platform.loads++;
    return module;
  }
  const hostServices=Object.freeze({
    ...moduleRegistry.hostServices,
    loadLibraryA:load,
    loadLibraryExA(path,file,flags) {
      if (file!==null && file!==0) fail("null LoadLibraryExA file handle required");
      if (flags!==2) fail("recovered LoadLibraryExA flags required");
      return load(path);
    },
    getProcAddress(module,name) {
      const table=platform.exports.get(module);
      if (!table) fail("foreign module handle");
      if (nativeResourceModuleReferences(moduleRegistry,module)===0) fail("unacquired module handle");
      if (typeof name!=="string") fail("exact export name required");
      return table.get(name)??null;
    },
    freeLibrary(module) {
      if (!platform.exports.has(module)) fail("foreign module handle");
      const count=platform.acquired.get(module)??0;
      if (count===0) fail("unacquired module handle");
      releaseNativeResourceModule(moduleRegistry,module);
      if (count===1) platform.acquired.delete(module); else platform.acquired.set(module,count-1);
      platform.releases++; return true;
    },
  });
  const loosePaths=new Map();
  for (const row of looseTextures) {
    const suffix=row.metadata.container.replaceAll("/","\\").toUpperCase();
    loosePaths.set(`${root}\\${suffix}`,row.bytes);
    loosePaths.set(`\\RESOURCE\\${suffix}`,row.bytes);
  }
  function readLooseTexture(path) {
    const bytes=loosePaths.get(pathKey(path));
    return bytes?bytes.slice():null;
  }
  return Object.freeze({clothingId,moduleRegistry,modules:Object.freeze(modules),hostServices,
    looseTextures:Object.freeze(looseTextures.map(row=>row.metadata)),readLooseTexture,
    diagnostics:()=>({sourceBytes:total,resources:count,...moduleRegistry.diagnostics(),moduleLoads:platform.loads,moduleReleases:platform.releases,
      outstandingModules:[...platform.acquired.values()].reduce((sum,value)=>sum+value,0)}),
  });
}

export async function loadNativeClothingResources({clothingId,moduleRegistry,resourceRoot,fetchImpl=globalThis.fetch,signal}) {
  identity(clothingId); signal?.throwIfAborted();
  if (typeof fetchImpl!=="function") fail("fetch implementation required");
  const response=await fetchImpl(`/api/native-clothing-resources/${encodeURIComponent(clothingId)}`,{signal});
  signal?.throwIfAborted();
  if (!response?.ok) fail(`HTTP ${response?.status??"no response"}`);
  const payload=await response.json(); signal?.throwIfAborted();
  return createNativeClothingResourcesFromPayload({payload,clothingId,moduleRegistry,resourceRoot,signal});
}
