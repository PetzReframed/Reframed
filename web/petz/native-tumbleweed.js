import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {isNativeWildWestAreaTable} from './native-wild-west-area-construction.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeResourceLibrary} from './native-resource-library.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {resolveNativeTaskResultTask,runNativeSynchronousTask} from './native-runtime-continuation.js';

export const NATIVE_TUMBLEWEED_SHA256='684625eb16019b5a2a588a9c74b188099ce2b3ae296d81f2e431fcd3ce913066';
const films=new WeakMap(),projected=new WeakSet();
export function nativeTumbleweedFilmTables(module){if(module?.container!=='Toyz/Tumbleweedz.toy'||module.sha256!==NATIVE_TUMBLEWEED_SHA256)throw Error('Native Tumbleweed requires original module.');if(!films.has(module)){const t=rva=>Object.freeze({module,rva});films.set(module,Object.freeze({root:t(0x37f4),member:t(0x37d0)}));}return films.get(module);}
export const isNativeTumbleweedFilmTable=t=>!!t?.module&&films.get(t.module)?.root===t;
export function nativeTumbleweedView(actor){if(projected.has(actor))return actor;const heap=nativeRuntimeMemoryFor(actor),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.length),s=actor.execution;Object.defineProperty(s,'field3c68',{configurable:true,get:()=>data.getInt32(0x3c68,true),set:n=>data.setInt32(0x3c68,n,true)});Object.defineProperty(s,'flag3c6c',{configurable:true,get:()=>data.getUint8(0x3c6c),set:n=>data.setUint8(0x3c6c,n)});projected.add(actor);return actor;}

