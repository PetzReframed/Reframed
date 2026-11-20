import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeGoldfishInterface,invokeNativeGoldfishInterface} from './native-goldfish-interface.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeFrameRectangleTable} from './native-frame-point-virtuals.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// Original Sprite_Food_F1 is a direct ToySprite. Its interface pointer is
// borrowed; target changes notify the previous bowl before the next bowl.
export const NATIVE_FISH_FOOD=Object.freeze({container:'Toyz/Fish Food.toy',prefix:'Sprite_Food_F1',sha256:'bd2d5166de2f48f9a14548c839ae5fcd142378f2aff70700a5de52a1c0b0c29d',size:0x3c7c,head:0x3c70,tables:[0x34b0,0x347c,0x346c,0x345c],vb:[0x37a4,0x379c],auxiliary:0x37b0});
export const NATIVE_FISH_FOOD_SLOTS=Object.freeze([0x19c,0x2a8,0x2e4]);
export function createNativeFishFood(world,dispatch){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,fail=n=>{throw Error('Native Fish Food requires '+n+'.');};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const virtual=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,s,...args)=>virtual(a,a.execution.field0,s,...args);
 const playback=createNativeFilmstripPlayback(world),predicates=createNativeWorldFrameOutput(world),head=createNativeReferenceHeadDestruction(world),types=createNativeGoalTargetTypes(world);
 const capturePush=()=>{const f=world.selectNativeToyFilmstrip4351a0;return f===undefined?playback.selectNamed:(...a)=>f.call(world,...a);};
 const random=(fn=world.nextRandom)=>{if(typeof fn!=='function')fail('CRT rand');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return n>>2;};
 function automatic(a,n){const h=nativeRuntimeMemoryFor(a),b=call('getNativeFishFoodStackBytes',a,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function frame(a,n,body){const f=automatic(a,n);try{const r=body(f.h,f.raw,f.views);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function withConstructionFrame(a,body){return frame(a,8,(h,raw,v)=>{v.record(0,4).field0=0;h.writePointer(raw,4,a);return body(()=>v.record(0,4).field0=1);});}
 function beforePublish(a){const views=nativeActorRecordViews(nativeRuntimeMemoryFor(a),a);views.pointers.delete(0x3c68);views.pointers.add(0x3c6c);const tail=views.record(0x3c68,8,{bytes:[0]});Object.defineProperty(a.execution,'flag3c68',{configurable:true,get:()=>tail.field0,set:x=>tail.field0=x});Object.defineProperty(a.execution,'field3c6c',{configurable:true,get:()=>tail.field4,set:x=>tail.field4=x});a.execution.flag3c68=0;a.execution.field3c6c=null;}
 function tail(a){for(const k of['flag366a','flag365d','flag3660','flag365c'])a.execution[k]=1;a.execution.field366c=5;return a;}
 function properties(a,first){if(!low(first))return;for(const pair of[[2,54],[6,3]])v(a,0x190,...pair);const rng=world.nextRandom;for(const[i,base,mod]of[[8,55,11],[9,55,11],[10,28,5],[11,90,11],[19,15,11],[26,5,11]]){const t=a.execution.field0,n=random(rng);virtual(a,t,0x190,i,base+n%mod);}}
 function foley(a,event,flavor){return frame(a,40,(_h,_r,views)=>{if(event!==0&&event!==1)return createNativeAlpoEventSound(world,virtual).handle(a,event,flavor);return v(a,0x2a4,views.record(event===0?20:0,20),event===0?1:0,0,100,0,0);});}
 function allocate(h,n,fn=world.allocateNativePetConstruction){const p=fn.call(world,Math.max(n>>>0,1));if(!nil(p)){h.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Fish Food allocation failed'),{nativeCode:e.code});}
 function target(a,slot,...args){const t=a.execution.field0;if(isNativeFrameRectangleTable(t)){if(slot===0x20)return types.invoke(a,t,slot,...args);if(slot===0x28)return nativeActorRecordViews(nativeRuntimeMemoryFor(a),a).record(0x140,16);}return virtual(a,t,slot,...args);}
 function query(actor,scene,out,predicate,flags=0,adapter=world){return frame(actor,16,(h,raw,views)=>{views.pointers.add(4);const temporary=views.record(4,12),allocator=world.allocateNativePetConstruction;temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(h,0,allocator);let live=true;
  const release=(unwind=false)=>{live=false;if(!nil(temporary.field0)){call('freeNativePetConstruction',temporary.field0);if(unwind)temporary.field0=null;}};
  function reserve(capacity,fn){const old=out.field0;out.field8=capacity;const p=allocate(h,capacity*4,fn),initial=out.field4;out.field0=p;for(let i=0;i<initial;i++)h.writePointer(p,i*4,null);const count=out.field4,destination=out.field0;for(let i=0;i<count;i++)h.writePointer(destination,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;out.field4=0;}views.record(0,4).field0=out.field4;use('enumerateNativeFishFoodScene',(s,o,p,f)=>createNativeSceneCandidateQuery(adapter).enumerate(s,o,p,f),scene,temporary,predicate,flags);
   if(temporary.field4!==0){const capacity=Math.max(out.field4*2,temporary.field4+out.field4);if(capacity>out.field8)reserve(capacity,allocator);for(let i=0;i<temporary.field4;i++){const child=h.readPointer(temporary.field0,i*4),needed=(out.field4+1)|0;if(needed>out.field8)reserve(frame(actor,8,(_heap,_raw,v)=>{v.record(0,4).field0=1;v.record(4,4).field0=out.field8*2;return Math.max(needed,v.record(0,4).field0,v.record(4,4).field0);}),world.allocateNativePetConstruction);const count=(out.field4+1)|0;out.field4=count;const destination=out.field0;h.writePointer(destination,(count-1)*4,null);h.writePointer(destination,(count-1)*4,child);}}
   const result=(out.field4-views.record(0,4).field0)|0;release();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live)release(true);throw e;}
 });}

 // 1430 owns52 bytes: index0,result4,Match8..17,vector18..23,RECT24..33.
 function findTarget(a){return frame(a,52,(h,raw,views)=>{for(const o of[4,8,12,16,24])views.pointers.add(o);const result=views.record(4,4),index=views.record(0,4),rect=views.record(36,16),predicate=views.record(8,16),vector=views.record(24,12),point=createNativeHeapRecordViews(h,raw).record(8,8);result.field0=null;const r=v(a,0x28);for(const key of['field0','field4','field8','fieldc'])rect[key]=r[key];vector.field4=vector.field8=0;let stage=-1;
  try{vector.field0=allocate(h,0);stage=0;predicates.constructPredicate(predicate,0);stage=1;const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return predicates.invokePredicate;const value=o[k];return typeof value==='function'?value.bind(world):value;}});query(a,world.global66a810.field4.fieldc,vector,predicate,0,adapter);stage=2;head.retire(predicate);stage=0;createNativeReferenceLink(world).destroy(predicate,0);index.field0=0;
   for(;index.field0<vector.field4;index.field0=(index.field0+1)|0){const child=h.readPointer(vector.field0,index.field0*4);if(child===a||!low(target(child,0x20))||target(child,0x18c,2)!==52)continue;const bounds=target(child,0x28),left=bounds.field0,top=bounds.field4,right=bounds.field8,bottom=bounds.fieldc;if(left>=rect.field8||top>=rect.fieldc||right<=rect.field0||bottom<=rect.field4)continue;v(a,0x3c,point);if(point.field4<((top+10)|0))result.field0=child;}
   const selected=result.field0;stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return selected;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)head.destroy(predicate);else if(stage===2)createNativeReferenceLink(world).destroy(predicate,0);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 });}
 function notify(member,value){return use('invokeNativeFishFoodInterface',invokeNativeGoldfishInterface,member,member.field0,0,value);}
 function cast(a){return use('castNativeFishFoodInterface',x=>nil(x)||nativeFamilyRoomToyKind(x.execution.field0)!=='goldfishbowl'?null:nativeGoldfishInterface(x),a);}
 function dropped(a){const s=a.execution,push=capturePush();if(s.flag3c68){if(!nil(s.field3c6c))notify(s.field3c6c,0);const film=s.field3c24;s.field3c6c=null;push(film,'FeedStop');s.flag3c68=0;}push(s.field3c24,'DroppedA');push(s.field3c24,'RestingA');}
 function* runUpdateTask(a,runToy){const f=automatic(a,20),s=a.execution,previous=s.field3c6c;try{yield*resolveNativeTaskResultTask(runToy(a));const stack=s.field3c24.field114;if(stack.field90<=stack.field98){const held=v(a,0x21c),cursor=use('getNativeCursorSprite4ba5a0',()=>createNativePetStartupWorldReferences(world).cursor());if(held===cursor){s.field3c6c=cast(findTarget(a));if(!nil(s.field3c6c)){if(s.flag3c68){capturePush()(s.field3c24,'Feed');const t=s.field0,n=random();virtual(a,t,0x2a4,f.views.record(0,20),2+n%3,0,100,0,0);}else{capturePush()(s.field3c24,'FeedStart');s.flag3c68=1;}}else if(s.flag3c68){const push=capturePush();push(s.field3c24,'FeedStop');push(s.field3c24,'GrabbedA');s.flag3c68=0;}}else s.flag3c68=0;}
  if(previous!==s.field3c6c){if(!nil(previous))notify(previous,0);if(!nil(s.field3c6c))notify(s.field3c6c,1);}v(a,0x1f8);f.h.releaseStackStorage(f.raw);
 }catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function destroy(a,base){return frame(a,4,(h,r)=>{h.writePointer(r,0,a);return base(a,true);});}
 function invoke(a,t,slot,...args){if(nativeFamilyRoomToyKind(t)!=='fishfood')fail('canonical Fish Food table');if(slot===0x19c)return dropped(a,...args);if(slot===0x2e4)return properties(a,...args);if(slot===0x2a8)return foley(a,...args);fail('slot0x'+slot.toString(16));}
 return{withConstructionFrame,beforePublish,tail,properties,foley,query,findTarget,dropped,runUpdateTask,runUpdate:(...args)=>runNativeTask(runUpdateTask(...args)),destroy,invoke};
}
