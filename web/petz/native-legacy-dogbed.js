import {NATIVE_LEGACY_DOGBED} from './native-legacy-dogbed-tables.js';
import {createNativeDogbedBehaviorRegistration} from './native-legacy-dogbed-registration.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeDownloadedScripts} from './native-downloaded-scripts.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeFrameRectangleTable} from './native-frame-point-virtuals.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// P4 Sprite_Dogbed_X1 uses the named P5 ToySprite/Alpo imports. Its custom
// tail starts at3c68 (source3c70); original resources and module identity stay
// unchanged. The adopted pet layout is translated separately, not by tail delta.
export const NATIVE_DOGBED_SLOTS=Object.freeze([0x19c,0x1ac,0x1ec,0x204,0x2a8,0x2e4]);
export function createNativeLegacyDogbed(world,dispatch,registration=createNativeDogbedBehaviorRegistration(world)){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,fail=n=>{throw Error(`Legacy Dogbed requires ${n}.`);};
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n](...args);if(value?.then)fail('synchronous '+n);return value;},use=(n,body,...args)=>world[n]===undefined?body(...args):call(n,...args);
 const virtual=(...args)=>(dispatch??createNativeToyUpdateVirtuals(world))(...args),v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const frames=createNativeWorldFrameOutput(world),head=createNativeReferenceHeadDestruction(world),playback=createNativeFilmstripPlayback(world),types=createNativeGoalTargetTypes(world);
 const rand=(fn=world.nextRandom)=>{if(typeof fn!=='function')fail('MSVCRT rand');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 function automatic(actor,n){const h=nativeRuntimeMemoryFor(actor),bytes=call('getNativeDogbedStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f.h,f.raw,f.views);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function* frameTask(actor,n,body){const f=automatic(actor,n);try{const r=yield*body(f.h,f.raw,f.views);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function allocate(heap,n,fn=world.allocateNativePetConstruction){if(typeof fn!=='function')fail('PetzNew');const p=fn.call(world,Math.max(n>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Legacy Dogbed allocation failed.'),{nativeCode:e.code});}
 const capturePush=()=>{const fn=world.selectNativeToyFilmstrip4351a0;return fn===undefined?playback.selectNamed:(...args)=>{const r=fn.call(world,...args);if(r?.then)fail('synchronous PushGroup');return r;};};
 function withConstructionFrame(actor,body){return frame(actor,8,(h,raw,views)=>{views.record(0,4).field0=0;h.writePointer(raw,4,actor);return body(()=>{views.record(0,4).field0=1;});});}
 function tail(actor){const s=actor.execution,views=nativeActorRecordViews(nativeRuntimeMemoryFor(actor),actor);for(let o=0x3c68;o<0x3c98;o+=4)views.pointers.delete(o);views.pointers.add(0x3c84);const r=views.record(0x3c68,48,{bytes:[8]});for(let o=0;o<48;o+=4){const key=o===8?'flag3c70':'field'+(0x3c68+o).toString(16);Object.defineProperty(s,key,{configurable:true,get:()=>r['field'+o.toString(16)],set:x=>{r['field'+o.toString(16)]=x;}});}for(const k of['flag365c','flag365d','flag365e','flag3660'])s[k]=1;s.field3c8c=-1;s.flag3c70=0;return actor;}
 function properties(actor,first,module=actor.execution.field0.module){if(module?.container!==NATIVE_LEGACY_DOGBED.container||module.sha256!==NATIVE_LEGACY_DOGBED.sha256)fail('verified original module');return frame(actor,64,(h,raw)=>{
  if(low(first)){for(const[i,n]of[[2,83],[6,9],[7,10],[8,100],[9,100]])v(actor,0x190,i,n);const draw=world.nextRandom;for(const[i,base,mod]of[[10,20,5],[26,15,11]]){const t=actor.execution.field0,n=rand(draw);virtual(actor,t,0x190,i,base+n%mod);}v(actor,0x190,35,0);for(const[i,base]of[[19,75],[24,15]]){const t=actor.execution.field0,n=rand(draw);virtual(actor,t,0x190,i,base+n%11);}v(actor,0x190,23,100);}
  const s=actor.execution;for(let i=0;i<4;i++)s['field'+(0x3c74+4*i).toString(16)]=0;s.field3c84=null;s.field3c88=0;registration.register(actor,h.bytes(raw,20,44),h.bytes(raw,20,24),h.bytes(raw,0,20),module);
 });}
 function hold(_actor,out){out.field0=300;out.field4=300;return out;}
 function fixRects(actor){const r=v(actor,0x28),x=Math.trunc(((r.field0+r.field8)|0)/2),y=Math.trunc(((r.field4+r.fieldc)|0)/2);actor.execution.field3c90=x;actor.execution.field3c94=y;}
 function dropped(actor,first,second){createNativeToyPickup(world,virtual).baseRelease(actor);const s=actor.execution;if(s.flag3c70)return;if(s.flag3666&&!nil(s.field3c24)&&v(actor,0x18c,5)===-1){use('resetNativeToyFilmstrip435b00',(f,n)=>playback.reset(f,n),s.field3c24,0);if(nil(first))first='DroppedA';const film=s.field3c24,push=capturePush();push(film,first);if(nil(second))second='RestingA';push(s.field3c24,second);}else v(actor,0x208);}
 function foley(actor,event,flavor){return frame(actor,40,(_h,_raw,views)=>{if(event!==0&&event!==1&&event!==4)return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);if(event!==0)v(actor,0x2ac);const t=actor.execution.field0,n=rand();return virtual(actor,t,0x2a4,views.record(event===0?20:0,20),event===0?3+n%2:n%3,0,100,0,0);});}
 function target(a,slot,...args){const table=a.execution.field0;if(isNativeFrameRectangleTable(table)){if(slot===0x10)return types.invoke(a,table,slot,...args);if(slot===0x28)return nativeActorRecordViews(nativeRuntimeMemoryFor(a),a).record(0x140,16);if(slot===0x21c)return a.execution.field3c38;}return virtual(a,table,slot,...args);}
 // Original2c70 snapshot query: captured allocator, borrowed entries,16B frame.
 function query(actor,scene,out,predicate,flags=0,adapter=world){return frame(actor,16,(h,raw,views)=>{views.pointers.add(4);const temporary=views.record(4,12),allocator=world.allocateNativePetConstruction;temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(h,0,allocator);let live=true;
  const release=(unwind=false)=>{live=false;if(!nil(temporary.field0)){call('freeNativePetConstruction',temporary.field0);if(unwind)temporary.field0=null;}};
  function reserve(capacity,fn){const old=out.field0;out.field8=capacity;const p=allocate(h,capacity*4,fn),initial=out.field4;out.field0=p;for(let i=0;i<initial;i++)h.writePointer(p,i*4,null);const count=out.field4,destination=out.field0;for(let i=0;i<count;i++)h.writePointer(destination,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;out.field4=0;}views.record(0,4).field0=out.field4;use('enumerateNativeDogbedScene',(s,o,p,f)=>createNativeSceneCandidateQuery(adapter).enumerate(s,o,p,f),scene,temporary,predicate,flags);
   if(temporary.field4!==0){const capacity=Math.max(out.field4*2,temporary.field4+out.field4);if(capacity>out.field8)reserve(capacity,allocator);for(let i=0;i<temporary.field4;i++){const child=h.readPointer(temporary.field0,i*4),needed=(out.field4+1)|0;if(needed>out.field8)reserve(Math.max(1,out.field8*2,needed),world.allocateNativePetConstruction);const count=(out.field4+1)|0;out.field4=count;const destination=out.field0;h.writePointer(destination,(count-1)*4,null);h.writePointer(destination,(count-1)*4,child);}}
   const result=(out.field4-views.record(0,4).field0)|0;release();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live)release(true);throw e;}
 });}

 function alwaysBody(actor,h,raw,views){const s=actor.execution;if(!nil(v(actor,0x21c))){s.flag3c70=0;return;}for(const o of[4,16,20,24])views.pointers.add(o);const hit=views.record(3,1,{bytes:[0]}),vector=views.record(4,12),predicate=views.record(16,16);hit.field0=0;vector.field0=null;vector.field4=vector.field8=0;let stage=-1;
  try{vector.field0=allocate(h,0);stage=0;frames.constructPredicate(predicate,0);stage=1;const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return frames.invokePredicate;const value=o[k];return typeof value==='function'?value.bind(world):value;}});query(actor,world.global66a810.field4.fieldc,vector,predicate,0,adapter);stage=0;head.destroy(predicate);
   for(let i=0;i<vector.field4;i++){const candidate=h.readPointer(vector.field0,i*4);if(low(target(candidate,0x10))){const pet=h.readPointer(vector.field0,i*4),r=target(pet,0x28),x=s.field3c90;if(x>=r.field0&&x<r.field8){const y=s.field3c94;if(y>=r.field4&&y<r.fieldc&&nil(target(pet,0x21c)))hit.field0=1;}}}
   if(hit.field0){if(!s.flag3c70){s.flag3c70=1;capturePush()(s.field3c24,'Depress');}}
   else if(s.flag3c70){s.flag3c70=0;capturePush()(s.field3c24,'Undepress');for(const slot of[0x174,0x218,0x164])v(actor,slot,1);}
   stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)head.destroy(predicate);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 }
 function* runAlwaysTask(actor,runAlpo){return yield*frameTask(actor,32,function*(h,raw,views){yield*resolveNativeTaskResultTask(runAlpo(actor));return alwaysBody(actor,h,raw,views);});}
 function* runUpdateTask(actor,runAlpo){yield*resolveNativeTaskResultTask(runAlpo(actor));const s=actor.execution;if(!low(v(actor,0x170))&&s.field3c8c>=0)s.field3c8c=(s.field3c8c-1)|0;return v(actor,0x1f8);}
 function patch(actor,pet,path,flag){return frame(actor,28,(h,raw,views)=>{for(const o of[0,12,16,20])views.pointers.add(o);const vector=views.record(0,12),predicate=views.record(12,16);vector.field0=null;vector.field4=vector.field8=0;let stage=-1;const finish=value=>{stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return value;};
  try{vector.field0=allocate(h,0);stage=0;frames.constructPredicate(predicate,0);predicate.field0={address:0x5a76e0};stage=1;query(actor,world.global66a810.field4.fieldc,vector,predicate,0);stage=2;head.retire(predicate);stage=0;createNativeReferenceLink(world).destroy(predicate,0);
   let index=0;const count=vector.field4,backing=vector.field0;for(let i=0;i<count;i++)if(h.token(h.readPointer(backing,i*4))===h.token(pet))index=i;if(index<0||index>=4)index=0;
   const ps=pet.execution;if(ps.field338c>0)return finish(0);const t=ps.field0,request=isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address)?ps.flag3389:virtual(pet,t,0x134);if(low(request)||ps.flag3e0c||!ps.field3d50.flag20)return finish(0);
   const clock=world.timeGetTime;if(typeof clock!=='function')fail('timeGetTime');const tick=()=>Math.floor((clock.call(world)>>>0)/17)>>>0,key='field'+(0x3c74+4*index).toString(16),now=tick();if(((actor.execution[key]+180)>>>0)>=now)return finish(0);actor.execution[key]=tick()|0;
   if(!low(use('loadNativeDownloadedScripts47d2f0',(a,p,f,l)=>createNativeDownloadedScripts(world).load(a,p,f,l),pet,path,flag,actor.execution.field4)))return finish(0);actor.execution.field3c84=pet;actor.execution.field3c88=index;return finish(1);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)head.destroy(predicate);else if(stage===2)createNativeReferenceLink(world).destroy(predicate,0);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 });}
 function destroy(actor,base){return frame(actor,4,(h,raw)=>{h.writePointer(raw,0,actor);return base(actor,true);});}
 function invoke(actor,table,slot,...args){if(slot===0x19c)return dropped(actor,...args);if(slot===0x1ac)return fixRects(actor,...args);if(slot===0x1ec)return patch(actor,...args);if(slot===0x204)return hold(actor,...args);if(slot===0x2a8)return foley(actor,...args);if(slot===0x2e4)return properties(actor,args[0],table.module);fail('slot0x'+slot.toString(16));}
 return{withConstructionFrame,tail,properties,hold,fixRects,dropped,foley,query,patch,destroy,invoke,runAlwaysTask,runAlways:(...a)=>runNativeTask(runAlwaysTask(...a)),runUpdateTask,runUpdate:(...a)=>runNativeTask(runUpdateTask(...a))};
}
