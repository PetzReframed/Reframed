// Exact original executable RT_BITMAP resources used by4d6bf0 at shell startup.
export const NATIVE_SHELL_MEDIA_INVENTORY=Object.freeze([
 {kind:'2',name:'504',offset:4481240,size:234,sha256:'10f4fda40794eaf4e38e1ece70b9ba88c3eeba915215fe898eaf6450dcc886aa'},
 {kind:'2',name:'505',offset:4481480,size:234,sha256:'01be5fad7502e42dd3fe0265bc027a9f647da6c74d428276df0e683ccf333872'},
 {kind:'2',name:'506',offset:4481720,size:234,sha256:'9a09e6274683d53b3341f4248d17b5de847b5df063a720c976e054d464466ade'}
].map(Object.freeze));
export async function createNativeShellMediaResources({payload,module}){
 const fail=()=>{throw Error('Native shell media requires verified original resource bytes and explicit application owner.');};
 if(!module||payload?.format!=='petz-native-shell-media-v1'||payload.source!=='Petz 5.exe'||payload.sourceSha256!=='908052f1321f70533e1369c748c92462da24089af6b1fd97939a2b2caa6872ab'||payload.resources?.length!==3)fail();
 const resources=new Map(),handles=new Map(),leases=new Map();let loads=0,releases=0;
// A row's encoded is the bundle's bytes (a Uint8Array from a byte file, server/petz/native_application_bundle.py BYTE_KEYS) or canonical base64 text.
 for(const expected of NATIVE_SHELL_MEDIA_INVENTORY){const matches=payload.resources.filter(r=>r.name===expected.name);if(matches.length!==1)fail();const row=matches[0];for(const k of Object.keys(expected))if(row[k]!==expected[k])fail();const sent=row.encoded instanceof Uint8Array;if(row.language!=='1033'||row.path!==row.name||!sent&&(typeof row.encoded!=='string'||row.encoded.length!==312))fail();const text=sent?null:atob(row.encoded),bytes=sent?row.encoded.slice():Uint8Array.from(text,c=>c.charCodeAt(0));if(!sent&&btoa(text)!==row.encoded||bytes.length!==234)fail();const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(n=>n.toString(16).padStart(2,'0')).join('');if(hash!==row.sha256)fail();const handle=Object.freeze({});handles.set(Number(row.name),handle);resources.set(handle,bytes);}
 const check=owner=>{if(owner!==module)fail();},lookup=handle=>{const bytes=resources.get(handle);if(!bytes)fail();return bytes;};
 const hostServices={findResource(owner,id,type){check(owner);return type===2||type==='2'?handles.get(Number(id))??null:null;},sizeofResource(owner,handle){check(owner);return lookup(handle).length;},loadResource(owner,handle){check(owner);const lease=Object.freeze({});leases.set(lease,lookup(handle).slice());loads++;return lease;},lockResource(lease){const bytes=leases.get(lease);if(!bytes)fail();return bytes;},freeResource(lease){if(!leases.delete(lease))fail();releases++;return true;}};
 return {module,hostServices,diagnostics:()=>({loads,releases,outstandingLoads:leases.size})};
}
export async function loadNativeShellMediaResources({module,fetchImpl=globalThis.fetch,signal}={}){const response=await fetchImpl('/api/native-shell-media-sources',{signal});if(!response.ok)throw Error('Native shell media request failed.');return createNativeShellMediaResources({module,payload:await response.json()});}
