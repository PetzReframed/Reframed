import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeBehaviorRegistration} from './native-behavior-registration.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeDownloadedScripts} from './native-downloaded-scripts.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens,createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

const modules=new WeakMap(),canonical=new WeakSet(),base=Object.freeze({address:0x5b9cc0}),goalBase=Object.freeze({address:0x5bf1c0});
export const NATIVE_SNOWBALL_GOAL_MODULE_SHA256='863621e0c685e8fb0d4e3a6f0f1a430aa2791dcf9d1a75b01b8826695b4f0063';
export function nativeSnowballGoalTable(module){
 if(module?.container!=='Toyz/Snowballz.toy'||module.sha256!==NATIVE_SNOWBALL_GOAL_MODULE_SHA256)throw Error('Native Snowball goal requires verified original module.');
 if(!modules.has(module)){const table=Object.freeze({module,rva:0x4824});canonical.add(table);modules.set(module,{table,heaps:new WeakMap()});}return modules.get(module).table;
}
export const isNativeSnowballGoalTable=table=>canonical.has(table);
// Snowballz.toy: descriptor1480/1490/14f0, reaction21b0, patch23b0,
// constructor2580, Filter25e0 (false), Execute25f0 and snapshot query2a40.
export function createNativeSnowballGoal(world,dispatch){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Snowball goal requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native Snowball goal requires synchronous ${name}.`);return result;};
 const use=(name,body,...args)=>world[name]===undefined?body(...args):call(name,...args);
 function automatic(owner,n){const h=nativeRuntimeMemoryFor(owner),bytes=call('getNativeSnowballGoalStackBytes',n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)throw Error('Native Snowball goal requires exact automatic bytes.');const raw=h.registerStackStorage(bytes);return{h,raw,v:createNativeHeapRecordViews(h,raw)};}
 function frame(owner,n,body){const f=automatic(owner,n);try{const r=body(f);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function allocate(size,fn=world.allocateNativePetConstruction){if(typeof fn!=='function')throw Error('Native Snowball goal requires allocation.');const raw=fn.call(world,Math.max(size>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Snowball allocation failed.'),{nativeCode:e.code});}
 function project(raw){const h=nativeRuntimeMemoryFor(raw),owner=h.owner(raw),offset=h.bytes(raw).byteOffset-h.bytes(owner).byteOffset,v=createNativeHeapRecordViews(h,owner);for(const n of[0,4,28])v.pointers.add(offset+n);return v.record(offset,44,{bytes:[20,21,22,23,24,25,26,27],words:[40]});}
 function globals(module,h){nativeSnowballGoalTable(module);const entry=modules.get(module);if(!entry.heaps.has(h)){const raw=h.registerStaticStorage(new Uint8Array(8)),v=createNativeHeapRecordViews(h,raw);v.pointers.add(4);const data=v.record(0,8,{words:[0]});data.field0=0x4e9e;data.field4=h.registerStaticStorage(Uint8Array.from('snowball_hitBySnowball\0',c=>c.charCodeAt(0)));entry.heaps.set(h,data);}return entry.heaps.get(h);}
 function construct(raw,module){const d=project(raw),g=globals(module,nativeRuntimeMemoryFor(raw)),name=g.field4,code=g.field0;d.field4=null;for(const n of[20,21,23,24,25,26,27])d['field'+n.toString(16)]=0;d.field16=1;d.field1c=name;for(const n of[8,12,16,32])d['field'+n.toString(16)]=-1;d.field24=0x44454620;d.field28=code;d.field0=goalBase;d.field0=nativeSnowballGoalTable(module);d.flag18=1;d.flag1b=1;return d;}
 function destroy(d){if(!isNativeSnowballGoalTable(d.field0))throw Error('Native Snowball descriptor requires canonical table.');d.field0=base;const library=d.field4;if(!nil(library)){call('deleteRawMemoryLibrary',library,1);d.field4=null;}}
 function clone(source){const table=source.field0;if(!isNativeSnowballGoalTable(table))throw Error('Native Snowball descriptor requires canonical table.');return frame(source,4,({h,raw})=>{const p=allocate(44);h.writePointer(raw,0,p);try{const d=project(p),library=source.field4;d.field4=nil(library)?null:call('getRawMemoryLibrary',library);d.field0=base;for(const n of[8,12,16,20,21,22,23,24,25,26,27,28,32,36,40])d['field'+n.toString(16)]=source['field'+n.toString(16)];d.field0=goalBase;d.field0=table;if(p instanceof Uint8Array)for(const n of[0,4,8,12,16,20,21,22,23,24,25,26,27,28,32,36,40]){const key='field'+n.toString(16);if(!Object.getOwnPropertyDescriptor(p,key))Object.defineProperty(p,key,{get:()=>d[key],set:x=>{d[key]=x;}});}if(p instanceof Uint8Array)for(const n of[20,21,22,23,24,25,26,27]){const key='flag'+n.toString(16);Object.defineProperty(p,key,{get:()=>d[key],set:x=>{d[key]=x;}});}return d;}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',p);throw e;}});}
 function invoke(d,slot,...args){if(!isNativeSnowballGoalTable(d.field0))throw Error('Native Snowball descriptor requires canonical table.');if(slot===0){destroy(d);if(Number(args[0])&1)call('freeNativePetConstruction',d);return d;}if(slot===8)return clone(d);if(slot===12)return 0;if(slot===4)return executeGoal(d,...args);throw Error(`Native Snowball goal has no virtual ${slot}.`);}
 function register(actor,raw,module=actor.execution.field0.module){const table=nativeSnowballGoalTable(module),g=globals(module,nativeRuntimeMemoryFor(raw)),name=g.field4,code=g.field0,library=actor.execution.field4,d=construct(raw,module);d.field1c=name;d.field28=code;let live=true;try{actor.execution.field3c68=use('registerNativeSnowballGoal',(x,l)=>createNativeBehaviorRegistration(world,invoke).registerGoal(x,l),d,library);live=false;d.field0=table;destroy(d);}catch(e){if(Number.isInteger(e?.nativeCode)&&live){d.field0=table;destroy(d);}throw e;}}
 const child=createNativeGoalGiftFilter(world).child;
 function petVirtual(a,slot,...args){const table=a.execution.field0;if(world.invokeNativeSnowballPetVirtual!==undefined)return call('invokeNativeSnowballPetVirtual',a,table,slot,...args);if(slot===0x134&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return a.execution.flag3389;if(slot===0x3a0)return createNativePetAreaExit(world).invoke(a,a,table,slot,...args);return dispatch===undefined?child(a,table,slot,...args):dispatch(a,table,slot,...args);}
 function* managerTask(a,slot,...args){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativeSnowballGoalManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSnowballGoalManagerVirtual',a,m,t,slot,...args));if(t?.address===0x5bf1ec){if(slot===12)return m.field14[0];if(slot===16)return yield* createNativeGoalInsertion(a,world).addGoalTask(m,...args);if(slot===20)return yield* createNativePettingCleanup(a,world).updateGoalsTask(m);}return yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,slot,...args));}
 function* reactTask(actor,pet){const{h,raw,v}=automatic(actor,0x148),links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);let argsRaw=null,args=[],active=null;
  try{const s=pet.execution;if(s.flag3e0c||s.field3d50.flag20!==1||low(petVirtual(pet,0x47c))){h.releaseStackStorage(raw);return;}
   const getEmpty=world.getEmptySprite??world.getNativeNullSprite??(()=>world.global66acf8),token=notifications.projectGoal(v,8);
   argsRaw=h.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(h,argsRaw);for(let o=0;o<32;o+=4)av.pointers.add(o);
   const second=constructNativeSpriteReference(av.record(0,16));links.assign(second,getEmpty.call(world));args.push(second);
   const first=constructNativeSpriteReference(av.record(16,16));links.assign(first,getEmpty.call(world));args.push(first);
   args=[];createNativeGoalTokens(pet,world).constructParameterizedGoal(token,actor.execution.field3c68,100,first,second,-1,-1,-1);h.releaseStackStorage(argsRaw);argsRaw=null;active=token;
   yield* managerTask(pet,16,token);active=null;notifications.destroyGoal(token);h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(active)notifications.destroyGoal(active);for(const ref of args.reverse())links.destroy(ref,0);if(argsRaw)h.releaseStackStorage(argsRaw);h.releaseStackStorage(raw);}throw e;}
 }
 //2a40: capture PetzNew before snapshot construction, then append captured rows.
 function query(scene,output,predicate,flags=0){return frame(output,16,({h,v})=>{v.pointers.add(4);const temporary=v.record(4,12),allocator=world.allocateNativePetConstruction;temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(0,allocator);let live=true;
  const release=()=>{live=false;if(!nil(temporary.field0))call('freeNativePetConstruction',temporary.field0);};
  function reserve(capacity,fn){const old=output.field0;output.field8=capacity;const p=allocate(capacity*4,fn),initial=output.field4;output.field0=p;for(let i=0;i<initial;i++)h.writePointer(p,i*4,null);const count=output.field4,destination=output.field0;for(let i=0;i<count;i++)h.writePointer(destination,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;output.field4=0;}v.record(0,4).field0=output.field4;
   use('enumerateNativeSnowballScene',(s,o,p,f)=>createNativeSceneCandidateQuery(world).enumerate(s,o,p,f),scene,temporary,predicate,flags);
   if(temporary.field4!==0){const capacity=Math.max(output.field4*2,temporary.field4+output.field4);if(capacity>output.field8)reserve(capacity,allocator);for(let i=0;i<temporary.field4;i++){const actor=h.readPointer(temporary.field0,i*4),needed=(output.field4+1)|0;if(needed>output.field8)reserve(Math.max(1,output.field8*2,needed),world.allocateNativePetConstruction);const count=(output.field4+1)|0;output.field4=count;const dest=output.field0;h.writePointer(dest,(count-1)*4,null);h.writePointer(dest,(count-1)*4,actor);}}
   const result=(output.field4-v.record(0,4).field0)|0;release();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live)release();throw e;}
 });}
 function patch(actor,pet,path,flag){return frame(actor,28,({h,v})=>{v.pointers.add(0);for(const o of[12,16,20])v.pointers.add(o);const vector=v.record(0,12),predicate=v.record(12,16),frames=createNativeWorldFrameOutput(world);let vectorLive=false,predicateLive=false;
  const release=()=>{vectorLive=false;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  try{vector.field0=null;vector.field4=0;vector.field8=0;vector.field0=allocate(0);vectorLive=true;frames.constructPredicate(predicate,0);predicate.field0={address:0x5a76e0};predicateLive=true;query(world.global66a810.field4.fieldc,vector,predicate,0);predicateLive=false;frames.destroyPredicate(predicate);
   let index=0;const count=vector.field4,backing=vector.field0;for(let i=0;i<count;i++)if(h.readPointer(backing,i*4)===pet)index=i;if(index<0||index>=8)index=0;
   if(pet.execution.field338c>0||low(petVirtual(pet,0x134))||pet.execution.flag3e0c||!pet.execution.field3d50.flag20){release();return 0;}
   const clock=world.timeGetTime;if(typeof clock!=='function')throw Error('Native Snowball requires timeGetTime.');const tick=()=>Math.floor((clock.call(world)>>>0)/17)>>>0,key='field'+(0x3c6c+index*4).toString(16);
   const now=tick();if(((actor.execution[key]+180)>>>0)>=now){release();return 0;}actor.execution[key]=tick()|0;
   if(!low(use('loadNativeDownloadedScripts47d2f0',(a,p,f,l)=>createNativeDownloadedScripts(world).load(a,p,f,l),pet,path,flag,actor.execution.field4))){release();return 0;}
   actor.execution.field3c8c=pet;actor.execution.field3c90=index;release();return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(predicateLive)frames.destroyPredicate(predicate);if(vectorLive)release();}throw e;}
 });}
 function* executeGoalTask(d,owner,token){if(!isNativeSnowballGoalTable(d.field0))throw Error('Native Snowball descriptor requires canonical table.');const t=owner?.execution?.field0,a=isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address)?owner:call('castNativeGoalCandidateOwnerToPet',owner,0,0x100067b8,0x100067d8,1);
  const state=token.field34|0;if(state===4){token.field34=5;return;}if(state===3){const count=token.field3c|0;if(count>=1){token.field34=5;return;}token.field3c=(count+1)|0;const current=yield* managerTask(a,12);current.field34=0;yield* managerTask(a,20);return;}
  if(state!==0)return;const stage=token.field3c|0;if(stage===1){token.flag138=1;token.field38=99;token.field44=53;token.field68=458;token.field6c=0;token.field70=0;return;}if(stage!==0)return;
  if((call('nextRandom')>>2)%100<75)yield* resolveNativeTaskResultTask(petVirtual(a,0x3a0,10,666));token.field44=53;token.field68=473;
 }
 const executeGoal=(...args)=>runNativeSynchronousTask(executeGoalTask(...args));
 return{project,globals,construct,destroy,clone,invoke,register,query,patch,reactTask,react:(...args)=>runNativeSynchronousTask(reactTask(...args)),executeGoalTask,executeGoal,filter:()=>0};
}
