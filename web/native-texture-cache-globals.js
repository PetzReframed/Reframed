import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeTextureCacheStorage} from './native-texture-sources.js';
import {destroyNativeReferenceArray} from './native-reference-link.js';
// Original CRT491720..49174a and guarded exit491750..4917aa.
export function initializeNativeTextureCacheGlobals(world,heap){
 const bytes=heap.registerStaticStorage(new Uint8Array(0x41)),views=createNativeHeapRecordViews(heap,bytes);views.pointers.add(0);const cache=views.record(0,12),nil=x=>x===null||x===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native texture cache globals require ${name}.`);const value=world[name](...args);if(value?.then)throw Error('Native texture cache globals require synchronous service.');return value;};
 cache.field0=null;cache.field4=0;cache.field8=0;const allocation=call('allocateNativePetConstruction',1);
 if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native texture cache allocation failed'),{nativeCode:error.code});}
 heap.bytes(allocation).fill(0);cache.field0=allocation;
 world.getNativeTextureCache=()=>cache;
 function exit(){const flags=bytes[0x40];if(flags&1)return;let retained=cache.field0;const count=cache.field4;bytes[0x40]=flags|1;if(count!==0){destroyNativeReferenceArray(createNativeTextureCacheStorage(retained),0,count,world);retained=cache.field0;}if(!nil(retained)){call('freeNativePetConstruction',retained);cache.field0=null;}}
 call('registerNativeExitHandler',exit);return{cache,exit,bytes};
}
