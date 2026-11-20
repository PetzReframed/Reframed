import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSledBehaviorRegistration} from './native-sled-behavior-registration.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeDownloadedScripts} from './native-downloaded-scripts.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

// Sprite_Sled_X1: original actor methods12d0/16a0..1d07. Module goal/plan/state
// registration lives separately; the room and Sled behavior descriptors differ.
export const NATIVE_SLED_SLOTS=Object.freeze([0x198,0x1ec,0x2a8,0x2e4]);
const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,below=(a,b)=>Number.isNaN(a)||a<b;
const half=x=>((x-(x>>31))|0)>>1;
export function createNativeSled(world,dispatch,registration=createNativeSledBehaviorRegistration(world)){
 const fail=n=>{throw Error(`Native Sled requires ${n}.`);},call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n](...args);if(value?.then)fail('synchronous '+n);return value;},use=(n,body,...args)=>world[n]===undefined?body(...args):call(n,...args);
 const virtual=(...args)=>(dispatch??createNativeToyUpdateVirtuals(world))(...args),v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const data=a=>{const h=nativeRuntimeMemoryFor(a),b=h.bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);},speed=a=>data(a).getFloat64(0x3bd0,true),direction=a=>data(a).getFloat64(0x3bd8,true);
 const rand=(fn=world.nextRandom)=>{if(typeof fn!=='function')fail('MSVCRT rand');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
 const pickAngle=actor=>Math.PI*(actor.execution.flag3c9c?0.95:0.05); //CRT10001000 copies binary64 pi54a0 to7728.
 function automatic(owner,n){const h=nativeRuntimeMemoryFor(owner),bytes=call('getNativeSledStackBytes',owner,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(bytes);return{h,raw,views:createNativeHeapRecordViews(h,raw)};}
 function frame(owner,n,body){const f=automatic(owner,n);try{const r=body(f);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function* frameTask(owner,n,body){const f=automatic(owner,n);try{const r=yield* body(f);f.h.releaseStackStorage(f.raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.h.releaseStackStorage(f.raw);throw e;}}
 function allocate(size,fn=world.allocateNativePetConstruction){if(typeof fn!=='function')fail('allocation');const raw=fn.call(world,Math.max(size>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}const e=call('getRawMemoryErrorState');e.parameter=String(size|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Sled allocation failed.'),{nativeCode:e.code});}
 function properties(actor,first,module=actor.execution.field0.module){return frame(actor,0x4c,({h,raw})=>{if(low(first)){for(const[i,n]of[[2,48],[6,9],[7,12],[8,100],[9,100]])v(actor,0x190,i,n);const draw=world.nextRandom;for(const[i,base,mod]of[[10,20,5],[26,15,11]]){const table=actor.execution.field0,n=rand(draw);virtual(actor,table,0x190,i,base+n%mod);}v(actor,0x190,35,100);}
  const s=actor.execution;for(let i=0;i<8;i++)s['field'+(0x3c70+i*4).toString(16)]=0;s.field3c90=null;s.field3c94=0;
  registration.register(actor,h.bytes(raw,0x20,44),h.bytes(raw,0x20,24),h.bytes(raw,0xc,20),module);
 });}
 function soundAt(actor,handle,draw,velocity){if(velocity===undefined)velocity=speed(actor);if(draw===undefined)draw=world.nextRandom;const n=velocity>33?rand(draw)%2+3:rand(draw)%3,table=actor.execution.field0;return virtual(actor,table,0x2a4,handle,n,0,100,0,0);}
 function playSledSound(actor){return frame(actor,0x18,({views})=>soundAt(actor,views.record(4,20)));}
 function startRiding(actor,fast){return frame(actor,0x1c,({views})=>{for(const slot of[0x174,0x218,0x164])v(actor,slot,0);const draw=world.nextRandom,velocity=rand(draw)%10+(low(fast)?20:10);data(actor).setFloat64(0x3bd0,velocity,true);data(actor).setFloat64(0x3bd8,pickAngle(actor),true);soundAt(actor,views.record(8,20),draw,velocity);});}
 function stopRiding(actor){for(const slot of[0x174,0x218,0x164])v(actor,slot,1);}
 function move(actor){return frame(actor,0x38,({views})=>{const s=actor.execution;data(actor).setFloat64(0x3bd0,speed(actor)-2,true);if(below(speed(actor),10)){stopRiding(actor);return;}
  const rect=views.record(0x18,16),source=v(actor,0x28);for(const key of['field0','field4','field8','fieldc'])rect[key]=source[key];const left=rect.field0,right=rect.field8,shell=call('getShlGlobals'),screen=views.record(0x28,16),r=shell.field2ac;screen.field0=r.field0??r.left;screen.field4=r.field4??r.top;screen.field8=r.field8??r.right;screen.fieldc=r.fieldc??r.bottom;const screenLeft=screen.field0;
  if(right<screenLeft||left>screen.field8){s.flag3c9c=s.flag3c9c?0:1;data(actor).setFloat64(0x3bd8,pickAngle(actor),true);const area=world.global66a810.field4.fieldc,table=area.field0,out=views.record(0x10,8),point=v(actor,0x34,out),floor=use('getNativeSledFloor',(a,t,p)=>createNativePetRestoredAdmission(world).floor(a,t,p),area,table,point),again=v(actor,0x34,out),span=((again.field4-floor)|0)-50|0;let y=floor;if(span>0)y=(floor+rand()%span)|0;
   const width=half((rect.field8-rect.field0)|0),x=s.flag3c9c?(screen.field8+width+5)|0:(screenLeft-width-5)|0;v(actor,0x38,out,x,y);const n=rand();s.flag3c9d=1;s.field3c98=n%10+6;
  }
  const group=s.flag3c9c?'MoveL':'MoveR';use('selectNativeToyFilmstrip4351a0',(f,n)=>createNativeFilmstripPlayback(world).selectNamed(f,n),s.field3c24,group);
 });}
 function grabbed(actor,name){createNativeToyPickup(world,virtual).pickup(actor,name);actor.execution.flag3c9c=1;}
 function foley(actor,event,flavor){if(event!==0&&event!==5)return createNativeAlpoEventSound(world,virtual).handle(actor,event,flavor);}
 function* runUpdateTask(actor,runAlpo){return yield* frameTask(actor,0x1c,function*({views}){const s=actor.execution;yield* resolveNativeTaskResultTask(runAlpo(actor));if(!low(v(actor,0x170))){const wait=s.field3c98;if(wait<0){if(s.flag3c9d)soundAt(actor,views.record(8,20));s.flag3c9d=0;const angle=direction(actor),velocity=speed(actor),table=s.field0;virtual(actor,table,0x2c8,velocity,angle);const film=s.field3c24,q=film.field114;if(q.field90<=q.field98){move(actor);v(actor,0x1f8);return;}}else s.field3c98=(wait-1)|0;}v(actor,0x1f8);});}
 //37c0..3928: original snapshot query captures PetzNew for its first reserve.
 function query(scene,output,predicate,flags=0){return frame(output,16,({h,views})=>{views.pointers.add(4);const temporary=views.record(4,12),allocator=world.allocateNativePetConstruction;temporary.field0=null;temporary.field4=temporary.field8=0;temporary.field0=allocate(0,allocator);let live=true;const release=(unwind=false)=>{live=false;if(!nil(temporary.field0)){call('freeNativePetConstruction',temporary.field0);if(unwind)temporary.field0=null;}};
  function reserve(capacity,fn){const old=output.field0;output.field8=capacity;const p=allocate(capacity*4,fn),initial=output.field4;output.field0=p;for(let i=0;i<initial;i++)h.writePointer(p,i*4,null);const count=output.field4,dest=output.field0;for(let i=0;i<count;i++)h.writePointer(dest,i*4,h.readPointer(old,i*4));if(!nil(old))call('freeNativePetConstruction',old);}
  try{if(flags&16){flags^=16;output.field4=0;}views.record(0,4).field0=output.field4;use('enumerateNativeSledScene',(s,o,p,f)=>createNativeSceneCandidateQuery(world).enumerate(s,o,p,f),scene,temporary,predicate,flags);
   if(temporary.field4!==0){const capacity=Math.max(output.field4*2,temporary.field4+output.field4);if(capacity>output.field8)reserve(capacity,allocator);for(let i=0;i<temporary.field4;i++){const actor=h.readPointer(temporary.field0,i*4),needed=(output.field4+1)|0;if(needed>output.field8)reserve(Math.max(1,output.field8*2,needed),world.allocateNativePetConstruction);const count=(output.field4+1)|0;output.field4=count;const dest=output.field0;h.writePointer(dest,(count-1)*4,null);h.writePointer(dest,(count-1)*4,actor);}}
   const result=(output.field4-views.record(0,4).field0)|0;release();return result;
  }catch(e){if(Number.isInteger(e?.nativeCode)&&live)release(true);throw e;}
 });}
 function patch(actor,pet,path,flag){return frame(actor,0x2c,({h,views})=>{views.pointers.add(0x10);for(const o of[0x1c,0x20,0x24])views.pointers.add(o);const vector=views.record(0x10,12),predicate=views.record(0x1c,16),frames=createNativeWorldFrameOutput(world);let vectorLive=false,predicateLive=false;const release=(unwind=false)=>{vectorLive=false;if(!nil(vector.field0)){call('freeNativePetConstruction',vector.field0);if(unwind)vector.field0=null;}};
  try{vector.field0=null;vector.field4=vector.field8=0;vector.field0=allocate(0);vectorLive=true;frames.constructPredicate(predicate,0);predicate.field0={address:0x5a76e0};predicateLive=true;query(world.global66a810.field4.fieldc,vector,predicate,0);predicateLive=false;frames.destroyPredicate(predicate);
   let index=0;const count=vector.field4,backing=vector.field0;for(let i=0;i<count;i++)if(h.token(h.readPointer(backing,i*4))===h.token(pet))index=i;if(index<0||index>=8)index=0;
   const petVirtual=(slot,...args)=>use('invokeNativeSledPetVirtual',(a,t,s,...x)=>s===0x134&&(isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address))?a.execution.flag3389:createNativeGoalGiftFilter(world).child(a,t,s,...x),pet,pet.execution.field0,slot,...args);
   if(pet.execution.field338c>0||low(petVirtual(0x134))||pet.execution.flag3e0c||!pet.execution.field3d50.flag20){release();return 0;}const clock=world.timeGetTime;if(typeof clock!=='function')fail('timeGetTime');const tick=()=>Math.floor((clock.call(world)>>>0)/17)>>>0,key='field'+(0x3c70+index*4).toString(16),now=tick();if(((actor.execution[key]+180)>>>0)>=now){release();return 0;}actor.execution[key]=tick()|0;
   if(!low(use('loadNativeDownloadedScripts47d2f0',(a,p,f,l)=>createNativeDownloadedScripts(world).load(a,p,f,l),pet,path,flag,actor.execution.field4))){release();return 0;}actor.execution.field3c90=pet;actor.execution.field3c94=index;release();return 1;
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(predicateLive)frames.destroyPredicate(predicate);if(vectorLive)release(true);}throw e;}
 });}
 function invoke(actor,table,slot,...args){if(slot===0x198)return grabbed(actor,...args);if(slot===0x1ec)return patch(actor,...args);if(slot===0x2a8)return foley(actor,...args);if(slot===0x2e4)return properties(actor,args[0],table.module);fail('slot0x'+slot.toString(16));}
 return{properties,playSledSound,startRiding,stopRiding,pickAngle,move,grabbed,foley,query,patch,runUpdateTask,runUpdate:(...args)=>runNativeSynchronousTask(runUpdateTask(...args)),invoke};
}
