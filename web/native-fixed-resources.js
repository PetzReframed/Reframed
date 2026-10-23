import { createNativeResourceModuleRegistry, registerNativeResourceModules } from './native-texture-resources.js';
import { createBorrowedNativeResourceLibrary } from './native-resource-library.js';

export function createFixedNativeResourceProvider({inventory,scope,label,endpoint,maxResourceBytes=4*1024*1024}) {
const fail = message => { throw new Error(`${label}: ${message}.`); };
function keys(value, names) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== names.length || names.some(k => !Object.hasOwn(value,k))) fail('unexpected payload shape');
}
async function digest(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
}
async function fromPayload({payload, moduleRegistry = createNativeResourceModuleRegistry(), signal}) {
  signal?.throwIfAborted();
  // Isolate metadata and encodings before the first asynchronous digest.
  payload = structuredClone(payload);
  keys(payload,['version','scope','modules']);
  if (payload.version !== 1 || payload.scope !== scope || !Array.isArray(payload.modules) || payload.modules.length !== inventory.length) fail('exact inventory required');
  const entries = [];
  let total = 0, count = 0;
  for (let i=0;i<inventory.length;i++) {
    const expected=inventory[i], row=payload.modules[i];
    keys(row,['container','size','sha256','resources']);
    if (['container','size','sha256'].some(k=>row[k]!==expected[k]) || !Array.isArray(row.resources) || row.resources.length!==expected.resources.length) fail('module identity mismatch');
    const resources=[];
    for (let j=0;j<expected.resources.length;j++) {
      const source=row.resources[j], metadata=expected.resources[j];
      keys(source,['type','name','language','offset','size','sha256','encoded']);
      if (Object.keys(metadata).some(k=>source[k]!==metadata[k])) fail('resource inventory mismatch');
      total+=source.size; count++;
      if (source.size>maxResourceBytes || total>16*1024*1024 || count>768) fail('resource budget exceeded');
      // Avoid a repeated capture-sized group: original large SPRs exceed the
      // engine's regexp backtracking stack. Length and the canonical roundtrip
      // below still enforce quartet shape, padding position and unused bits.
      if (typeof source.encoded!=='string' || source.encoded.length!==4*Math.ceil(source.size/3) || !/^[A-Za-z0-9+/]*={0,2}$/.test(source.encoded)) fail('invalid bounded base64');
      const text=atob(source.encoded);
      if (text.length!==source.size || btoa(text)!==source.encoded) fail('noncanonical base64');
      const bytes=Uint8Array.from(text,c=>c.charCodeAt(0));
      if (await digest(bytes)!==metadata.sha256) fail('resource SHA-256 mismatch');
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
