import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetSaveFileList} from './native-pet-save-file-list.js';
export const NATIVE_RUNTIME_AREA_FILE_LIST_TABLE=Object.freeze({address:0x5b67e4});
// CRT4bb090/0d0/110/150 and guarded exits; shared span66a340..66a5c1.
export function createNativeRuntimeCatalogStorage(world,storage){
 const heap=nativeRuntimeMemoryFor(storage);if(!heap||heap.bytes(storage).length<0x281)throw Error('Native runtime catalogs require shared0x281-byte static span.');const bytes=heap.bytes(storage),views=createNativeHeapRecordViews(heap,storage),nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native runtime catalogs require ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native runtime catalogs require synchronous ${n}.`);return r;};
 const vectors={};for(const [name,offset]of[['toys',8],['areas',0x238],['breeds',0x258]]){views.pointers.add(offset);vectors[name]=views.record(offset,12);}
 const files=bytes.subarray(0x20,0x238),fileApi=createNativePetSaveFileList(world);
 function bind(){for(const [name,offset]of[['toys',8],['areas',0x238],['breeds',0x258]])for(const at of[0,4,8])Object.defineProperty(world,`global${(0x66a340+offset+at).toString(16)}`,{configurable:true,enumerable:true,get:()=>vectors[name][`field${at.toString(16)}`],set:v=>{vectors[name][`field${at.toString(16)}`]=v;}});for(const [name,offset]of[['global66a340',0],['global66a5c0',0x280]])Object.defineProperty(world,name,{configurable:true,enumerable:true,get:()=>bytes[offset],set:v=>{bytes[offset]=v;}});world.global66a360=files;for(const at of[4,8,12])Object.defineProperty(world,`global${(0x66a360+at).toString(16)}`,{configurable:true,enumerable:true,get:()=>at===4?heap.readPointer(files,4):new DataView(bytes.buffer,files.byteOffset+at,4).getInt32(0,true),set:v=>{if(at===4)heap.writePointer(files,4,v);else new DataView(bytes.buffer,files.byteOffset+at,4).setInt32(0,v,true);}});return vectors;}
 function construct(name){const v=vectors[name];if(!v)throw Error('Native runtime catalog vector kind.');v.field0=null;v.field4=0;v.field8=0;const raw=call('allocateNativePetConstruction',1);if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native catalog constructor allocation failed'),{nativeCode:e.code});}heap.bytes(raw).fill(0);v.field0=raw;return v;}
 function destroy(name){const v=vectors[name],raw=v.field0;if(!nil(raw)){call('freeNativePetConstruction',raw);v.field0=null;}}
 function exit(name){const offset=name==='breeds'?0x280:0,mask=name==='areas'?2:name==='files'?4:1;if(bytes[offset]&mask)return;bytes[offset]|=mask;if(name==='files')fileApi.destroy(files);else destroy(name);}
 function initialize(){bind();for(const name of['breeds','toys','areas']){construct(name);call('registerNativeExitHandler',()=>exit(name));}fileApi.construct(files);heap.writePointer(files,0,NATIVE_RUNTIME_AREA_FILE_LIST_TABLE);call('registerNativeExitHandler',()=>exit('files'));return vectors;}
 return{bind,construct,destroy,exit,initialize,vectors,files};
}
