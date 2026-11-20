import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeDownloadRegistry} from './native-download-registry.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativeShellStartupMedia} from './native-shell-startup-media.js';
import {createNativeShellMenuBitmap} from './native-shell-menu-bitmap.js';
//4d6950..4d6afa: WORD-keyed owning icon/name cache. Bitmap handles are
//borrowed by returned rows; two ANSI strings are independently allocated.
//Growth copies strings then retires old strings, without deleting HBITMAPs.
//getNativeCaseIconCacheStackBytes(276) preserves native automatic padding.
export function createNativeCaseIconCache(world){
 const nil=x=>x===null||x===0,call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Case icon cache requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Case icon cache requires synchronous ${n}.`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),heapFor=p=>{const h=nativeRuntimeMemoryFor(p);if(!h)throw Error('Native Case icon cache requires shared storage.');return h;};
 const data=p=>{const b=heapFor(p).bytes(p);return new DataView(b.buffer,b.byteOffset,b.length);};
 const free=p=>{if(!nil(p))call('freeNativePetConstruction',p);};
 function alloc(size){const p=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(nil(p)){const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Case icon allocation failure'),{nativeCode:call('getRawMemoryErrorState').code});}heapFor(p).bytes(p,0,Math.max(size>>>0,1)).fill(0);return p;}
 const adapter=new Proxy(world,{get(target,key){if(key==='allocateNativePetConstruction')return alloc;const value=Reflect.get(target,key,target);return typeof value==='function'?value.bind(world):value;}}),strings=createNativeShellStartupMedia(adapter);
 function view(pointer,offset,length,pointerOffsets=[],types={}){const heap=heapFor(pointer),owner=heap.owner(pointer),absolute=heap.bytes(pointer).byteOffset-heap.bytes(owner).byteOffset+offset,views=createNativeHeapRecordViews(heap,owner);for(const at of pointerOffsets)views.pointers.add(absolute+at);return views.record(absolute,length,types);}
 function project(raw){return view(raw,0,12,[0]);}
 function row(raw,index){return view(raw,index*16,16,[4,8,12],{words:[0]});}
 function cell(value,offset){return view(value,offset,4,[0]);}
 function retireString(value){const p=value.field0;if(!nil(p)){free(p);value.field0=null;}}
 function destroyRow(value){retireString(cell(value,12));retireString(cell(value,8));}
 function constructStrings(value){let first=false;try{const a=cell(value,8);a.field0=alloc(1);heapFor(a.field0).bytes(a.field0)[0]=0;first=true;const b=cell(value,12);b.field0=alloc(1);heapFor(b.field0).bytes(b.field0)[0]=0;}catch(e){if(Number.isInteger(e?.nativeCode)&&first)retireString(cell(value,8));throw e;}}
 function initializeRows(raw,count){heapFor(raw).bytes(raw,0,Math.imul(count,16)).fill(0);for(let i=0;i<count;i++){const item=row(raw,i);item.field0=-1;item.field4=null;constructStrings(item);}}
 function assign(destination,source){destination.field0=source.field0;destination.field4=source.field4;for(const offset of[8,12]){const pointer=cell(source,offset).field0;strings.assignString(cell(destination,offset),pointer);}return destination;}
 function reserve(vector,needed){const capacity=vector.field8;if(needed<=capacity)return;const next=Math.max((capacity<<1),1,needed),old=vector.field0;vector.field8=next;const allocation=alloc(Math.imul(next,16)),count=vector.field4;vector.field0=allocation;initializeRows(allocation,count);const copied=vector.field4,destination=vector.field0;if(copied>0)for(let i=0;i<copied;i++)assign(row(destination,i),row(old,i));const retired=vector.field4;for(let i=0;i<retired;i++)destroyRow(row(old,i));free(old);}
 function resolve(type,name){ //4d6b00 and exact byte predicate4bbb20.
  const input=heapFor(name).bytes(name),found=createNativeDownloadRegistry(world).find(type,row=>{const other=row.field102;for(let i=0;;i++){if(i>=input.length||i>=other.length)throw Error('Native Case icon cache requires terminated breed names.');if(input[i]!==other[i])return 0;if(input[i]===0)return 1;}});
  if(!nil(found))return found;
  const end=input.indexOf(0);if(end<0)throw Error('Native Case icon cache requires terminated missing breed name.');const state=call('getRawMemoryErrorState');state.parameter=String.fromCharCode(...input.subarray(0,end));state.code=6;call('reportRawMemoryDiagnostic',0x63ac58,0x649f1c,0xaf,6);throw Object.assign(Error('Native Case icon breed descriptor unavailable'),{nativeCode:call('getRawMemoryErrorState').code});
 }
 function construct(raw){const vector=project(raw);vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=alloc(0);return vector;}
 function destroyVector(vector){const count=vector.field4,backing=vector.field0;for(let i=0;i<count;i++)destroyRow(row(backing,i));const allocation=vector.field0;if(!nil(allocation)){free(allocation);vector.field0=null;}}
 function destroy(owner){const vector=owner.field0===undefined?project(owner):owner;let active=true;
  try{const count=vector.field4;if(count>0){const remove=world.deleteObject;if(typeof remove!=='function')throw Error('Native Case icon cache requires deleteObject.');for(let i=count-1;i>=0;i--){const item=row(vector.field0,i),bitmap=item.field4;if(!nil(bitmap)){const result=remove.call(world,bitmap);if(result?.then)throw Error('Native Case icon cache requires synchronous deleteObject.');item.field4=null;}}}
   const countStrings=vector.field4,backing=vector.field0;for(let i=0;i<countStrings;i++)destroyRow(row(backing,i));const allocation=vector.field0;vector.field4=0;active=false;if(!nil(allocation)){free(allocation);vector.field0=null;}
  }catch(error){if(Number.isInteger(error?.nativeCode)&&active)destroyVector(vector);throw error;}
 }
 function initialize(raw){const vector=project(raw);world.global66a920=vector;construct(raw);call('registerNativeExitHandler',()=>{if(!Number.isInteger(world.global66a918))throw Error('Native Case icon cache requires global66a918 guard byte.');const flags=world.global66a918;if(flags&1)return;world.global66a918=flags|1;destroy(vector);});return vector;}
 function get(owner,descriptor){
  const heap=heapFor(owner),vector=owner.field0===undefined?project(owner):owner,input=call('getNativeCaseIconCacheStackBytes',276);if(!(input instanceof Uint8Array)||input.length!==276)throw Error('Native Case icon cache requires 276-byte automatic storage.');const raw=heap.registerStackStorage(input),temporary=row(heap.bytes(raw,4,16),0),text=heap.bytes(raw,20,256);let active=false;
  try{
   const given=data(descriptor),type=given.getInt32(0x310,true),name=heapFor(descriptor).bytes(descriptor,0x102);const info=use('resolveNativeCaseIconBreed4d6b00',resolve,type,name);
   const count=vector.field4;if(count>0){const backing=vector.field0,id=data(info).getUint16(0,true);for(let i=0;i<count;i++){const candidate=row(backing,i);if((candidate.field0&65535)===id){heap.releaseStackStorage(raw);return candidate;}}}
   temporary.field0=data(info).getUint16(0,true);temporary.field4=null;constructStrings(temporary);active=true;
   reserve(vector,(vector.field4+1)|0);const countBefore=vector.field4,backing=vector.field0;vector.field4=(countBefore+1)|0;initializeRows(heap.bytes(backing,countBefore*16,16),1);const result=row(backing,countBefore);assign(result,temporary);
   active=false;destroyRow(temporary);
   const path=heapFor(info).bytes(info,0x202),shell=call('getShlGlobals');const module=use('loadNativeCaseIconModule479470',(...args)=>createNativeModuleLoading(world).load(...args),shell,path,0,-1,-1);
   if(!nil(module)){
    const flags=data(info).getUint32(0x314,true)>>>3,argument=(flags&0xffffff00)|((~flags)&1);
    const bitmap=use('loadNativeShellMenuBitmap4d6bf0',(...args)=>createNativeShellMenuBitmap(world,heap).load(...args),module,0x41a,argument);
    const loadString=world.loadStringA;result.field4=bitmap;if(typeof loadString!=='function')throw Error('Native Case icon cache requires loadStringA.');
    for(let i=0;i<2;i++){const length=loadString.call(world,module,0x44c+i,text,256);if(length?.then)throw Error('Native Case icon cache requires synchronous loadStringA.');if(length>0)strings.assignString(cell(result,8+i*4),text);else if(i===1){const source=cell(result,8).field0;strings.assignString(cell(result,12),source);}}
    call('freeLibrary',module);
   }
   heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(active)destroyRow(temporary);heap.releaseStackStorage(raw);}throw error;}
 }
 return{get,project,row,resolve,reserve,assign,destroyRow,construct,destroy,initialize,hostServices:{getNativeCasePetIconCache4d6950:get}};
}
