import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBehaviorRegistration} from './native-behavior-registration.js';

export const NATIVE_SLED_MODULE_SHA256='25e0fa04e8bb2d7c8b6f1a2fb8ad2cbe9ce5567482da9241dea2e79983932335';
const modules=new WeakMap(),definitions=new WeakMap(),base=Object.freeze({address:0x5b9cc0});
const bases={goal:Object.freeze({address:0x5bf1c0}),plan:Object.freeze({address:0x5bf1d4}),state:Object.freeze({address:0x5bf354})},sizes={goal:44,plan:24,state:20};
const fields={goal:[8,12,16,20,21,22,23,24,25,26,27,28,32,36,40],plan:[8,12,16,20],state:[8,12,16]};
export function nativeSledBehaviorTables(module){
 if(module?.container!=='Toyz/Sled.toy'||module.sha256!==NATIVE_SLED_MODULE_SHA256)throw Error('Native Sled behavior requires verified original module.');
 if(!modules.has(module)){const tables=Object.freeze(Object.fromEntries(Object.entries({goal:0x5864,plan:0x5850,state:0x5840}).map(([kind,rva])=>{const t=Object.freeze({module,rva});definitions.set(t,kind);return[kind,t];})));modules.set(module,{tables,heaps:new WeakMap()});}return modules.get(module).tables;
}
export const isNativeSledBehaviorTable=t=>definitions.has(t);
export const nativeSledBehaviorKind=t=>definitions.get(t)??null;
// Sled properties138b..14cc register GoalRideOnSled, PlanRunAndSlide and
// StateJumpOnAndRideSled. Clones14e0/1570/1620 copy fields, not padding.
export function createNativeSledBehaviorRegistration(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Sled behavior requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native Sled behavior requires synchronous ${name}.`);return value;};
 function project(raw,kind){const h=nativeRuntimeMemoryFor(raw),owner=h.owner(raw),offset=h.bytes(raw).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const n of[0,4,...(kind==='goal'?[28]:kind==='plan'?[8]:[])])v.pointers.add(offset+n);return v.record(offset,sizes[kind],{bytes:kind==='goal'?[20,21,22,23,24,25,26,27]:[],words:kind==='goal'?[40]:kind==='state'?[16]:[]});}
 function globals(module,h){nativeSledBehaviorTables(module);const entry=modules.get(module);if(!entry.heaps.has(h)){const raw=h.registerStaticStorage(new Uint8Array(12)),v=createNativeHeapRecordViews(h,raw);v.pointers.add(4);v.pointers.add(8);const data=v.record(0,12,{words:[0,2]}),str=s=>h.registerStaticStorage(Uint8Array.from(s+'\0',c=>c.charCodeAt(0)));data.field0=0x4e9d;data.field2=0x6202;data.field4=str('sled_rideOnSled');data.field8=str('sled_runAndSlidePlan');entry.heaps.set(h,data);}return entry.heaps.get(h);}
 function construct(raw,kind,module){const d=project(raw,kind),g=globals(module,nativeRuntimeMemoryFor(raw));
  if(kind==='goal'){const name=g.field4,code=g.field0;d.field4=null;for(const n of[20,21,23,24,25,26,27])d['field'+n.toString(16)]=0;d.flag16=1;d.field1c=name;for(const n of[8,12,16,32])d['field'+n.toString(16)]=-1;d.field24=0x44454620;d.field28=code;}
  else if(kind==='plan'){d.field8=g.field8;d.field4=null;d.fieldc=-1;d.field10=0x44454620;d.field14=-1;}
  else if(kind==='state'){const code=g.field2;d.field4=null;d.field8=-1;d.fieldc=0x44454620;d.field10=code;}
  else throw Error('Native Sled requires goal, plan or state descriptor.');
  d.field0=bases[kind];d.field0=nativeSledBehaviorTables(module)[kind];if(kind==='goal')d.flag18=1;return d;
 }
 function destroy(d,clearLibrary=true){const kind=definitions.get(d.field0);if(!kind)throw Error('Native Sled descriptor requires canonical table.');if(kind==='state')d.field0=bases.state;d.field0=base;const library=d.field4;if(!nil(library)){call('deleteRawMemoryLibrary',library,1);if(clearLibrary)d.field4=null;}}
 function clone(source){const table=source.field0,kind=definitions.get(table);if(!kind)throw Error('Native Sled descriptor requires canonical table.');const h=nativeRuntimeMemoryFor(source),bytes=call('getNativeSledBehaviorStackBytes',4);if(!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native Sled clone requires4 automatic bytes.');const frame=h.registerStackStorage(bytes);let allocation=null;
  try{allocation=call('allocateNativePetConstruction',sizes[kind]);if(nil(allocation)){const e=call('getRawMemoryErrorState');e.parameter=String(sizes[kind]);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Sled allocation failed.'),{nativeCode:e.code});}h.bytes(allocation).fill(0);h.writePointer(frame,0,allocation);const d=project(allocation,kind),library=source.field4;d.field4=nil(library)?null:call('getRawMemoryLibrary',library);d.field0=base;for(const n of fields[kind])d['field'+n.toString(16)]=source['field'+n.toString(16)];d.field0=bases[kind];d.field0=table;
   // Registry pointer readback returns the raw owner, so alias both scalar and
   // byte names to the same bytes used by candidate filters and executors.
   if(allocation instanceof Uint8Array){for(const n of[0,4,...fields[kind]]){const key='field'+n.toString(16);if(!Object.getOwnPropertyDescriptor(allocation,key))Object.defineProperty(allocation,key,{get:()=>d[key],set:x=>{d[key]=x;}});}if(kind==='goal')for(const n of[20,21,22,23,24,25,26,27]){const key='flag'+n.toString(16);Object.defineProperty(allocation,key,{get:()=>d[key],set:x=>{d[key]=x;}});}}
   h.releaseStackStorage(frame);return d;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(!nil(allocation))call('freeNativePetConstruction',allocation);h.releaseStackStorage(frame);}throw e;}
 }
 function invoke(d,slot,...args){if(!isNativeSledBehaviorTable(d.field0))throw Error('Native Sled descriptor requires canonical table.');if(slot===8)return clone(d);if(slot===0){destroy(d);if(Number(args[0])&1)call('freeNativePetConstruction',d);return d;}throw Error(`Native Sled descriptor virtual ${slot} requires its behavior executor.`);}
 function register(actor,goalRaw,planRaw,stateRaw,module=actor.execution.field0.module){
  const registry=createNativeBehaviorRegistration(world,invoke);
  for(const[kind,raw,resultField]of[['goal',goalRaw,null],['plan',planRaw,'field3c68'],['state',stateRaw,'field3c6c']]){
   const library=actor.execution.field4,d=construct(raw,kind,module);let live=true;
   try{const id=registry[kind==='goal'?'registerGoal':kind==='plan'?'registerPlan':'registerState'](d,library);if(resultField)actor.execution[resultField]=id;live=false;d.field0=nativeSledBehaviorTables(module)[kind];destroy(d,kind!=='state');}catch(e){if(Number.isInteger(e?.nativeCode)&&live){d.field0=nativeSledBehaviorTables(module)[kind];destroy(d);}throw e;}
  }
 }
 return{project,globals,construct,clone,destroy,invoke,register};
}
