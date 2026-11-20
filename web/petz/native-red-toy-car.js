import {nativePersistentRetirement} from './native-persistent-retirement.js';
import {nativeSavedToyReadIdentity} from './native-saved-toy-read-identity.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeOptionWriting} from './native-option-writing.js';
import {createNativeCaseOptions} from './native-case-options.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeAlpoPhysics} from './native-alpo-physics.js';
import {createNativeAlpoPhysicsArea} from './native-alpo-physics-area.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';

export const NATIVE_RED_TOY_CAR=Object.freeze({container:'Toyz/Red Toy Car.toy',sha256:'cdaca94d8bccde4f2055711ab482f49fef064986ba6498aec8a0c60fa7f5da5e',size:0x3cbc,root:0x54f8,host:0x54c4,member:0x54b4,head:0x54a4,headOffset:0x3cb0,vb:0x5800,hostvb:0x57f8,aux:0x5860});
export const NATIVE_RED_CAR_GROUPS=Object.freeze(Object.fromEntries(['Grabbed','Dropped','Resting','Driving','Beeping'].map(p=>[p.toLowerCase(),Object.freeze(['SE','SW','NW','NE'].map(d=>p+d))])));
const projected=new WeakSet();
export function nativeRedToyCarView(raw){const h=nativeRuntimeMemoryFor(raw),owner=h.owner(raw),actor=createNativeActorStorage(h,owner,'alpo');if(projected.has(actor))return actor;if(owner instanceof Uint8Array&&!owner.execution)for(const key of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,key,Object.getOwnPropertyDescriptor(actor,key));const b=h.bytes(actor),d=new DataView(b.buffer,b.byteOffset,b.length),v=createNativeHeapRecordViews(h,actor),s=actor.execution;
 for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74,0x3c7c,0x3c80,0x3c88,0x3c8c,0x3c90,0x3c98,0x3ca8])Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>d.getInt32(o,true),set:n=>d.setInt32(o,n,true)});
 for(const o of[0x3c84,0x3c94,0x3c9c,0x3ca6,0x3cac,0x3cad])Object.defineProperty(s,'flag'+o.toString(16),{configurable:true,get:()=>d.getUint8(o),set:n=>d.setUint8(o,n)});
 for(const o of[0x3c9e,0x3ca0,0x3ca2,0x3ca4])Object.defineProperty(s,'field'+o.toString(16),{configurable:true,get:()=>d.getUint16(o,true),set:n=>d.setUint16(o,n,true)});
 v.pointers.add(0x3c78);Object.defineProperty(s,'field3c78',{configurable:true,get:()=>h.readPointer(actor,0x3c78),set:p=>h.writePointer(actor,0x3c78,p)});projected.add(actor);return actor;
}
export function createNativeRedToyCar(world,dispatch){
 const fail=n=>{throw Error(`Native Red Toy Car requires ${n}.`);},nil=x=>x===null||x===0,low=x=>Number(x)&255;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n].call(world,...a);if(r?.then)fail(`synchronous ${n}`);return r;},use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const at=(a,t,slot,...args)=>{if(typeof dispatch!=='function')fail('native virtual dispatch');return dispatch(a,t,slot,...args);},v=(a,slot,...args)=>at(a,a.execution.field0,slot,...args);
 const random=fn=>{if(typeof fn!=='function')fail('nextRandom');const n=fn.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('raw CRT rand');return n>>2;};
 function automatic(actor,n){const h=nativeRuntimeMemoryFor(actor),b=call('getNativeRedToyCarStackBytes',actor,n);if(!(b instanceof Uint8Array)||b.length!==n)fail('exact automatic bytes');const raw=h.registerStackStorage(b);return{h,raw,b,views:createNativeHeapRecordViews(h,raw),release:()=>h.releaseStackStorage(raw)};}
 function frame(actor,n,body){const f=automatic(actor,n);try{const r=body(f);f.release();return r;}catch(e){if(Number.isInteger(e?.nativeCode))f.release();throw e;}}
 function withConstructionFrame(raw,body){const actor=nativeRedToyCarView(raw);return frame(actor,8,f=>{f.views.record(0,4).field0=0;f.h.writePointer(f.raw,4,actor);return body(()=>{f.views.record(0,4).field0=1;});});}
 function beforePublish(actor){const s=nativeRedToyCarView(actor).execution;s.field3c78=null;s.field3c7c=0;s.field3c80=0;s.field3c78=call('allocateNativePetConstruction',0);}
 function tail(actor){const s=nativeRedToyCarView(actor).execution;s.field3c68=1;const rand=world.nextRandom;for(const o of['365d','365c','365e','3660'])s['flag'+o]=1;s.flag3663=0;s.field3c6c=-1;s.field3c70=-1;const beep=random(rand);s.field3c88=0;s.flag3c84=1;s.field3c8c=0;s.field3c90=0;s.flag3c94=0;s.field3c98=0;s.flag3ca6=0;s.field3ca8=0;s.field3c74=beep%12;const choice=random(rand);s.flag3cad=0;s.flag3cac=+(choice%100<25);return actor;}
 function properties(actor,first){return frame(actor,256,f=>{const s=nativeRedToyCarView(actor).execution;if(low(first)){for(const[i,n]of[[2,0],[6,2],[7,8]])v(actor,0x190,i,n);const rand=world.nextRandom;for(const[i,base,mod]of[[8,35,11],[9,35,11],[10,30,5],[26,25,11],[32,75,11]]){const table=s.field0;at(actor,table,0x190,i,base+random(rand)%mod);}for(const[i,n]of[[25,60],[35,100],[36,60]])v(actor,0x190,i,n);}else{
   // Original1300 writes the name+ID key, but14e0 reads only ID. Prefer the
   // actual writer key and retain compatibility with an existing ID-only key.
   const saved=nativeSavedToyReadIdentity(actor),id=saved?.id??((s.field3694<<16)>>16),read=world.readNativeRedCarOption??((...a)=>createNativeOptionStorage(world).read(...a));call('sprintf',f.b,"%s %d's Beep",saved?Uint8Array.from(saved.name+'\0',c=>c.charCodeAt(0)):f.h.bytes(actor,0x3696),id);if(!read.call(world,world.global6658d0,f.b,f.h.bytes(actor,0x3c74,4),4,3,0)){call('sprintf',f.b,"%d's Beep",id);read.call(world,world.global6658d0,f.b,f.h.bytes(actor,0x3c74,4),4,3,0);}}
  const find=world.findNativeRedCarComment??createNativeFilmstripFrames(world).find;for(let i=0;i<4;i++)s['field'+(0x3c9e+i*2).toString(16)]=(find.call(world,s.field3c24,NATIVE_RED_CAR_GROUPS.beeping[i])+1)&65535;
 });}
 function clearGoals(actor){const s=nativeRedToyCarView(actor).execution,p=s.field3c78;if(!nil(p)){call('freeNativePetConstruction',p);s.field3c78=null;}}
 function saveBeep(actor,key){const s=actor.execution,get=world.getShlGlobals;if(typeof get!=='function')fail('getShlGlobals');const shell=()=>get.call(world);if(nil(shell())||!shell().flag2c||(!nil(shell())&&!shell().field30)||call('getNativeShellGlobalStorage').global668a84.flag10||!low(v(actor,0x178))||(s.field39a8&0x200))return;
  const h=nativeRuntimeMemoryFor(actor),id=(s.field3694<<16)>>16;call('sprintf',key,"%s %d's Beep",h.bytes(actor,0x3696),id);if(shell().flag2d||nativePersistentRetirement(actor))use('writeNativeRedCarOption',(...a)=>createNativeOptionWriting(world).write(...a),world.global6658d0,key,h.bytes(actor,0x3c74,4),4,3);else use('removeNativeRedCarOption',(...a)=>createNativeCaseOptions(world).removeOption(...a),world.global6658d0,key);
 }
 function destroy(actor,tables,base){return frame(actor,260,f=>{actor=nativeRedToyCarView(actor);f.h.writePointer(f.raw,0,actor);const s=actor.execution,vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;let vectorLive=true;try{saveBeep(actor,f.h.bytes(f.raw,4,256));vectorLive=false;clearGoals(actor);}catch(e){if(Number.isInteger(e?.nativeCode)){if(vectorLive)clearGoals(actor);base(actor,true);}throw e;}base(actor,true);});}
 function fixAlignment(actor){const s=nativeRedToyCarView(actor).execution;if(s.flag3c9c){s.flag3c9c=0;use('resetNativeRedCarFilm',(f,n)=>createNativeFilmstripPlayback(world).reset(f,n),s.field3c24,0);}}
 // Area +c4 is the average horizon 4afe60; the base is AlpoSprite::DoPhysics 4a9400 (Area +a4).
 function physics(actor,base){return frame(actor,24,f=>{const s=nativeRedToyCarView(actor).execution,shell=call('getShlGlobals'),left=shell.field2ac.left,right=shell.field2b4,bottom=shell.field2b8;f.views.record(16,4).field0=right;f.views.record(20,4).field0=bottom;const table=s.field0,area=world.global66a810.field4.fieldc,areaTable=area.field0,point=at(actor,table,0x34,f.views.record(0,8)),floor=use('invokeNativeRedCarAreaVirtual',(a,t,n,...args)=>createNativeAlpoPhysicsArea(world,dispatch).invoke(a,t,n,...args),area,areaTable,0xc4,point),data=()=>{const b=f.h.bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd0,true);};
  if(low(v(actor,0x1d4))){const t=s.field0;s.flag3cad=0;const p=at(actor,t,0x34,f.views.record(0,8));if(p.field0<left||p.field0>=f.views.record(16,4).field0||p.field4<floor||p.field4>=f.views.record(20,4).field0||data()>0)s.flag3cad=1;}if(s.flag3cad){const speed=data();if((speed===0||Number.isNaN(speed))&&v(actor,0x28).fieldc>floor)s.flag3cad=0;if(s.flag3cad){if(base)base(actor);else use('runNativeRedCarBasePhysics',a=>createNativeAlpoPhysics(world).run(a,0),actor);}}
 });}
 function grabbed(actor){const s=nativeRedToyCarView(actor).execution;use('pickupNativeRedCar',(a,n)=>createNativeToyPickup(world,dispatch).pickup(a,n),actor,NATIVE_RED_CAR_GROUPS.grabbed[s.field3c68]);s.field3c7c=0;s.field3c88=0;s.field3c70=-1;s.field3c8c=0;s.flag3c84=1;}
 function removed(actor,host){const s=nativeRedToyCarView(actor).execution,name=NATIVE_RED_CAR_GROUPS.grabbed[s.field3c68];return use('removeNativeRedCarFromHost',(a,h,x,y)=>createNativeToySceneMembership(world).removed(a,h,x,y),actor,host,name,name);}
 function holdPoint(actor,out){const s=actor.execution;let controller=s.field3320;if(!nil(controller)&&low(v(controller,0x10))){controller=s.field3320;const t=controller.execution.field0,action=controller.execution.field3310;if(action===at(controller,t,0xe8,3)){const r=v(actor,0x28),left=r.field0,right=r.field8,top=r.field4;out.field0=Math.trunc(((left+right)|0)/2);out.field4=Math.trunc(((top+top+60)|0)/2);return out;}}return use('getNativeRedCarBaseHoldPoint',(a,o)=>createNativeLightFrameHost(world).invoke(a,a.execution.field0,0x3c,o),actor,out);}
 function foley(actor,event,flavor){return frame(actor,60,f=>{if(event!==0&&event!==1&&event!==4)return use('playNativeRedCarBaseFoley',(a,e,n)=>createNativeAlpoEventSound(world,dispatch).handle(a,e,n),actor,event,flavor);if(event===1)v(actor,0x2ac);const table=actor.execution.field0,n=random(world.nextRandom),index=event===4?n%3+10:event===1?n%5+5:n%5,offset=event===4?0:event===1?20:40;return at(actor,table,0x2a4,f.views.record(offset,20),index,0,100,0,0);});}
 return{automatic,frame,withConstructionFrame,beforePublish,tail,properties,clearGoals,saveBeep,destroy,fixAlignment,physics,grabbed,removed,holdPoint,foley,getSpeed:()=>10};
}
