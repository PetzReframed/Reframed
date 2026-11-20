import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {isNativeBreedVtable,getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';
import {createNativeJackReactions} from './native-jack-o-lantern-reactions.js';
export const NATIVE_JACK_O_LANTERN=Object.freeze({container:"Toyz/Jack O'Lantern.toy",sha256:'59b817249e88868fc71fa7cb98e0a26475933cb9527090ccfd250018a4bc5235',prefix:'Sprite_Jack_X1',size:0x3c7c,head:0x3c70,tables:Object.freeze([0x44f0,0x44bc,0x44ac,0x449c]),vb:Object.freeze([0x47e8,0x47e0]),auxiliary:0x481c});
const projected=new WeakSet();
export function nativeJackOLanternView(raw){const h=nativeRuntimeMemoryFor(raw),owner=h?.owner(raw);if(!h||h.bytes(owner).length!==0x3c7c)throw Error('Native Jack requires exact3c7c owner.');const a=createNativeActorStorage(h,owner,'alpo');if(projected.has(a))return a;const v=nativeActorRecordViews(h,a),s=a.execution;v.pointers.delete(0x3c68);v.pointers.delete(0x3c6c);const tail=v.record(0x3c68,8);for(let n=0;n<8;n++)Object.defineProperty(s,'flag'+(0x3c68+n).toString(16),{configurable:true,get:()=>tail['flag'+n.toString(16)],set:x=>tail['flag'+n.toString(16)]=x});for(const n of[0,4])Object.defineProperty(s,'field'+(0x3c68+n).toString(16),{configurable:true,get:()=>tail['field'+n.toString(16)],set:x=>tail['field'+n.toString(16)]=x});for(const n of[0x3c70,0x3c74,0x3c78])v.pointers.add(n);Object.defineProperty(s,'field3c70',{configurable:true,value:v.record(0x3c70,12)});if(owner instanceof Uint8Array)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,k,Object.getOwnPropertyDescriptor(a,k));projected.add(a);return a;}
export const NATIVE_JACK_O_LANTERN_SLOTS=Object.freeze([0x2a8,0x2e4,0x2ec]);
export function createNativeJackOLantern(world,dispatch){
 const fail=n=>{throw Error('Native Jack O Lantern requires '+n+'.');},nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a),playback=createNativeFilmstripPlayback(world);
 function automatic(a,n){const h=nativeRuntimeMemoryFor(a),bytes=call('getNativeJackOLanternStackBytes',a,n);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);return{h,raw,views:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function frame(a,n,body){const f=automatic(a,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function virtual(a,t,slot,...args){if(dispatch)return dispatch(a,t,slot,...args);if(world.invokeNativeJackOLanternVirtual!==undefined)return call('invokeNativeJackOLanternVirtual',a,t,slot,...args);if(nativeFamilyRoomToyKind(t)==='jackolantern'&&NATIVE_JACK_O_LANTERN_SLOTS.includes(slot))return invoke(a,t,slot,...args);
  if(slot===0x10)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);if(slot===0x18){const e=getNativeBreedVtableEvidence(t);if(e)return Number(e.name.endsWith('.dog')&&e.kind!=='pig');if([0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address))return Number(t.address===0x5b92d8);}
  if(isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address)){if([0x47c,0x314,0x3a0].includes(slot))return createNativePetGoalPause(world).child(a,t,slot,...args);if(slot===0x414)return createNativeTraitMapping(a,world).value(args[1],args[0]);if(slot===0x410)return createNativeTraitMapping(a,world).map(...args);}
  return createNativeToyUpdateVirtuals(world)(a,t,slot,...args);
 }
 const v=(a,s,...args)=>virtual(a,a.execution.field0,s,...args),random=(fn=world.nextRandom)=>{if(typeof fn!=='function')fail('CRT rand');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n>>2;};
 const pick2=()=>world.pickNativeJackFrom2===undefined?((a,b)=>random()%2?b:a):world.pickNativeJackFrom2.bind(world);
 function withConstructionFrame(raw,body){const h=nativeRuntimeMemoryFor(raw),a=nativeJackOLanternView(raw);return frame(a,8,f=>{f.views.record(0,4).field0=0;f.h.writePointer(f.raw,4,a);return body(()=>{f.views.record(0,4).field0=1;});});}
 function tail(a){const s=a.execution;for(const k of['flag365c','flag365d','flag365e','flag3660'])s[k]=1;s.field3c68=0;s.flag3c6c=0;return a;}
 function properties(a,first){if(!low(first))return;for(const pair of[[2,1],[6,8],[7,27]])v(a,0x190,...pair);const rng=world.nextRandom;for(const[i,base]of[[8,40],[9,40],[10,30],[11,45],[19,55],[23,10],[25,90],[26,25],[27,15],[35,50]]){const table=a.execution.field0;virtual(a,table,0x190,i,base+random(rng)%11);}}
 const destroy=(a,base)=>frame(a,4,f=>{f.h.writePointer(f.raw,0,a);return base(a,true);});
 function allocate(n,fn=world.allocateNativePetConstruction){if(typeof fn!=='function')fail('PetzNew');const raw=fn.call(world,Math.max(n,1));if(nil(raw)){const e=call('getRawMemoryErrorState');e.code=1;e.parameter=String(n);call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Jack allocation failed.'),{nativeCode:e.code});}nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
 //2590: the captured allocator survives traversal and initial output reserve.
 function query(a,scene,out,predicate,flags=0){return frame(a,16,f=>{f.views.pointers.add(4);const temp=f.views.record(4,12),allocator=world.allocateNativePetConstruction;temp.field0=null;temp.field4=temp.field8=0;temp.field0=allocate(0,allocator);let live=true;
  const free=()=>{live=false;if(!nil(temp.field0))call('freeNativePetConstruction',temp.field0);};
  function reserve(n,fn){const old=out.field0;out.field8=n;const raw=allocate(n*4,fn),initial=out.field4;out.field0=raw;for(let i=0;i<initial;i++)f.h.writePointer(raw,i*4,null);const count=out.field4,to=out.field0;for(let i=0;i<count;i++)f.h.writePointer(to,i*4,f.h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;out.field4=0;}f.views.record(0,4).field0=out.field4;use('enumerateNativeJackScene',(s,o,p,k)=>createNativeSceneCandidateQuery(world).enumerate(s,o,p,k),scene,temp,predicate,flags);
   if(temp.field4!==0){const n=Math.max(out.field4*2,temp.field4+out.field4);if(n>out.field8)reserve(n,allocator);for(let i=0;i<temp.field4;i++){const actor=f.h.readPointer(temp.field0,i*4),needed=(out.field4+1)|0;if(needed>out.field8)reserve(Math.max(1,out.field8*2,needed),world.allocateNativePetConstruction);out.field4=(out.field4+1)|0;const to=out.field0,at=(out.field4-1)*4;f.h.writePointer(to,at,null);f.h.writePointer(to,at,actor);}}
   const result=(out.field4-f.views.record(0,4).field0)|0;free();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live){free();temp.field0=null;}throw e;}
 });}
 function snapshot(a,f,vo,po){for(const at of[vo,po,po+4,po+8])f.views.pointers.add(at);const vector=f.views.record(vo,12),predicate=f.views.record(po,16),output=createNativeWorldFrameOutput(world);vector.field0=null;vector.field4=vector.field8=0;vector.field0=allocate(0);let predicateLive=false;
  try{output.constructPredicate(predicate);predicate.field0=NATIVE_PET_SCENE_PREDICATE;predicateLive=true;query(a,world.global66a810.field4.fieldc,vector,predicate,0);predicateLive=false;output.destroyPredicate(predicate);return vector;}
  catch(e){if(Number.isInteger(e?.nativeCode)){if(predicateLive)output.destroyPredicate(predicate);if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 }
 const reactions=createNativeJackReactions(world,{virtual,automatic,snapshot,random,call});
 function* reactTask(a){yield*reactions.reactTask(a);}
 const react=a=>runNativeSynchronousTask(reactTask(a));
 //16f0: all three sound handles occupy distinct20-byte automatic outputs.
 function* foleyTask(a,event,flavor){const f=automatic(a,60);try{const s=a.execution,base=()=>use('playNativeJackBaseFoley',(a,e,m)=>createNativeAlpoEventSound(world,virtual).handle(a,e,m),a,event,flavor);
  const sound=(offset,table,index,volume,pan)=>virtual(a,table,0x2a4,f.views.record(offset,20),index,0,volume,pan,0);
  if(event===1){const get=world.getShlGlobals;if(typeof get!=='function')fail('GetShlGlobals');const sh=get.call(world),at=(s.field3c68+100)|0;if((sh.field368|0)>at&&low(v(a,0x2b8,50))){const tick=get.call(world).field368,table=s.field0;s.field3c68=tick;const scare=virtual(a,table,0x2b8,10);s.flag3c6c=Number(scare)&255;if(low(scare)){const t=s.field0,n=random();sound(0,t,10+n%2,100,0);}else{const n=random(),t=s.field0,pan=pick2()(-90,90),volume=use('randomNativeJackRange',(lo,hi)=>hi<=lo?lo:lo+random()%((hi-lo+1)|0),100,100);sound(20,t,n%9,volume,pan);}yield*virtualTask(a,s.field0,0x2ec);}const result=base();f.release();return result;}
  if(event===0){if(low(v(a,0x2b8,25))){const n=random(),table=s.field0,pan=pick2()(-90,90);sound(40,table,n%9,100,pan);const t=s.field0;s.flag3c6c=0;yield*virtualTask(a,t,0x2ec);}const result=base();f.release();return result;}
  const result=base();f.release();return result;
 }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 const foley=(...args)=>runNativeSynchronousTask(foleyTask(...args));
 function* virtualTask(a,t,slot,...args){if(!dispatch&&world.invokeNativeJackOLanternVirtual===undefined&&nativeFamilyRoomToyKind(t)==='jackolantern'){if(slot===0x2ec)return yield*reactTask(a);if(slot===0x2a8)return yield*foleyTask(a,...args);}return yield*resolveNativeTaskResultTask(virtual(a,t,slot,...args));}
 //1440: inherited Alpo first, actual Toy root1f8 last. The clock getter is
 //captured, but the first successful delayed sound reloads that import.
 function* runUpdateTask(a,runAlpo){const f=automatic(a,56),s=a.execution;let vector=null;try{f.h.writePointer(f.raw,0,s.field3430);yield*resolveNativeTaskResultTask(runAlpo(a));const film=s.field3c24,q=film.field114;if(q.field90<=q.field98){const held=v(a,0x21c),name=nil(held)?'RestingA':'GrabbedA';use('selectNativeJackGroup',(x,n)=>playback.selectNamed(x,n),s.field3c24,name);}
  let get=world.getShlGlobals;if(typeof get!=='function')fail('GetShlGlobals');const firstShell=get.call(world),firstBase=s.field3c68,firstTick=firstShell.field368,choose=pick2(),firstAt=(firstBase+20)|0;
  if(firstTick===firstAt&&low(v(a,0x2b8,50))){const n=random(),t=s.field0,pan=choose(-90,90);virtual(a,t,0x2a4,f.views.record(12,20),n%9,0,100,pan,0);get=world.getShlGlobals;}
  const secondShell=get.call(world),secondBase=s.field3c68;if(secondShell.field368===((secondBase+40)|0)&&low(v(a,0x2b8,50))){const n=random(),t=s.field0,pan=choose(-90,90);virtual(a,t,0x2a4,f.views.record(12,20),n%10,0,100,pan,0);}
  if((get.call(world).field368|0)%600===0&&low(v(a,0x2b8,50))){vector=snapshot(a,f,8,20);for(let i=0;i<vector.field4;i++){const p=f.h.readPointer(vector.field0,i*4);if(!nil(p)&&virtual(p,p.execution.field0,0x314,a)<200)yield*virtualTask(a,s.field0,0x2a8,1,-1);}const old=vector;vector=null;if(!nil(old.field0)){call('freeNativePetConstruction',old.field0);old.field0=null;}}
  yield*resolveNativeTaskResultTask(v(a,0x1f8));f.release();
 }catch(e){if(Number.isInteger(e?.nativeCode)){if(vector&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}f.release();}throw e;}}
 function invoke(a,t,slot,...args){if(nativeFamilyRoomToyKind(t)!=='jackolantern')fail('canonical Jack table');if(slot===0x2a8)return foley(a,...args);if(slot===0x2e4)return properties(a,...args);if(slot===0x2ec)return react(a);fail('slot0x'+slot.toString(16));}
 return{withConstructionFrame,tail,properties,destroy,query,foley,foleyTask,react,reactTask,runUpdateTask,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a)),invoke};
}
