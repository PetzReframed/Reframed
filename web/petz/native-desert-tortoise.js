import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToyGenieLamp} from './native-toy-genie-lamp.js';
import {createNativeSceneCandidateQuery} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeFrameRectangleTable} from './native-frame-point-virtuals.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';

export const NATIVE_DESERT_TORTOISE_SHA256='f591b4f364b479cc772f50944e544df02862b57f5088dfd40c266ac27b9688de';
// Module initializers1110/1130 multiply stored binary64 pi * degrees * 1/180
// in x87 precision, then store one binary64 result at56a0/5670.
export const NATIVE_TORTOISE_ANGLES=Object.freeze({right:0.17453292519943295,left:2.9670597283903604});
const films=new WeakMap(),projected=new WeakSet();
export function nativeDesertTortoiseFilmTables(module){if(module?.container!=='Toyz/Desert Tortoise.toy'||module.sha256!==NATIVE_DESERT_TORTOISE_SHA256)throw Error('Native Desert Tortoise requires original module.');if(!films.has(module)){const t=rva=>Object.freeze({module,rva});films.set(module,Object.freeze({root:t(0x3824),member:t(0x3800)}));}return films.get(module);}
export const isNativeDesertTortoiseFilmTable=t=>!!t?.module&&films.get(t.module)?.root===t;
export function nativeDesertTortoiseView(actor){if(projected.has(actor))return actor;const h=nativeRuntimeMemoryFor(actor),b=h.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length),v=createNativeHeapRecordViews(h,actor),s=actor.execution;
 for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74,0x3c78,0x3c7c])Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>d.getInt32(o,true),set:n=>d.setInt32(o,n,true)});
 for(const o of[0x3c80,0x3c84]){v.pointers.add(o);Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>h.readPointer(actor,o),set:p=>h.writePointer(actor,o,p)});}projected.add(actor);return actor;
}
export function createNativeDesertTortoise(world,dispatch){
 const fail=n=>{throw Error(`Native Desert Tortoise requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const virtual=(a,t,slot,...args)=>{if(typeof dispatch!=='function')fail('native virtual dispatch');return dispatch(a,t,slot,...args);},v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const random=fn=>{const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n>>2;},rand=()=>{if(typeof world.nextRandom!=='function')fail('nextRandom');return random(world.nextRandom);};
 const data=a=>{const b=nativeRuntimeMemoryFor(a).bytes(a);return new DataView(b.buffer,b.byteOffset,b.length);},angle=a=>data(a).getFloat64(0x3c78,true),left=a=>{const n=angle(a);return n===NATIVE_TORTOISE_ANGLES.left||Number.isNaN(n);};
 const playback=createNativeFilmstripPlayback(world),push=(film,name)=>use('selectNativeTortoiseGroup',(f,n)=>playback.selectNamed(f,n),film,name),captureReset=()=>world.resetNativeTortoiseFilm===undefined?playback.reset.bind(playback):world.resetNativeTortoiseFilm.bind(world),reset=film=>captureReset()(film,0);
 const chance=(actor,n)=>Number(v(actor,0x2b8,n))&255;
 function automatic(actor,n){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeDesertTortoiseStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes);return{heap,raw,bytes,views:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function tail(actor){const s=nativeDesertTortoiseView(actor).execution;for(const o of[0x365d,0x365c,0x365e,0x3660,0x3663])s['flag'+o.toString(16)]=0;s.flag3664=1;const n=rand();s.field3c70=0;s.field3c78=0;s.field3c6c=5;s.field3c74=0;s.field3c7c=0;s.field3c68=20+n%20;return actor;}
 function properties(actor,first){if(!(Number(first)&255))return;for(const[i,n]of[[2,69],[6,9],[7,12],[8,100]])v(actor,0x190,i,n);const fn=world.nextRandom;if(typeof fn!=='function')fail('nextRandom');for(const[i,min,mod]of[[9,35,11],[10,30,5],[19,20,11]]){const t=actor.execution.field0;virtual(actor,t,0x190,i,min+random(fn)%mod);}}
 function resources(actor,module=actor.execution.field0.module){return frame(actor,0x204,f=>{const s=nativeDesertTortoiseView(actor).execution,library=s.field4,handles=nil(library)?world.global663324:createNativeResourceLibrary(world).handles(library),modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;if(!modules)fail('resource module handles');const name=f.bytes.subarray(4,260),path=f.bytes.subarray(260,516);
  use('loadNativeStarterToyString',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),modules[0],1002,name,256);const format=world.sprintf;if(typeof format!=='function')fail('sprintf');const prefix='\\Art\\Sprites\\Toyz\\';format.call(world,path,'%s%s\\%s.spr',prefix,name,name);
  const allocate=world.allocateNativePetConstruction;if(typeof allocate!=='function')fail('allocateNativePetConstruction');
  for(const field of['field3c24','field3c84']){if(field==='field3c84')format.call(world,path,'%s%s\\%s_Right.spr',prefix,name,name);const raw=allocate.call(world,0x150);f.heap.writePointer(f.raw,0,raw);let film=null;
   if(!nil(raw))try{film=use('constructNativePetz5Filmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),raw,s.field4);const t=nativeDesertTortoiseFilmTables(module);film.field0=t.root;film.field8=t.member;}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}
   s[field]=film;use('loadNativePetz5Filmstrip',(r,p)=>createNativeFilmstripLoading(world).load(r,p),film,path);s[field].field112=0;if(field==='field3c24')s.field3c80=s.field3c24;
  }
  s.field3c24=left(actor)?s.field3c80:s.field3c84;reset(s.field3c24);
  format.call(world,path,'%s%s\\Sounds_%s.txt',prefix,name,name);use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,path);
  format.call(world,path,'%s%s\\BEvent_%s.txt',prefix,name,name);const member=s.field364c,views=createNativeHeapRecordViews(f.heap,actor);use('loadNativeStarterToyBanner',(a,m,t,p,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,out),actor,member,member.field0,path,views.record(0x3650,12));
  data(actor).setFloat64(0x3c78,chance(actor,50)?NATIVE_TORTOISE_ANGLES.left:NATIVE_TORTOISE_ANGLES.right,true);s.flag3669=0;
 });}
 // A directional film can change while held/dropped without queuing a frame.
 // Step then returns false: the original leaves the old bounds and pixels.
 // Reconcile the incoming frame around the same center and dirty both bounds;
 // the normal Reset(0)/Step sequence retains its animation timing and center.
 function selectDirection(actor){
  const s=actor.execution,film=left(actor)?s.field3c80:s.field3c84;
  if(s.field3c24===film)return;
  s.field3c24=film;
  const bounds=v(actor,0x28),next=createNativeFilmstripFrames(world).rectangle(film,{},film.field112),half=(a,b)=>Math.trunc(((a+b)|0)/2);
  const dx=(half(bounds.field0,bounds.field8)-half(next.field0,next.field8))|0,dy=(half(bounds.field4,bounds.fieldc)-half(next.field4,next.fieldc))|0;
  next.field0=(next.field0+dx)|0;next.field8=(next.field8+dx)|0;next.field4=(next.field4+dy)|0;next.fieldc=(next.fieldc+dy)|0;
  v(actor,0x2c,next);
 }
 function changeDirection(actor){selectDirection(actor);reset(actor.execution.field3c24);}
 function hide(actor,resetFilm=null){const s=actor.execution;s.field3c68=40+rand()%40;v(actor,0x280,0);const film=s.field3c24;s.field3c6c=0;(resetFilm??captureReset())(film,0);push(s.field3c24,'In');}
 function changeState(actor){return frame(actor,32,f=>{const s=actor.execution,r=v(actor,0x28),x=r.field0,y=r.field4,right=r.field8,bottom=r.fieldc;f.views.record(28,4).field0=bottom;const shell=call('getShlGlobals'),l=shell.field2ac.left,top=shell.field2b0,end=shell.field2b4,down=shell.field2b8;f.views.record(4,4).field0=top;
  if(!(x<end&&y<down&&right>l&&bottom>top)){if(y>down)v(actor,0x6c,1);else data(actor).setFloat64(0x3c78,left(actor)?NATIVE_TORTOISE_ANGLES.right:NATIVE_TORTOISE_ANGLES.left,true);}
  selectDirection(actor);const resetFilm=captureReset();resetFilm(s.field3c24,0);
  switch(s.field3c6c){
   case 0:if(s.field3c68<0&&nil(v(actor,0x21c))){push(s.field3c24,'Out');s.field3c6c=5;}else s.field3c68=(s.field3c68-1)|0;break;
   case 1:push(s.field3c24,'Walk');s.field3c6c=2;break;
   case 2:if(chance(actor,20)){push(s.field3c24,'WalkToStand');s.field3c6c=4;}else if(chance(actor,10))hide(actor,resetFilm);else push(s.field3c24,'Walk');break;
   case 3:if(chance(actor,5))push(s.field3c24,'Look');else if(chance(actor,3)){push(s.field3c24,'ToWalk');s.field3c6c=1;}else if(chance(actor,3))hide(actor,resetFilm);else push(s.field3c24,'Stand');break;
   case 4:push(s.field3c24,'Stand');s.field3c6c=5;break;
   case 5:if(chance(actor,30)){push(s.field3c24,'Look');s.field3c6c=3;}else if(chance(actor,30)){push(s.field3c24,'ToWalk');s.field3c6c=1;}else if(chance(actor,10))hide(actor,resetFilm);else push(s.field3c24,'Stand');break;
   case 6:{const speed=data(actor).getFloat64(0x3bd0,true);if((speed===0||Number.isNaN(speed))&&s.field3c10===1){s.field3c6c=0;s.flag3669=0;}break;}
  }
 });}
 function target(actor,slot){const table=actor.execution.field0;if(isNativeFrameRectangleTable(table)){if(slot===0x10)return createNativeGoalTargetTypes(world).invoke(actor,table,slot);if(slot===0x28)return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16);}return virtual(actor,table,slot);}
 function* runUpdateTask(actor,runAlpo){const f=automatic(actor,32),s=nativeDesertTortoiseView(actor).execution;for(const n of[4,16,20,24])f.views.pointers.add(n);const list=f.views.record(4,12),predicate=f.views.record(16,16),output=createNativeWorldFrameOutput(world);list.field0=null;list.field4=0;list.field8=0;let vectorLive=false,predicateLive=false;
  try{list.field0=call('allocateNativePetConstruction',0);vectorLive=true;yield*resolveNativeTaskResultTask(runAlpo(actor));output.constructPredicate(predicate,0);predicateLive=true;
   const adapter=new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return output.invokePredicate;const x=Reflect.get(o,k,o);return typeof x==='function'?x.bind(world):x;}});createNativeSceneCandidateQuery(adapter).query(world.global66a810.field4.fieldc,list,predicate,0);predicateLive=false;output.destroyPredicate(predicate);
   let touched=false;for(let i=0;i<list.field4;i++){let row=f.heap.readPointer(list.field0,i*4);if(Number(target(row,0x10))&255){const selectedRows=list.field0,mine=v(actor,0x28);row=f.heap.readPointer(selectedRows,i*4);const other=target(row,0x28);if(other.field0<mine.field8&&other.field4<mine.fieldc&&other.field8>mine.field0&&other.fieldc>mine.field4){touched=true;break;}}}
   if(touched){if(s.field3c6c!==0)hide(actor);}else{const shell=call('getShlGlobals'),r=v(actor,0x28),x=shell.field2f8;const inside=x>=r.field0&&x<r.field8&&shell.field2fc>=r.field4&&shell.field2fc<r.fieldc;
    if(inside&&(Number(use('wasNativeTortoiseClicked',a=>createNativeToyGenieLamp(world,dispatch).wasClicked(a),actor))&255)){if(s.field3c6c!==0)hide(actor);}
    else{const q=s.field3c24.field114;if(q.field90<=q.field98)changeState(actor);}
   }
   if(s.field3c6c===2){v(actor,0x280,1);const heading=angle(actor),directionTable=s.field0;virtual(actor,directionTable,0x288,heading);const moveAngle=data(actor).getFloat64(0x3bd8,true),moveTable=s.field0,speed=data(actor).getFloat64(0x3bd0,true);virtual(actor,moveTable,0x2c8,speed,moveAngle);}
   v(actor,0x1f8);vectorLive=false;if(!nil(list.field0))call('freeNativePetConstruction',list.field0);f.release();
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(predicateLive)output.destroyPredicate(predicate);if(vectorLive&&!nil(list.field0)){call('freeNativePetConstruction',list.field0);list.field0=null;}f.release();}throw e;}
 }
 function grabbed(actor,name){const s=actor.execution;s.flag3669=1;createNativeToyPickup(world,dispatch).pickup(actor,name);s.field3c6c=7;}
 function dropped(actor,droppedName,restingName){actor.execution.field3c6c=6;return createNativeToyPickup(world,dispatch).release(actor,droppedName,restingName);}
 // Wild West keeps a borrowed raw pointer, not a reference link. The turtle
 // may retire before KillTemp (including after moving to another Host). Clear
 // only slots naming this live allocation, before its destructor frees it.
 function forgetRoomReference(actor){
  const manager=world.global66a810;if(!manager||!manager.field38)return;
  const heap=nativeRuntimeMemoryFor(actor),token=heap.token(actor),areas=nativeOberonSceneReferences(manager.field34);
  for(let i=0;i<manager.field38;i++){
   const area=areas[i].fieldc;if(nil(area)||!isNativeWildWestAreaTable(area.field0))continue;
   const raw=heap.bytes(area,0xc98,4);
   if(new DataView(raw.buffer,raw.byteOffset,4).getUint32(0,true)===token)area.fieldc98=null;
  }
 }
 function destroy(actor,tables,base){return frame(actor,4,f=>{forgetRoomReference(actor);f.heap.writePointer(f.raw,0,actor);const s=actor.execution,vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;s.field3c24=null;
  try{for(const field of['field3c80','field3c84']){const film=s[field];if(!nil(film)){use('destroyNativeTortoiseFilm',(a,_t)=>createNativeTextureBitmap(world).destroy(a,1),film,film.field0,1);s[field]=null;}}}catch(e){if(Number.isInteger(e?.nativeCode))base(actor,true);throw e;}base(actor,true);
 });}
 return{tail,properties,resources,changeDirection,changeState,hide,grabbed,dropped,destroy,runUpdateTask,runUpdate:(...a)=>runNativeSynchronousTask(runUpdateTask(...a))};
}
