import {NATIVE_CASE_RESOURCE_INVENTORY as inventory} from './native-case-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
const scope='case-startup-resources',label='Native Case resources',endpoint='/api/native-case-resources';
const fixed=createFixedNativeResourceProvider({inventory,scope,label,endpoint});
const size=1440056,sha256='f02218dd877c5c1eb7b3fa56872210a6e4ae35cd58aa761a22c10d21f6253b72';
const fail=()=>{throw new Error(`${label}: exact original Default.bmp file required.`);};
export async function createNativeCaseResourcesFromPayload({payload,moduleRegistry,signal}){
 signal?.throwIfAborted();payload=structuredClone(payload);
 if(!payload||Object.keys(payload).length!==4||!['version','scope','modules','files'].every(k=>Object.hasOwn(payload,k))||!Array.isArray(payload.files)||payload.files.length!==1)fail();
 const row=payload.files[0];
 if(!row||Object.keys(row).length!==4||row.path!=='Skinz/Default.bmp'||row.size!==size||row.sha256!==sha256||typeof row.encoded!=='string'||row.encoded.length!==4*Math.ceil(size/3)||!/^[A-Za-z0-9+/]*={0,2}$/.test(row.encoded))fail();
 const decoded=atob(row.encoded);if(decoded.length!==size||btoa(decoded)!==row.encoded)fail();
 const bytes=Uint8Array.from(decoded,c=>c.charCodeAt(0));
 const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
 if(digest!==sha256)fail();signal?.throwIfAborted();
 const {files,...resources}=payload,provider=await fixed.fromPayload({payload:resources,moduleRegistry,signal});
 return Object.freeze({...provider,getFileBytes(path){
  // Relative native namespace only. The caller owns actual open/seek/read state.
  if(typeof path!=='string'||path.replaceAll('\\','/').replace(/^\//,'').toLowerCase()!=='skinz/default.bmp')return null;
  return bytes.slice();
 },diagnostics:()=>({...provider.diagnostics(),fileBytes:size,files:1})});
}
export async function loadNativeCaseResources({fetchImpl=globalThis.fetch,signal,moduleRegistry}={}){
 const response=await fetchImpl(endpoint,{signal,headers:{Accept:'application/json'}});
 if(!response?.ok)throw new Error(`${label}: request failed (${response?.status??'no response'}).`);
 return createNativeCaseResourcesFromPayload({payload:await response.json(),moduleRegistry,signal});
}
