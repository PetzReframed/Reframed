import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// P3 Roach is an explicit semantic adapter into a P5 owner, never a P5
// constructor over its original 0x3b6c allocation. Variant identity is SHA-bound.
export const NATIVE_BUG_BARN_VARIANTS=Object.freeze([
 Object.freeze({kind:'bugbarn',container:'Toyz/Bug Barn.toy',sha256:'240e72548e95df60e5af6b7fc99c67152097679aa5ad9fa47dbae80256e19c96',prefix:'Sprite_Bugs_X1',size:0x3c7c,head:0x3c70,tables:Object.freeze([0x2490,0x245c,0x244c,0x243c]),vb:Object.freeze([0x2784,0x277c]),auxiliary:0x2790,interval:21,id:10104}),
 Object.freeze({kind:'legacyroach',container:'Toyz/Roach Motel.toy',sha256:'225e937434c952962f51012946dddd4c29aabbd4258e5c9ca918806d3f9e232b',prefix:'Sprite_Bugs_X1',sourceSize:0x3b6c,sourceHead:0x3b60,size:0x3c7c,head:0x3c70,tables:Object.freeze([0x242c,0x23f4,0x23e4,0x23d4]),vb:Object.freeze([0x2718,0x2710]),auxiliary:0x2724,interval:15,id:11000}),
]);
export function nativeBugBarnVariant(module){return NATIVE_BUG_BARN_VARIANTS.find(d=>d.container===module?.container&&d.sha256===module.sha256)??null;}
export function createNativeBugBarn(world,dispatch){
 const fail=n=>{throw Error('Native bug toy requires '+n+'.');},nil=x=>x===null||x===0;
 const variant=m=>nativeBugBarnVariant(m)??fail('verified original module');
 const v=(actor,table,slot,...args)=>{if(typeof dispatch!=='function')fail('compatible native virtual dispatch');return dispatch(actor,table,slot,...args);};
 const traits=createNativePetBiorhythmUpdate(world);
 function tail(actor){const views=nativeActorRecordViews(nativeRuntimeMemoryFor(actor),actor);views.pointers.delete(0x3c68);const counter=views.record(0x3c68,4),s=actor.execution;Object.defineProperty(s,'field3c68',{configurable:true,get:()=>counter.field0,set:x=>{counter.field0=x;}});for(const k of['flag365c','flag365d','flag365e','flag3660'])s[k]=1;s.field3c68=0;return actor;}
 // Both original 300-byte properties bodies capture CRT once after the fixed
 // writes; each random setter captures its root before invoking that CRT.
 function properties(actor,first,module=actor.execution.field0.module){variant(module);if(!(Number(first)&255))return;const s=actor.execution;for(const pair of[[2,1],[6,4],[7,23]])v(actor,s.field0,0x190,...pair);const rand=world.nextRandom;if(typeof rand!=='function')fail('CRT rand');for(const[index,base]of[[8,20],[9,20],[10,35],[11,10],[19,10],[23,10],[26,30],[27,25]]){const table=s.field0,r=rand.call(world);if(!Number.isInteger(r)||r<0||r>32767)fail('CRT rand result');v(actor,table,0x190,index,base+((r>>2)%11));}}
 function mouse(index){const global=world.global66a7c0,heap=nativeRuntimeMemoryFor(global);if(!heap)fail('actual MouseSprite smart-pointer vector');return heap.readPointer(global,index*16+12);}
 function trait(actor,index,value){const heap=nativeRuntimeMemoryFor(actor),raw=heap.readPointer(actor,0x3d4c),views=createNativeHeapRecordViews(heap,raw),offset=index*44;views.pointers.add(offset);const row=views.record(offset,44),table=row.field0;return world.invokeNativeBugBarnTraitVirtual===undefined?traits.traitVirtual(row,table,0x10,value):world.invokeNativeBugBarnTraitVirtual(row,table,0x10,value);}
 // Full 117-byte Host bodies: inherited ToySprite update precedes the signed
 // counter. The second trait write reloads global/vector/mouse/backing after
 // the first callback. These are cockroaches, not adopted-pet trait records.
 function* runUpdateTask(actor,runToy,module=actor.execution.field0.module){const d=variant(module);if(typeof runToy!=='function')fail('inherited ToySprite update');yield*resolveNativeTaskResultTask(runToy(actor));const s=actor.execution;s.field3c68=(s.field3c68+1)|0;if(s.field3c68<=d.interval-1)return;s.field3c68=0;for(let i=0;i<5;i++){const current=mouse(i);if(nil(current)||!current.execution.flag3d5c)continue;trait(current,1,100);trait(mouse(i),0,0);}}
 // Original destructor saved-this four-byte slot surrounds ToySprite film and
 // Alpo teardown. Its scalar wrapper owns the displaced head and final free.
 function automatic(owner,n,body){const heap=nativeRuntimeMemoryFor(owner),bytes=world.getNativeBugBarnStackBytes?.(owner,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);try{const result=body(heap,raw,views);heap.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function withConstructionFrame(actor,body){return automatic(actor,8,(heap,raw,views)=>{views.record(0,4).field0=0;heap.writePointer(raw,4,actor);return body(()=>{views.record(0,4).field0=1;});});}
 function factoryFrame(info,module,body){variant(module);return automatic(info,4,(_heap,_raw,views)=>{const mask=views.record(0,4);mask.field0=0;return body(()=>{mask.field0=1;});});}
 function destroy(actor,base){const heap=nativeRuntimeMemoryFor(actor),bytes=world.getNativeBugBarnStackBytes?.(actor,4);if(!(bytes instanceof Uint8Array)||bytes.length!==4)fail('four automatic bytes');const raw=heap.registerStackStorage(bytes);heap.writePointer(raw,0,actor);try{const result=base(actor,true);heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
 return{withConstructionFrame,factoryFrame,tail,properties,runUpdateTask,runUpdate:(...args)=>runNativeTask(runUpdateTask(...args)),destroy};
}
