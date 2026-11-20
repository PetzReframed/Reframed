import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {NATIVE_LEGACY_EASTER,nativeLegacyEasterEggFilmTables} from './native-legacy-easter-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeFrameRectangleTable} from './native-frame-point-virtuals.js';
import {nativeFamilyRoomToyModuleSpeed} from './native-family-room-toy-construction.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeHostInitialization} from './native-host-initialization.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// Original P4 Easter Egg behavior with explicit named-import P5 ABI translation.
// Custom tail3c70 becomes3c68; physics history3ba4 becomes3ba0, not3b9c.
export function createNativeLegacyEasterEgg(world,dispatch){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,less=(x,n)=>Number.isNaN(x)||x<n;
 const fail=n=>{throw Error(`Legacy Easter Egg requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const virtual=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const playback=createNativeFilmstripPlayback(world),targetTypes=createNativeGoalTargetTypes(world);
 function frame(actor,n,body){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeEasterEggStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes);try{const r=body(heap,raw,createNativeHeapRecordViews(heap,raw));heap.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}}
 function allocate(heap,n,fn=world.allocateNativePetConstruction){if(typeof fn!=='function')fail('PetzNew');const p=fn.call(world,Math.max(n>>>0,1));if(!nil(p)){heap.bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Legacy Easter Egg allocation failed.'),{nativeCode:e.code});}
 const number=(a,o)=>{const b=nativeRuntimeMemoryFor(a).bytes(a,o,8);return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true);},speed=a=>number(a,0x3bd0),direction=a=>number(a,0x3bd8);
 const capturePush=()=>{const fn=world.selectNativeToyFilmstrip4351a0;return fn===undefined?playback.selectNamed:(...args)=>{const r=fn.call(world,...args);if(r?.then)fail('synchronous PushGroup');return r;};};
 const reset=film=>use('resetNativeToyFilmstrip435b00',(f)=>playback.reset(f,0),film,0);
 function withConstructionFrame(raw,body){return frame(raw,8,(heap,stack,views)=>{views.record(0,4).field0=0;heap.writePointer(stack,4,raw);return body(()=>{views.record(0,4).field0=1;});});}
 function tail(actor){const s=actor.execution,views=nativeActorRecordViews(nativeRuntimeMemoryFor(actor),actor);for(const n of[0x3c68,0x3c6c,0x3c70,0x3c74])views.pointers.delete(n);const r=views.record(0x3c68,16,{bytes:[4,5]});for(const [name,key]of[['field3c68','field0'],['flag3c6c','field4'],['flag3c6d','field5'],['field3c70','field8']])Object.defineProperty(s,name,{configurable:true,get:()=>r[key],set:x=>{r[key]=x;}});s.field366c=5;s.flag365c=1;s.flag365d=0;s.flag365e=1;s.flag3660=1;s.flag366a=0;s.field3c68=0;s.flag3c6c=0;s.flag3c6d=0;s.field3c70=0;return actor;}
 function properties(actor,first,module=actor.execution.field0.module){const d=NATIVE_LEGACY_EASTER.egg;if(module?.container!==d.container||module.sha256!==d.sha256)fail('verified original module');if(!low(first))return;for(const[i,n]of[[2,88],[6,0],[7,8]])v(actor,0x190,i,n);const rand=world.nextRandom;if(typeof rand!=='function')fail('rand');for(const[i,base,mod]of[[11,75,11],[12,85,11],[8,15,11],[9,15,11],[10,8,5],[19,70,11],[23,35,11],[24,35,11],[26,1,11],[25,90,11]]){const table=actor.execution.field0,n=rand.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');virtual(actor,table,0x190,i,base+((n>>2)%mod));}}
 function hold(_actor,out){out.field0=300;out.field4=300;return out;}
 function foley(actor,event,flavor){return frame(actor,20,(_h,_r,views)=>{if(event!==23)return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);const table=actor.execution.field0,n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return virtual(actor,table,0x2a4,views.record(0,20),(n>>2)%5,0,100,0,0);});}
 function targetCall(actor,slot,...args){
  const table=actor.execution.field0;
  if(isNativeFrameRectangleTable(table)){
   if(slot===0x188||slot===0x20||slot===0x10)return targetTypes.invoke(actor,table,slot,...args);
   if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16); //420c10
   if(slot===0x170)return actor.execution.flag3669; //420660
   if(slot===0x27c||slot===0x284){
    if(slot===0x27c){const own=nativeFamilyRoomToyModuleSpeed(table);if(own!==undefined)return own;} //Flowers100012b0, Surprise bubble10001230, Red Toy Car100012a0
    const b=nativeRuntimeMemoryFor(actor).bytes(actor,slot===0x27c?0x3bd0:0x3bd8,8);
    return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true); //420b50 /420b70
   }
  }
  return virtual(actor,table,slot,...args);
 }
 // Original1ec0 snapshot query: captured allocator, borrowed entries,16B frame.
 function query(actor,scene,out,predicate,flags=0,adapter=world){return frame(actor,16,(h,raw,views)=>{views.pointers.add(4);const temporary=views.record(4,12),allocator=world.allocateNativePetConstruction;temporary.field0=null;temporary.field4=0;temporary.field8=0;temporary.field0=allocate(h,0,allocator);let live=true;
  const release=(unwind=false)=>{live=false;if(!nil(temporary.field0)){call('freeNativePetConstruction',temporary.field0);if(unwind)temporary.field0=null;}};
  function reserve(capacity,fn){const old=out.field0;out.field8=capacity;const p=allocate(h,capacity*4,fn),initial=out.field4;out.field0=p;for(let i=0;i<initial;i++)h.writePointer(p,i*4,null);const count=out.field4,destination=out.field0;for(let i=0;i<count;i++)h.writePointer(destination,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;out.field4=0;}views.record(0,4).field0=out.field4;use('enumerateNativeEasterEggScene',(s,o,p,f)=>createNativeSceneCandidateQuery(adapter).enumerate(s,o,p,f),scene,temporary,predicate,flags);
   if(temporary.field4!==0){const capacity=Math.max(out.field4*2,temporary.field4+out.field4);if(capacity>out.field8)reserve(capacity,allocator);for(let i=0;i<temporary.field4;i++){const child=h.readPointer(temporary.field0,i*4),needed=(out.field4+1)|0;if(needed>out.field8)reserve(Math.max(1,out.field8*2,needed),world.allocateNativePetConstruction);const count=(out.field4+1)|0;out.field4=count;const destination=out.field0;h.writePointer(destination,(count-1)*4,null);h.writePointer(destination,(count-1)*4,child);}}
   const result=(out.field4-views.record(0,4).field0)|0;release();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live)release(true);throw e;}
 });}
 function collision(actor){return frame(actor,0x40,(heap,raw,views)=>{for(const at of[0x04,0x24,0x30,0x34,0x38])views.pointers.add(at);heap.writePointer(raw,0x04,null);const vector=views.record(0x24,12),predicate=views.record(0x30,16),output=createNativeWorldFrameOutput(world);vector.field0=null;vector.field4=0;vector.field8=0;let stage=-1;
  try{vector.field0=allocate(heap,0);stage=0;output.constructPredicate(predicate,0);stage=1;const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const value=o[k];return typeof value==='function'?value.bind(world):value;}});use('queryNativeEasterEggCandidates',(scene,out,p,flags)=>query(actor,scene,out,p,flags,adapter),world.global66a810.field4.fieldc,vector,predicate,8);stage=0;createNativeReferenceHeadDestruction(world).destroy(predicate);
   for(const o of[0x30,0x34,0x38])views.pointers.delete(o);const own=v(actor,0x28),rect=createNativeHeapRecordViews(heap,raw).record(0x30,16);for(const key of['field0','field4','field8','fieldc'])rect[key]=own[key];
   const cosine=Math.cos(direction(actor));if(less(Math.abs(cosine),0.707)){stage=-1;if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}return null;}for(let i=0;i<vector.field4&&nil(heap.readPointer(raw,0x04));i++){
    const target=heap.readPointer(vector.field0,i*4),different=heap.token(target)!==heap.token(actor),left=rect.field0,top=rect.field4,overlap=r=>left<r.field8&&top<r.fieldc&&rect.field8>r.field0&&rect.fieldc>r.field4;
    const caseHit=(Number(targetCall(target,0x188))&65535)===201&&overlap(targetCall(target,0x28));
    const toyHit=(Number(targetCall(target,0x20))&255)&&(Number(targetCall(target,0x170))&255)&&targetCall(target,0x18c,25)<70&&targetCall(target,0x18c,8)>40&&overlap(targetCall(target,0x28));
    let petHit=false;if(Number(targetCall(target,0x10))&255){const point=v(actor,0x34,views.record(0x1c,8)),r=targetCall(target,0x28),x=point.field0??point.x;if(x>=r.field0&&x<r.field8){const y=point.field4??point.y;petHit=y>=r.field4&&y<r.fieldc;}}
    if(different&&(caseHit||toyHit||petHit)){const otherSpeed=targetCall(target,0x27c);new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset,0x40).setFloat64(0x0c,otherSpeed,true);const ownSpeed=speed(actor),data=new DataView(heap.bytes(raw).buffer,heap.bytes(raw).byteOffset,0x40);data.setFloat64(0x14,ownSpeed*ownSpeed+otherSpeed*otherSpeed,true);const otherDirection=targetCall(target,0x284),relative=data.getFloat64(0x14,true)-2*Math.cos(direction(actor)-otherDirection)*data.getFloat64(0x0c,true)*speed(actor);if(relative>256)heap.writePointer(raw,0x04,target);}
   }
   stage=-1;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);return heap.readPointer(raw,0x04);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(stage===1)output.destroyPredicate(predicate);if(stage>=0&&!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);vector.field0=null;}}throw e;}
 });}
 function smash(actor){const s=actor.execution,push=capturePush();push(s.field3c24,'Trans');push(s.field3c24,'Smash');s.flag3c6d=1;s.flag3667=0;}
 function* runUpdateTask(actor,runToy){yield*resolveNativeTaskResultTask(runToy(actor));const s=actor.execution;if(!nil(v(actor,0x21c))||s.flag3c6c||s.flag3c6d||s.field3c70!==0)return;const hit=collision(actor);if(nil(hit)||!(speed(actor)>3))return;if(!low(targetCall(hit,0x10))&&low(targetCall(hit,0x20))&&v(hit,0x18c,8)<90&&v(hit,0x18c,9)<90)v(hit,0x274,actor);smash(actor);}
 const floor=(point)=>{const area=world.global66a810.field4.fieldc;return use('getNativeEasterEggFloor',(a,t,p)=>createNativePetRestoredAdmission(world).floor(a,t,p),area,area.field0,point);};
 function point(actor,views){const source=v(actor,0x34,views.record(8,8)),out=views.record(0,8);out.field0=source.field0??source.x;out.field4=source.field4??source.y;return out;}
 function runAlways(actor,runAlpo){return frame(actor,16,(heap,raw,views)=>{runAlpo(actor);const s=actor.execution;if(!nil(v(actor,0x21c))){s.flag3c6c=0;s.field3c70=0;}else if(!s.flag3c6c&&!s.flag3c6d&&s.field3c70===0&&low(v(actor,0x1e0))){const p=point(actor,views),height=floor(p);if(((height-p.field4)|0)>100)s.field3c70=3;}
  if(s.flag3c6c){const p=point(actor,views),history=heap.readPointer(actor,0x3ba0),b=heap.bytes(history,16,16),d=new DataView(b.buffer,b.byteOffset,16),middle=Math.trunc(((d.getInt32(4,true)+d.getInt32(12,true))|0)/2),offset=(p.field4-middle)|0,height=floor(p);if(offset<=5&&((p.field4-height)|0)>=-20){v(actor,0x2a8,23,-1);s.flag3c6c=0;smash(actor);}}
  if(s.field3c70!==0){s.field3c70=(s.field3c70-1)|0;if(s.field3c70===0)s.flag3c6c=1;}
  if(s.flag3c6d){const q=s.field3c24.field114;if(q.field90<=q.field98){s.flag3c6d=0;v(actor,0x6c,1);}}
 });}
 function dropped(actor,first,second){return frame(actor,16,(_h,_r,views)=>{use('releaseNativeEasterEggBase',(a)=>createNativeToyPickup(world,virtual).baseRelease(a),actor,first,second);const p=point(actor,views),height=floor(p),s=actor.execution;if(((height-p.field4)|0)>100){s.field3c70=3;return;}if(s.flag3666&&!nil(s.field3c24)&&v(actor,0x18c,5)===-1){reset(s.field3c24);const a=nil(first)?'DroppedA':first,push=capturePush();push(s.field3c24,a);push(s.field3c24,nil(second)?'RestingA':second);}else v(actor,0x208);});}
 //1b40 owns one selected converted film; original FLH/FLM remain in its packet.
 function resources(actor,module=actor.execution.field0.module){const tables=nativeLegacyEasterEggFilmTables(module);return frame(actor,0x204,(heap,raw)=>{
  const s=actor.execution,bytes=heap.bytes(raw),name=bytes.subarray(4,260),path=bytes.subarray(260),library=s.field4,handles=nil(library)?world.global663324:createNativeResourceLibrary(world).handles(library);
  if(handles===undefined)fail('global663324');const modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;
  use('loadNativeStarterToyString',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),modules[0],1002,name,256);
  const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');s.field3c68=(n>>2)%10;
  function text(){const end=name.indexOf(0);if(end<0)fail('terminated resource name');return String.fromCharCode(...name.subarray(0,end));}
  function format(leaf){const value='\\Art\\Sprites\\Toyz\\'+text()+'\\'+leaf;if(value.length>=256)fail('bounded resource path');path.set(Uint8Array.from(value+'\0',c=>c.charCodeAt(0)));return path;}
  format('EEgg_X'+(s.field3c68+1)+'.spr');const allocation=allocate(heap,0x150);heap.writePointer(raw,0,allocation);let pending=true;
  try{const film=use('constructNativePetz5Filmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocation,s.field4);film.field0=tables.root;film.field8=tables.texture;pending=false;s.field3c24=film;
   use('loadNativePetz5Filmstrip',(f,p)=>createNativeFilmstripLoading(world).load(f,p),film,path);s.field3c24.field112=0;
   use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,format('Sounds_'+text()+'.txt'));
   const member=s.field364c;use('loadNativeStarterToyBanner',(a,m,t,p,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,out),actor,member,member.field0,format('BEvent_'+text()+'.txt'),nativeActorRecordViews(heap,actor).record(0x3650,12));
  }catch(e){if(Number.isInteger(e?.nativeCode)&&pending)call('freeNativePetConstruction',heap.readPointer(raw,0));throw e;}
 });}
 function hostStuff(actor){return createNativeHostInitialization(actor,world).init(actor.execution.field3430,3,0,0);}
 function destroy(actor,base){return frame(actor,4,(heap,raw)=>{heap.writePointer(raw,0,actor);return base(actor,true);});}
 return{withConstructionFrame,tail,properties,hold,foley,resources,query,collision,runUpdateTask,runUpdate:(a,b)=>runNativeTask(runUpdateTask(a,b)),runAlways,dropped,hostStuff,destroy};
}
