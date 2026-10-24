import {createNativeHeapRecordViews} from './native-actor-storage.js';
// Original576-byte data647d28, CRT vector4b3ca0 and guarded exit4b3cd0.
export function createNativeBannerGlobals(world,heap){
 const initial=new Uint8Array(576);initial.fill(255,2,12);initial.fill(1,12,16);
 world.global647d28=heap.registerStaticStorage(initial);
 const raw=heap.registerStaticStorage(new Uint8Array(12)),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const vector=views.record(0,12);
 world.global66a1f8=vector;const flags=heap.registerStaticStorage(new Uint8Array(1));
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Banner globals requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Banner globals requires synchronous ${name}.`);return result;};
 function exit(){if(flags[0]&1)return;flags[0]|=1;const owner=vector.field0;if(owner!==null&&owner!==0){call('freeNativePetConstruction',owner);vector.field0=null;}}
 function initialize(){vector.field0=null;vector.field4=0;vector.field8=0;const owner=call('allocateNativePetConstruction',1);if(owner===null||owner===0){const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Banner vector allocation failed'),{nativeCode:state.code});}heap.bytes(owner).fill(0);vector.field0=owner;call('registerNativeExitHandler',exit);return vector;}
 return{initialize,exit,flags,vector};
}
