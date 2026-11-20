import {createNativeSavedGuid} from './native-saved-guid.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeDownloadRegistry} from './native-download-registry.js';
import {copyNativeLoadInfoBytes} from './native-breed-load-info.js';
// LoadInfo::Read4c91d0..4c9262. Serialized header is320 bytes plus a
// version-dependent16-byte GUID; display name is resolved from live catalogs.
export function createNativeLoadInfoReading(world){
 const fail=n=>{throw Error(`Native LoadInfo reading requires ${n}.`);};
 function read(info,stream){
  const h=nativeRuntimeMemoryFor(info);if(!h)fail('shared LoadInfo');
  const fn=world.readNativePetSaveStream;if(typeof fn!=='function')fail('readNativePetSaveStream');
  const readBytes=(offset,size)=>{const r=fn.call(world,stream,h.bytes(info,offset,size),size);if(r?.then)fail('synchronous read');};
  readBytes(0,0x320);
  if(new DataView(h.bytes(info,0x318,4).buffer,h.bytes(info,0x318,4).byteOffset,4).getUint32(0,true)===0x4d3){
   (world.initializeNativeSavedGuid46cfa0??createNativeSavedGuid(world).initialize).call(world,h.bytes(info,0x320,16));
  }
  const version=new DataView(h.bytes(info,0x318,4).buffer,h.bytes(info,0x318,4).byteOffset,4).getUint32(0,true);
  if(version===0x0acb0002||version===0x0acb0003)readBytes(0x320,16);
  const species=new DataView(h.bytes(info,0x310,4).buffer,h.bytes(info,0x310,4).byteOffset,4).getInt32(0,true);
  const source=(world.resolveNativeSavedBreedDisplay4bb9b0??resolveBreedDisplay).call(world,h.bytes(info,0x102,256),species);
  if(!(source instanceof Uint8Array))fail('resolved ANSI display bytes');const end=source.indexOf(0);if(end<0)fail('terminated ANSI display bytes');
  copyNativeLoadInfoBytes(h.bytes(info,0x330,256),source,end+1);
 }
 // Name predicate4bbb20 is bytewise strcmp, NOT locale/stricmp.
 function resolveBreedDisplay(name,type){
  if(!(name instanceof Uint8Array))fail('ANSI breed bytes');
  const registry=createNativeDownloadRegistry(world);
  const matches=row=>{const other=row.field102;for(let i=0;;i++){
   if(i>=name.length||i>=other.length)fail('terminated breed bytes');
   if(name[i]!==other[i])return false;if(name[i]===0)return true;
  }};
  let row;
  if((type|0)===-1){row=registry.find(0,matches);if(row===null)row=registry.find(0,matches);}
  else row=registry.find(type,matches);
  return row===null?name:row.field330;
 }
 return{read,resolveBreedDisplay};
}