// Sprite_Ball_T2 is a direct ToySprite subclass. Its Host1650 first runs the
// ordinary Alpo update, then performs its own rolling cycle and offscreen exit.
export function createNativeTumbleweed(world,dispatch){
 const fail=n=>{throw Error(`Native Tumbleweed requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const value=world[n].call(world,...args);if(value?.then)fail(`synchronous ${n}`);return value;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const virtual=(a,t,slot,...args)=>{if(typeof dispatch!=='function')fail('native virtual dispatch');return dispatch(a,t,slot,...args);},v=(a,slot,...args)=>virtual(a,a.execution.field0,slot,...args);
 const random=fn=>{const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n>>2;};
 const rand=()=>{if(typeof world.nextRandom!=='function')fail('nextRandom');return random(world.nextRandom);};
 const playback=createNativeFilmstripPlayback(world),push=(film,name)=>use('selectNativeTumbleweedGroup',(f,n)=>playback.selectNamed(f,n),film,name);
 function automatic(actor,n){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeTumbleweedStackBytes',actor,n);if(!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic bytes');const raw=heap.registerStackStorage(bytes);return{heap,raw,bytes,views:createNativeHeapRecordViews(heap,raw),release:()=>heap.releaseStackStorage(raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 const number=(actor,offset)=>{const b=nativeRuntimeMemoryFor(actor).bytes(actor,offset,8);return new DataView(b.buffer,b.byteOffset,8).getFloat64(0,true);};
 function tail(actor){nativeTumbleweedView(actor);for(const o of[0x365d,0x365c,0x365e,0x3660,0x3663,0x366a])actor.execution['flag'+o.toString(16)]=0;return actor;}
 function properties(actor,first){const s=nativeTumbleweedView(actor).execution,fn=world.nextRandom;if(typeof fn!=='function')fail('nextRandom');if(Number(first)&255){for(const[i,n]of[[2,73],[6,9],[7,12],[8,100]])v(actor,0x190,i,n);let t=s.field0;virtual(actor,t,0x190,9,15+random(fn)%11);v(actor,0x190,10,20);for(const[i,min]of[[26,15],[27,90]]){t=s.field0;virtual(actor,t,0x190,i,min+random(fn)%11);}}s.field3c68=random(fn)%2;s.flag3c6c=1;}
 function resources(actor,module=actor.execution.field0.module){return frame(actor,0x204,f=>{
  const s=actor.execution,library=s.field4,handles=nil(library)?world.global663324:createNativeResourceLibrary(world).handles(library),modules=nativeRuntimeMemoryFor(handles)?.pointerWords(handles)??handles;if(!modules)fail('resource library modules');
  const name=f.bytes.subarray(4,260),path=f.bytes.subarray(260,516);use('loadNativeStarterToyString',(m,id,out,n)=>createNativeLoadStringA(world).loadStringA(m,id,out,n),modules[0],1002,name,256);
  const format=world.sprintf;if(typeof format!=='function')fail('sprintf');format.call(world,path,'%s%s\\%s.spr','\\Art\\Sprites\\Toyz\\',name,name);
  const raw=call('allocateNativePetConstruction',0x150);f.heap.writePointer(f.raw,0,raw);let film=null;
  if(!nil(raw)){try{film=use('constructNativePetz5Filmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),raw,s.field4);const t=nativeTumbleweedFilmTables(module);film.field0=t.root;film.field8=t.member;}catch(e){if(Number.isInteger(e?.nativeCode))call('freeNativePetConstruction',raw);throw e;}}
  s.field3c24=film;use('loadNativePetz5Filmstrip',(a,p)=>createNativeFilmstripLoading(world).load(a,p),film,path);s.field3c24.field112=0;
  s.field3b6c=-50000;format.call(world,path,'%s%s\\Sounds_%s.txt','\\Art\\Sprites\\Toyz\\',name,name);use('loadNativeStarterToySounds',(a,p)=>createNativeSoundStartup(a,world).load(p),actor,path);
  format.call(world,path,'%s%s\\BEvent_%s.txt','\\Art\\Sprites\\Toyz\\',name,name);const member=s.field364c,views=createNativeHeapRecordViews(f.heap,actor);use('loadNativeStarterToyBanner',(a,m,t,p,out)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,out),actor,member,member.field0,path,views.record(0x3650,12));
 });}
 function startRolling(actor){return frame(actor,24,f=>{const s=nativeTumbleweedView(actor).execution,table=s.field0;s.flag3669=0;
  if(Number(virtual(actor,table,0x2b8,50))&255){s.field3c68=1;push(s.field3c24,'RollingLeft');v(actor,0x288,Math.PI);}else{s.field3c68=0;push(s.field3c24,'RollingRight');v(actor,0x288,0);}
  const fn=world.nextRandom;if(typeof fn!=='function')fail('nextRandom');let t=s.field0;const speed=12+random(fn)%8;f.views.record(0,4).field0=speed;virtual(actor,t,0x280,speed);
  t=s.field0;virtual(actor,t,0x2a4,f.views.record(4,20),random(fn)%5,0,100,0,0);
  if(Number(v(actor,0x2b8,20))&255){t=s.field0;virtual(actor,t,0x2a4,f.views.record(4,20),5+random(fn)%2,0,100,0,0);}
 });}
 function* runUpdateTask(actor,runAlpo){const f=automatic(actor,20),s=nativeTumbleweedView(actor).execution;try{
  if(!nil(v(actor,0x21c)))s.flag3669=1;yield*resolveNativeTaskResultTask(runAlpo(actor));
  if(s.flag3669){const q=s.field3c24.field114;if(q.field90<=q.field98&&(Number(v(actor,0x2b8,1))&255)){const speed=number(actor,0x3bd0);if(speed===0||Number.isNaN(speed))startRolling(actor);}}
  else{const angle=number(actor,0x3bd8),motionTable=s.field0,speed=number(actor,0x3bd0);virtual(actor,motionTable,0x2c8,speed,angle);const q=s.field3c24.field114;if(q.field90<=q.field98){const shell=call('getShlGlobals'),rect=v(actor,0x28),intersects=rect.field0<shell.field2b4&&rect.field4<shell.field2b8&&rect.field8>shell.field2ac.left&&rect.fieldc>shell.field2b0;
    if(intersects){if(Number(v(actor,0x2b8,50))&255){const table=s.field0;virtual(actor,table,0x2a4,f.views.record(0,20),rand()%5,0,100,0,0);push(s.field3c24,s.field3c68===0?'RollingRight':'RollingLeft');}else s.flag3669=1;}
    else{s.flag3669=1;if(Number(v(actor,0x2b8,20))&255)v(actor,0x6c,1);}
  }}v(actor,0x1f8);f.release();
 }catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function foley(actor,event,flavor){return frame(actor,20,f=>{if(event!==0&&event!==1&&event!==4)return createNativeAlpoEventSound(world,dispatch).handle(actor,event,flavor);const table=actor.execution.field0;virtual(actor,table,0x2a4,f.views.record(0,20),rand()%3,0,100,0,0);});}
 function destroy(actor,base){return frame(actor,4,f=>{
  // Wild West keeps a raw +c9c pointer after an offscreen weed retires. Bring
  // reads that slot to replace a live weed; clear only this exact owner before
  // freeing it, including after it moved away or another weed replaced it.
  const manager=world.global66a810;
  if(manager?.field38){
   const token=f.heap.token(actor),areas=nativeOberonSceneReferences(manager.field34);
   for(let i=0;i<manager.field38;i++){
    const area=areas[i].fieldc;if(nil(area)||!isNativeWildWestAreaTable(area.field0))continue;
    const bytes=f.heap.bytes(area,0xc9c,4);
    if(new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true)===token)area.fieldc9c=null;
   }
  }
  f.heap.writePointer(f.raw,0,actor);return base(actor,true);
 });}
 return{tail,properties,resources,startRolling,foley,destroy,runUpdateTask,runUpdate:(...args)=>runNativeSynchronousTask(runUpdateTask(...args))};
}
