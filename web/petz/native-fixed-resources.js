import { createNativeResourceModuleRegistry, registerNativeResourceModules } from './native-texture-resources.js';
import { createBorrowedNativeResourceLibrary } from './native-resource-library.js';
import { decodeNativeBase64, nativeEncodedLength } from './native-base64.js';
import { nativeApplicationBytesProof, nativeApplicationPacketSpent, takeNativeApplicationBytes } from './native-application-loader.js';

export function createFixedNativeResourceProvider({inventory,scope,label,endpoint,maxResourceBytes=4*1024*1024,maxTotalBytes=16*1024*1024,maxResources=768}) {
const fail = message => { throw new Error(`${label}: ${message}.`); };
function keys(value, names) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== names.length || names.some(k => !Object.hasOwn(value,k))) fail('unexpected payload shape');
}
async function digest(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function fromPayload({payload, moduleRegistry = createNativeResourceModuleRegistry(), signal}) {
  signal?.throwIfAborted();
  // The loader's proof of a transported array's SHA-256 belongs to that array, not to its clone below.
  const proofs = Array.isArray(payload?.modules) ? payload.modules.map(row => Array.isArray(row?.resources) ? row.resources.map(source => nativeApplicationBytesProof(source?.encoded)) : []) : [];
  // A packet handed over for keeps: an array the loaded payload refers to from one row only is taken, not copied
  // (the loader clears that row), and joins the clone below as that row's bytes; a start never holds it twice.
  const taken = nativeApplicationPacketSpent(payload) && Array.isArray(payload.modules) ? payload.modules.map(row => Array.isArray(row?.resources) ? row.resources.map(source => takeNativeApplicationBytes(source, 'encoded')) : []) : [];
  // Isolate metadata and encodings before the first asynchronous digest.
  payload = structuredClone(payload);
  keys(payload,['version','scope','modules']);
  if (payload.version !== 1 || payload.scope !== scope || !Array.isArray(payload.modules) || payload.modules.length !== inventory.length) fail('exact inventory required');
  const entries = [], claimed = new Set();
  let total = 0, count = 0;
  for (let i=0;i<inventory.length;i++) {
    const expected=inventory[i], row=payload.modules[i];
    keys(row,['container','size','sha256','resources']);
    if (['container','size','sha256'].some(k=>row[k]!==expected[k]) || !Array.isArray(row.resources) || row.resources.length!==expected.resources.length) fail('module identity mismatch');
    const resources=[];
    for (let j=0;j<expected.resources.length;j++) {
      const source=row.resources[j], metadata=expected.resources[j];
      if (taken[i]?.[j]) source.encoded = taken[i][j];
      const converted=Object.hasOwn(metadata,'conversion');
      keys(source,['type','name','language','offset','size','sha256','encoded',...(converted?['conversion']:[])]);
      // bhd14-to-bhd15-v1 (server/petz/ballz_version_conversion.py) replaces its version-14 source row.
      if(converted&&metadata.conversion==='bhd14-to-bhd15-v1'){if(!['BHD','BDT'].includes(metadata.type)||expected.resources.filter(r=>r.type===metadata.type&&r.name===metadata.name&&r.language===metadata.language).length!==1)fail('invalid Ballz conversion inventory');}
      else if(converted&&(metadata.conversion!=='flh101-flm-to-spr-v1'||metadata.type!=='SPR'||
        ['FLH','FLM'].some(type=>expected.resources.filter(r=>r.type===type&&r.name===metadata.name&&r.language===metadata.language&&!Object.hasOwn(r,'conversion')).length!==1)))fail('invalid legacy conversion inventory');
      if (Object.keys(metadata).some(k=>source[k]!==metadata[k])) fail('resource inventory mismatch');
      total+=source.size; count++;
      if (source.size>maxResourceBytes || total>maxTotalBytes || count>maxResources) fail('resource budget exceeded');
      // A scene packet's startup part leaves the resources its scene entry
      // needs as null; the scene packet supplies them later (registry rows).
      if (source.encoded===null) { resources.push({metadata:Object.freeze({...metadata,container:expected.container}),bytes:null}); continue; }
      if (nativeEncodedLength(source.encoded)!==4*Math.ceil(source.size/3)) fail('invalid bounded base64');
      // Transported bytes in the clone above are already a private copy:
      // the first use of each exact-size array is the decoded copy itself.
      const own=source.encoded instanceof Uint8Array&&!claimed.has(source.encoded)&&source.encoded.byteOffset===0&&source.encoded.buffer.byteLength===source.encoded.length;
      if(own)claimed.add(source.encoded);
      const bytes=own?(source.encoded.length===source.size?source.encoded:'size'):decodeNativeBase64(source.encoded,source.size);
      if (bytes==='shape') fail('invalid bounded base64');
      if (typeof bytes==='string') fail('noncanonical base64');
      if (proofs[i]?.[j]!==metadata.sha256 && await digest(bytes)!==metadata.sha256) fail('resource SHA-256 mismatch');
      signal?.throwIfAborted();
      resources.push({metadata:Object.freeze({...metadata,container:expected.container}),bytes});
    }
    entries.push({module:Object.freeze({container:row.container,size:row.size,sha256:row.sha256}),resources});
  }
  // Commit only after every byte is verified. Existing common owners and handles survive.
  const modules=Object.freeze(registerNativeResourceModules(moduleRegistry,entries));
  const library=Object.freeze(createBorrowedNativeResourceLibrary(modules));
  return Object.freeze({modules,library,moduleRegistry,hostServices:moduleRegistry.hostServices,
    diagnostics:()=>({sourceBytes:total,resources:count,...moduleRegistry.diagnostics()})});
}
async function load({fetchImpl=globalThis.fetch,signal,moduleRegistry}={}) {
  signal?.throwIfAborted();
  const response=await fetchImpl(endpoint,{signal,headers:{Accept:'application/json'}});
  if (!response?.ok) fail(`request failed (${response?.status ?? 'no response'})`);
  return fromPayload({payload:await response.json(),signal,moduleRegistry});
}
return Object.freeze({fromPayload,load});
}
