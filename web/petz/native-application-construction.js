import {createNativeApplicationInterfaceConstruction} from './native-application-interface-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeShellConstruction} from './native-shell-construction.js';

// Static Application6587c0 ends at658808. Its +1c is the world-controller
// allocation constructed by4f1fe0 during402570, not the separate668a80 Shell.
export function createNativeApplicationStorage(raw){
 const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length<0x48)throw Error('Native application requires shared0x48-byte storage.');
 const views=createNativeHeapRecordViews(heap,raw);for(const at of[0,0x1c,0x20,0x30,0x34,0x38,0x3c,0x40])views.pointers.add(at);return views.record(0,0x48);
}
//6587e0 is the embedded notice vector at Application6587c0+20.
export function createNativeApplicationNoticeStorage(raw){
 const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length<0x2c)throw Error('Native application notice requires shared Application member storage.');
 const views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0x20);return views.record(0x20,12);
}
export function createNativeApplicationConstruction(world){
 const nil=x=>x===null||x===0,call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native application construction requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native application construction requires synchronous ${n}.`);return r;};
 function allocate(size){const pointer=call('allocateNativePetConstruction',Math.max(size,1));if(!nil(pointer)){nativeRuntimeMemoryFor(pointer).bytes(pointer).fill(0);return pointer;}const e=call('getRawMemoryErrorState');e.parameter=String(size);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native application allocation failure'),{nativeCode:e.code});}
 function retire(app,field){const pointer=app[field];if(!nil(pointer)){call('freeNativePetConstruction',pointer);app[field]=null;}}
 function construct(raw){const app=createNativeApplicationStorage(raw);let listeners=false;
  try{app.field0=null;app.field4=0;app.field8=0;app.field0=allocate(0);app.fieldc=0;app.flag10=0;app.flag11=0;app.field14=0;app.field18=0;app.field1c=null;listeners=true;app.field20=null;app.field24=0;app.field28=1;app.field20=allocate(20);for(const at of[0x2c,0x2d,0x2e,0x2f])app[`flag${at.toString(16)}`]=0;for(const at of[0x30,0x34,0x38,0x3c,0x40])app[`field${at.toString(16)}`]=null;app.flag44=0;return app;
  }catch(error){if(Number.isInteger(error?.nativeCode)&&listeners)retire(app,'field0');throw error;}
 }
 function destroy(raw){const app=createNativeApplicationStorage(raw);let stage=1;
  try{if(world.global658868===undefined)throw Error('Native application construction requires global658868.');const ui=world.global658868;if(!nil(ui)){if(world.destroyNativeApplicationInterface406840===undefined)createNativeApplicationInterfaceConstruction(world).destroy(ui);else call('destroyNativeApplicationInterface406840',ui);call('freeNativePetConstruction',ui);world.global658868=null;}
   if(world.teardownNativeShell47ab30===undefined)createNativeShellConstruction(world).teardown();else call('teardownNativeShell47ab30');
   stage=0;retire(app,'field20');stage=-1;retire(app,'field0');
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)retire(app,'field20');if(stage>=0)retire(app,'field0');}throw error;}
 }
 function initialize(raw){const app=createNativeApplicationStorage(raw);world.global6587c0=app;Object.defineProperty(world,'global6587d0',{configurable:true,enumerable:true,get:()=>app.flag10,set:value=>{app.flag10=value;}});world.global6587e0=createNativeApplicationNoticeStorage(raw);construct(raw);call('registerNativeExitHandler',()=>destroy(raw));return app;}
 return{construct,destroy,initialize};
}
