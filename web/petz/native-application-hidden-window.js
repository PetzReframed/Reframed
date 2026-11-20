import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';import {createNativeHeapRecordViews} from './native-actor-storage.js';
export const NATIVE_APPLICATION_WINDOW_PROC=Object.freeze({address:0x402390});
const classStorage=new WeakMap();
export const NATIVE_APPLICATION_WINDOW_CLASS='Petz 5 Shell Window Class by PF.Magic';
//405f20..405fe5. WNDCLASSA is an actual40-byte temporary; APIs receive its
// pointer members through shared memory. Window/resource creation stays owned
// by the supplied platform, and native failed return values are preserved.
export function createNativeApplicationHiddenWindow(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native application hidden window requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native application hidden window requires synchronous ${n}.`);return r;};
 function initialize(application){const heap=nativeRuntimeMemoryFor(application);if(!heap)throw Error('Native application hidden window requires shared owner.');let className=classStorage.get(heap);if(!className){className=heap.registerStaticStorage(Uint8Array.from(NATIVE_APPLICATION_WINDOW_CLASS+'\0',c=>c.charCodeAt(0)));classStorage.set(heap,className);}const stack=heap.registerStackStorage(new Uint8Array(40)),views=createNativeHeapRecordViews(heap,stack);for(const at of[4,16,20,24,32,36])views.pointers.add(at);const row=views.record(0,40);
  try{const icon=call('loadIconA',call('getShlGlobals').field518,100);call('getShlGlobals').field534=icon;row.field0=11;row.field4=NATIVE_APPLICATION_WINDOW_PROC;row.field8=0;row.fieldc=0;row.field10=call('getShlGlobals').field518;row.field14=call('getShlGlobals').field534;row.field18=call('loadCursorA',null,32512);row.field1c=16;row.field20=null;row.field24=className;call('registerClassA',row);const instance=call('getShlGlobals').field518;application.field3c=call('createWindowExA',0,className,' FOO',0x80000000,-100,-100,80,80,null,null,instance,null);heap.releaseStackStorage(stack);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return {initialize};
}
