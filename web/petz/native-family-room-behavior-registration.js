import {nativeFamilyRoomTables} from './native-family-room-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeBehaviorRegistration} from './native-behavior-registration.js';
const owners=new WeakMap(),tables=new WeakSet(),base=Object.freeze({address:0x5b9cc0}),goalBase=Object.freeze({address:0x5bf1c0});
export function isNativeFamilyRoomBehaviorTable(table){return tables.has(table);}
export function nativeFamilyRoomBehaviorTable(module){nativeFamilyRoomTables(module);if(!owners.has(module)){const table=Object.freeze({module,rva:0x6d04});owners.set(module,{table,heaps:new WeakMap()});tables.add(table);}return owners.get(module).table;}
export function createNativeFamilyRoomBehaviorRegistration(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native Family Room behavior requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native Family Room behavior requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 function project(raw){const h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native Family Room behavior requires shared descriptor.');const owner=h.owner(raw),offset=h.bytes(raw).byteOffset-h.bytes(owner).byteOffset,views=createNativeHeapRecordViews(h,owner);for(const n of[0,4,0x1c])views.pointers.add(offset+n);return views.record(offset,0x2c,{bytes:[0x14,0x15,0x16,0x17,0x18,0x19,0x1a,0x1b],words:[0x28]});}
 function globals(module,heap){nativeFamilyRoomBehaviorTable(module);const entry=owners.get(module);if(!entry.heaps.has(heap)){const name=heap.registerStaticStorage(Uint8Array.from([..."familyRoom_watchFire\0"].map(c=>c.charCodeAt(0)))),raw=heap.registerStaticStorage(new Uint8Array(4)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const result=views.record(0,4);result.field0=name;entry.heaps.set(heap,result);}return entry.heaps.get(heap);}
 function construct(target,name){target.field4=null;for(const n of[0x14,0x15,0x17,0x18,0x19,0x1a,0x1b])target[`field${n.toString(16)}`]=0;target.field16=1;target.field1c=name;for(const n of[8,12,16,32])target[`field${n.toString(16)}`]=-1;target.field24=0x44454620;target.field28=0x4e92;target.field0=goalBase;return target;}
 function destroy(target){target.field0=base;const library=target.field4;if(!nil(library)){call('deleteRawMemoryLibrary',library,1);target.field4=null;}}
 function invoke(source,slot,...args){const table=source.field0;if(!tables.has(table))return call('callNativeBehaviorDescriptorVirtual',source,slot,...args);if(slot===0){destroy(source);if(args[0]&1)call('freeNativePetConstruction',source);return source;}if(slot!==8)return call('callNativeBehaviorDescriptorVirtual',source,slot,...args);
  const raw=call('allocateNativePetConstruction',0x2c);if(nil(raw))return null;const target=project(raw);nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);
  try{const library=source.field4;target.field4=nil(library)?null:call('getRawMemoryLibrary',library);target.field0=base;for(const n of[8,12,16,0x14,0x15,0x16,0x17,0x18,0x19,0x1a,0x1b,0x1c,0x20,0x24,0x28])target[`field${n.toString(16)}`]=source[`field${n.toString(16)}`];target.field0=goalBase;target.field0=table;return target;}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
 }
 function register(module,library,stackGoal){const table=nativeFamilyRoomBehaviorTable(module),heap=nativeRuntimeMemoryFor(stackGoal),name=globals(module,heap).field0,target=project(stackGoal);construct(target,name);target.field1b=1;target.field0=table;let result;try{result=createNativeBehaviorRegistration(world,invoke).registerGoal(target,library);}catch(error){if(Number.isInteger(error?.nativeCode)){target.field0=table;destroy(target);}throw error;}target.field0=table;destroy(target);return result;}
 return{register,invoke,project,globals,destroy};
}
