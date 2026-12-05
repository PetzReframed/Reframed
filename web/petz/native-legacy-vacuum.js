import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {isNativeBreedStateVtable} from './native-breed-construction.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {isNativeFrameRectangleTable} from './native-frame-point-virtuals.js';

export const NATIVE_LEGACY_VACUUM=Object.freeze({container:'Toyz/Vacuum.toy',sha256:'fb20c86c07901e1b927cf3512465e19516c98f6e2e2e0cebf2f50873921ad91e',prefix:'Sprite_Vacuum_X1',sourceId:10184,id:14004,sourceSize:0x3c94,sourceHead:0x3c88,size:0x3c8c,head:0x3c80,root:0x3450,host:0x341c,member:0x340c,headTable:0x33fc,vb:0x3748,hostVb:0x3740,auxiliary:0x3754});
export const NATIVE_LEGACY_VACUUM_SLOTS=Object.freeze([0x198,0x19c,0x1ac,0x1fc,0x204,0x2a8,0x2e4]);
export function createNativeLegacyVacuum(world,dispatch){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,fail=n=>{throw Error('Native legacy Vacuum requires '+n+'.');};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail('synchronous '+n);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const virtual=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,s,...args)=>virtual(a,a.execution.field0,s,...args);
 const playback=createNativeFilmstripPlayback(world),predicates=createNativeWorldFrameOutput(world),head=createNativeReferenceHeadDestruction(world),types=createNativeGoalTargetTypes(world);
 const push=(film,name)=>use('selectNativeLegacyVacuumGroup',playback.selectNamed,film,name),reset=(film,flag)=>use('resetNativeLegacyVacuumFilm',playback.reset,film,flag);
 const random=(fn=world.nextRandom)=>{if(typeof fn!=='function')fail('CRT rand');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');return n>>2;};
 function automatic(a,n){const h=nativeRuntimeMemoryFor(a),b=call('getNativeLegacyVacuumStackBytes',a,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function frame(a,n,body){const f=automatic(a,n);try{const r=body(f.h,f.raw,f.views);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function withConstructionFrame(a,body){return frame(a,8,(h,raw,v)=>{v.record(0,4).field0=0;h.writePointer(raw,4,a);return body(()=>v.record(0,4).field0=1);});}
 function beforePublish(a){const h=nativeRuntimeMemoryFor(a),views=nativeActorRecordViews(h,a);for(let o=0x3c68;o<0x3c80;o+=4)views.pointers.delete(o);const tail=views.record(0x3c68,0x18);for(let i=0;i<16;i+=4)Object.defineProperty(a.execution,'field'+(0x3c68+i).toString(16),{configurable:true,get:()=>tail['field'+i.toString(16)],set:x=>tail['field'+i.toString(16)]=x});for(let i=16;i<18;i++)Object.defineProperty(a.execution,'flag'+(0x3c68+i).toString(16),{configurable:true,get:()=>tail['flag'+i.toString(16)],set:x=>tail['flag'+i.toString(16)]=x});}
 function tail(a){const s=a.execution;s.flag3667=s.flag365d=1;for(const k of['field3c68','field3c6c','field3c70','field3c74','flag3c78','flag3c79'])s[k]=0;return a;}
 function hold(_a,out){out.field0=out.field4=300;return out;}
 function fixRects(a){return frame(a,8,(_h,_r,views)=>{const rect=v(a,0x28),right=rect.field8,bottom=rect.fieldc;views.record(0,4).field0=right;const s=a.execution;s.field3c68=(right-25)|0;s.field3c6c=(bottom-25)|0;s.field3c70=(s.field3c68+50)|0;s.field3c74=(s.field3c6c+50)|0;});}
 // XSoundStopAll 488250 (P4) / 48c920 (P5): only a non-null XSound mixer +28 reaches 4306a0/431690.
 const stop=a=>use('stopNativeLegacyVacuumSounds',a=>{if(!nil(a.execution.field28))createNativeAlpoEventSound(world).stopAll();},a);
 function added(a,parent){use('addNativeLegacyVacuumBase',(a,p)=>createNativeToySceneMembership(world).added(a,p),a,parent);stop(a);}
 function grabbed(a,name){use('pickupNativeLegacyVacuumBase',(a,n)=>createNativeToyPickup(world,virtual).pickup(a,n),a,name);v(a,0x2a8,23,-1);}
 function dropped(a,first,second){stop(a);return use('releaseNativeLegacyVacuumBase',(a,x,y)=>createNativeToyPickup(world,virtual).release(a,x,y),a,first,second);}
 function properties(a,first){if(low(first)){for(const pair of[[2,84],[6,0],[7,15],[8,100],[9,100]])v(a,0x190,...pair);const rng=world.nextRandom;for(const[i,base,mod]of[[10,28,5],[26,15,11]]){const t=a.execution.field0,n=random(rng);virtual(a,t,0x190,i,base+n%mod);}}if(!nil(v(a,0x21c)))v(a,0x2a8,23,-1);}
 function foley(a,event,other){return frame(a,40,(_h,_r,views)=>{if(event===23){const t=a.execution.field0;return virtual(a,t,0x2a4,views.record(0,20),0,1,20,0,0);}if(event===1||event===4){const t=a.execution.field0,index=use('rand2',(lo,hi)=>lo+random()%((hi-lo+1)|0),1,4);return virtual(a,t,0x2a4,views.record(20,20),index,0,100,0,0);}return use('foleyNativeLegacyVacuumBase',(a,e,x)=>createNativeAlpoEventSound(world,virtual).handle(a,e,x),a,event,other);});}
 // Scene children are arbitrary actors (pets, mice, Case, props, toys): their type,
 // adjective, detach and GetDrawRect420c10 bodies are canonical; other toy slots use the toy dispatch.
 function target(a,slot,...args){const t=a.execution.field0;if(world.invokeNativeLegacyVacuumChildVirtual!==undefined)return call('invokeNativeLegacyVacuumChildVirtual',a,t,slot,...args);if(slot===0x1c||slot===0x20)return types.invoke(a,t,slot,...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(a,t,slot,...args);if(slot===0x3a0)return createNativeScriptSpriteAttachment(world).invoke(a,t,slot,...args);if(slot===0x28&&isNativeFrameRectangleTable(t))return nativeActorRecordViews(nativeRuntimeMemoryFor(a),a).record(0x140,16);return virtual(a,t,slot,...args);}
 const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return predicates.invokePredicate;const value=o[k];return typeof value==='function'?value.bind(world):value;}});
 const enumerate=(scene,out,predicate,flags)=>use('enumerateNativeLegacyVacuumScene',(s,o,p,f)=>createNativeSceneCandidateQuery(adapter).enumerate(s,o,p,f),scene,out,predicate,flags);
 function allocate(h,n,fn=world.allocateNativePetConstruction){const p=fn.call(world,Math.max(n>>>0,1));if(!nil(p)){h.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native legacy Vacuum allocation failed'),{nativeCode:e.code});}
 function query(actor,scene,out,predicate,flags=0,adapter=world){return frame(actor,16,(h,raw,views)=>{views.pointers.add(4);const temporary=views.record(4,12),allocator=world.allocateNativePetConstruction;temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(h,0,allocator);let live=true;
  const release=(unwind=false)=>{live=false;if(!nil(temporary.field0)){call('freeNativePetConstruction',temporary.field0);if(unwind)temporary.field0=null;}};
  function reserve(capacity,fn){const old=out.field0;out.field8=capacity;const p=allocate(h,capacity*4,fn),initial=out.field4;out.field0=p;for(let i=0;i<initial;i++)h.writePointer(p,i*4,null);const count=out.field4,destination=out.field0;for(let i=0;i<count;i++)h.writePointer(destination,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;out.field4=0;}views.record(0,4).field0=out.field4;use('enumerateNativeLegacyVacuumScene',(s,o,p,f)=>createNativeSceneCandidateQuery(adapter).enumerate(s,o,p,f),scene,temporary,predicate,flags);
   if(temporary.field4!==0){const capacity=Math.max(out.field4*2,temporary.field4+out.field4);if(capacity>out.field8)reserve(capacity,allocator);for(let i=0;i<temporary.field4;i++){const child=h.readPointer(temporary.field0,i*4),needed=(out.field4+1)|0;if(needed>out.field8)reserve(frame(actor,8,(_heap,_raw,v)=>{v.record(0,4).field0=1;v.record(4,4).field0=out.field8*2;return Math.max(needed,v.record(0,4).field0,v.record(4,4).field0);}),world.allocateNativePetConstruction);const count=(out.field4+1)|0;out.field4=count;const destination=out.field0;h.writePointer(destination,(count-1)*4,null);h.writePointer(destination,(count-1)*4,child);}}
   const result=(out.field4-views.record(0,4).field0)|0;release();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live)release(true);throw e;}
 });}

 // Original 14e0 owns160 bytes: found byte3, vector4, Match/point16, name32.
 function* runAlwaysTask(a,runBase){const f=automatic(a,160),{h,raw,views}=f,s=a.execution;let stage=-1;views.pointers.add(4);for(const o of[16,20,24])views.pointers.add(o);const out=views.record(4,12),predicate=views.record(16,16);const release=(unwind=false)=>{if(!nil(out.field0)){call('freeNativePetConstruction',out.field0);if(unwind)out.field0=null;}};
  try{yield*resolveNativeTaskResultTask(runBase(a));const held=v(a,0x21c),old=s.flag3c78;if(!nil(held)){if(!old)s.flag3c78=1;if(!s.flag3c79)s.flag3c79=1;out.field0=null;out.field4=out.field8=0;out.field0=allocate(h,0);stage=0;const scene=world.global66a810.field4.fieldc;predicates.constructPredicate(predicate,0);stage=1;enumerate(scene,out,predicate,0);stage=0;head.destroy(predicate);h.bytes(raw,3,1)[0]=0;
   for(let i=0;i<out.field4;i++){const child=h.readPointer(out.field0,i*4);if(child===a||!low(target(child,0x20)))continue;const point=target(child,0x34,createNativeHeapRecordViews(h,raw).record(16,8)),x=point.field0;if(x<s.field3c68||x>=s.field3c70)continue;const y=point.field4;if(y<s.field3c6c||y>=s.field3c74)continue;const adjective=target(child,0x18c,2),table=child.execution.field0;
    // Port addition: Hair Balls share category 1 with ordinary balls. Only the
    // canonical Hair Ball module joins the original debris categories.
    const hairball=nativeAdoptionBallKind(table)==='star'&&table.module.container==='Toyz/Hair Ball.toy';
    if(!hairball&&![31,3,13,15,46,47,51,53,64,74,33,75].includes(adjective))continue;target(child,0x6c,1);h.bytes(raw,3,1)[0]=1;}
   if(!h.bytes(raw,3,1)[0]){const film=s.field3c24;if(film.field114.field90<=film.field114.field98)push(film,'GrabbedA');}
   else{const film=s.field3c24,source=film.field10,destination=h.bytes(raw,32,128);let i=0;do{if(!(source instanceof Uint8Array)||i>=source.length||i>=destination.length)fail('terminated128-byte current group');destination[i]=source[i];}while(destination[i++]!==0);const name=new TextDecoder().decode(destination.subarray(0,i-1));if(name==='GrabbedA'){reset(film,0);push(s.field3c24,'Cleaning');}else if(film.field114.field90<=film.field114.field98)push(film,'Cleaning');}
   stage=-1;release();
  }else if(old)s.flag3c78=0;h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)head.destroy(predicate);if(stage>=0)release(true);h.releaseStackStorage(raw);}throw e;}
 }
 // 100013e4..1419 runs only for +1c GetIsMice actors. MouseSprite StateMachine
 // P4+3d08 is P5+3d00 (slot8); root+3a4 DetachSprites is P5+3a0; then
 // GetBiorhythms P4+3d54/P5+3d4c XBrain[1] (2c-byte rows) slot+10 SetVal(100).
 function brain(mouse,index,value){return use('setNativeLegacyVacuumMouseBrain',(m,i,x)=>{const h=nativeRuntimeMemoryFor(m),views=createNativeHeapRecordViews(h,h.readPointer(m,0x3d4c));views.pointers.add(i*44);const row=views.record(i*44,44);return createNativePetBiorhythmUpdate(world).traitVirtual(row,row.field0,0x10,x);},mouse,index,value);}
 function reaction(child){if(world.invokeNativeLegacyVacuumCharacterReaction!==undefined)return call('invokeNativeLegacyVacuumCharacterReaction',child);const machine=child.stateMachine??child.execution.field3d00,table=machine.field0;
  const state=table===NATIVE_MOUSE_SPRITE_TABLES.state||isNativeBreedStateVtable(table)||[0x5ab4b4,0x5b87d4,0x5b7dc0,0x5b8858,0x5b9270].includes(table?.address)?machine.field4:call('invokeNativeLegacyVacuumCharacterStateVirtual',child,machine,table,8);
  if(state!==1){target(child,0x3a0,-1,0x29a);brain(child,1,100);}}
 function* runUpdateTask(a,runBase){const f=automatic(a,44),{h,raw,views}=f;let stage=-1;views.pointers.add(0);for(const o of[28,32,36])views.pointers.add(o);const out=views.record(0,12),predicate=views.record(28,16),saved=views.record(16,12);const release=(unwind=false)=>{if(!nil(out.field0)){call('freeNativePetConstruction',out.field0);if(unwind)out.field0=null;}};
  try{yield*resolveNativeTaskResultTask(runBase(a));const r=v(a,0x28),left=r.field0;saved.field0=r.field4;saved.field4=r.field8;saved.field8=r.fieldc;out.field0=null;out.field4=out.field8=0;out.field0=allocate(h,0);stage=0;predicates.constructPredicate(predicate,0);stage=1;query(a,world.global66a810.field4.fieldc,out,predicate,0,adapter);stage=0;head.destroy(predicate);
   for(let i=0;i<out.field4;i++){if(!low(target(h.readPointer(out.field0,i*4),0x1c)))continue;const child=h.readPointer(out.field0,i*4),rect=target(child,0x28);if(left>=rect.field8||saved.field0>=rect.fieldc||saved.field4<=rect.field0||saved.field8<=rect.field4)continue;reaction(child);}
   stage=-1;release();h.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)head.destroy(predicate);if(stage>=0)release(true);h.releaseStackStorage(raw);}throw e;}
 }
 function destroy(a,base){return frame(a,4,(h,r)=>{h.writePointer(r,0,a);return base(a,true);});}
 function invoke(a,t,slot,...args){if(nativeFamilyRoomToyKind(t)!=='vacuum')fail('canonical Vacuum table');const body=({[0x198]:grabbed,[0x19c]:dropped,[0x1ac]:fixRects,[0x1fc]:added,[0x204]:hold,[0x2a8]:foley,[0x2e4]:properties})[slot];if(!body)fail('slot0x'+slot.toString(16));return body(a,...args);}
 return{withConstructionFrame,beforePublish,tail,hold,fixRects,added,grabbed,dropped,properties,foley,query,runAlwaysTask,runAlways:(...args)=>runNativeTask(runAlwaysTask(...args)),runUpdateTask,runUpdate:(...args)=>runNativeTask(runUpdateTask(...args)),destroy,invoke};
}
