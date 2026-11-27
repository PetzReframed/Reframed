import {NATIVE_CASE_RESOURCE_INVENTORY as inventory} from './native-case-resource-inventory.js';
import {createFixedNativeResourceProvider} from './native-fixed-resources.js';
import {decodeNativeBase64,nativeEncodedLength} from './native-base64.js';
import {nativeApplicationPacketSpent,uniqueNativeApplicationBytes,takeNativeApplicationBytes} from './native-application-loader.js';
const scope='case-startup-resources',label='Native Case resources',endpoint='/api/native-case-resources';
export function createCasePacketReader(readResources,{size,sha256}){
 const fail=()=>{throw new Error(`${label}: exact original Default.bmp file required.`);};
 return async function fromPayload({payload,moduleRegistry,signal}){
  signal?.throwIfAborted();
  const ownedRow=nativeApplicationPacketSpent(payload)&&Array.isArray(payload.files)&&payload.files.length===1?payload.files[0]:null;
  const skin=uniqueNativeApplicationBytes(ownedRow,'encoded');
  const handoff=skin?.length===size&&skin.byteOffset===0&&skin.buffer instanceof ArrayBuffer&&
   !skin.buffer.resizable&&skin.buffer.byteLength===size;
  // Clone all metadata before yielding. The startup caller has surrendered the
  // unique skin bytes, but leave the row intact until every resource validates.
  if(handoff){
   payload=structuredClone({...payload,files:[{...ownedRow,encoded:null}]});
   payload.files[0].encoded=skin;
  }else payload=structuredClone(payload);
  if(!payload||Object.keys(payload).length!==4||!['version','scope','modules','files'].every(k=>Object.hasOwn(payload,k))||!Array.isArray(payload.files)||payload.files.length!==1)fail();
  const row=payload.files[0];
  if(!row||Object.keys(row).length!==4||row.path!=='Skinz/Default.bmp'||row.size!==size||row.sha256!==sha256||nativeEncodedLength(row.encoded)!==4*Math.ceil(size/3))fail();
  // The packet clone or exclusive handoff isolated an exact-size private buffer. A subview
  // could retain a larger allocation, and cloning shared storage leaves it shared.
  const encoded=row.encoded;
  const bytes=encoded instanceof Uint8Array&&encoded.length===size&&encoded.byteOffset===0&&
   encoded.buffer instanceof ArrayBuffer&&encoded.buffer.byteLength===size?encoded:decodeNativeBase64(encoded,size);
  if(typeof bytes==='string')fail();
  const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(x=>x.toString(16).padStart(2,'0')).join('');
  if(digest!==sha256)fail();signal?.throwIfAborted();
  const {files,...resources}=payload,provider=await readResources({payload:resources,moduleRegistry,signal});
  if(handoff&&ownedRow.encoded===skin)takeNativeApplicationBytes(ownedRow,'encoded');
  return Object.freeze({...provider,getFileBytes(path){
   // Relative native namespace only. The caller owns actual open/seek/read state.
   if(typeof path!=='string'||path.replaceAll('\\','/').replace(/^\//,'').toLowerCase()!=='skinz/default.bmp')return null;
   return bytes.slice();
  },diagnostics:()=>({...provider.diagnostics(),fileBytes:size,files:1})});
 }
}
const fixed=createFixedNativeResourceProvider({inventory,scope,label,endpoint});
export const createNativeCaseResourcesFromPayload=createCasePacketReader(fixed.fromPayload,{
 size:1440056,sha256:'f02218dd877c5c1eb7b3fa56872210a6e4ae35cd58aa761a22c10d21f6253b72'
});
export async function loadNativeCaseResources({fetchImpl=globalThis.fetch,signal,moduleRegistry}={}){
 const response=await fetchImpl(endpoint,{signal,headers:{Accept:'application/json'}});
 if(!response?.ok)throw new Error(`${label}: request failed (${response?.status??'no response'}).`);
 return createNativeCaseResourcesFromPayload({payload:await response.json(),moduleRegistry,signal});
}
export function mountNativeCaseSkin(filesystem,suitcase){
 // getFileBytes returns a new snapshot on every call.
 filesystem.mountFile({path:'C:\\Petz\\Skinz\\Default.bmp',bytes:suitcase.getFileBytes('Skinz/Default.bmp'),owned:true});
}
