import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyTables,nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';

export const NATIVE_CATNIP_PLANT_SHA256='7d12c5cace0f6556ce5770e81b40b6e4ad8a1208626b713b45217cdd834ee369';
export const NATIVE_CATNIP_PLANT_SLOTS=Object.freeze([0x200,0x258,0x2a8,0x2cc,0x2e4]);
export const isNativeCatnipPlantTable=t=>t?.module?.container==='Toyz/Catnip Plant.toy'&&t.module.sha256===NATIVE_CATNIP_PLANT_SHA256&&nativeFamilyRoomToyKind(t)==='bowl';
const nil=x=>x===null||x===0,away=Object.freeze('ABCDEF'.split('').map(c=>'Away'+c));
const base=Object.freeze([0x5ac7a8,0x5ac774,0x5ac764,0x5ac754].map(address=>Object.freeze({address})));

// Original Sprite_Bowl_N1: five module overrides over Sprite_Bowl4947f0.
// Its persistent regrowth flag and ten-unit bites are assigned even on restore.
export function createNativeCatnipPlant(world,dispatch){
 const fail=n=>{throw Error(`Native Catnip Plant requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const use=(n,f,...a)=>world[n]===undefined?f(...a):call(n,...a);
 const invoke=(...a)=>(dispatch??createNativeToyUpdateVirtuals(world))(...a),v=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function frame(owner,n,body){const h=nativeRuntimeMemoryFor(owner),bytes=call('getNativeCatnipPlantStackBytes',owner,n);if(!h||!(bytes instanceof Uint8Array)||bytes.length!==n)fail('exact automatic storage');const raw=h.registerStackStorage(bytes);try{const r=body(h,raw,createNativeHeapRecordViews(h,raw));h.releaseStackStorage(raw);return r;}catch(e){if(Number.isInteger(e?.nativeCode))h.releaseStackStorage(raw);throw e;}}
 function construct(raw,module){
  const heap=nativeRuntimeMemoryFor(raw),owner=heap.owner(raw),actor=createNativeActorStorage(heap,owner,'alpo'),s=actor.execution,t=nativeFamilyRoomToyTables(module);
  if(!isNativeCatnipPlantTable(t.root)||heap.bytes(actor).length!==0x3c94)fail('canonical original allocation');
  if(owner instanceof Uint8Array&&!owner.execution)for(const k of['execution','fudgers','stackReset','field130'])Object.defineProperty(owner,k,Object.getOwnPropertyDescriptor(actor,k));
  const views=createNativeHeapRecordViews(heap,owner),tail=views.record(0x3c60,0x28),head=views.record(0x3c88,12);
  for(const o of[0x3c60,0x3c88,0x3c8c,0x3c90])views.pointers.add(o);
  for(let o=0;o<0x28;o+=4)Object.defineProperty(s,'field'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['field'+o.toString(16)],set:x=>{tail['field'+o.toString(16)]=x;}});
  for(const o of[0x14,0x24])Object.defineProperty(s,'flag'+(0x3c60+o).toString(16),{configurable:true,get:()=>tail['flag'+o.toString(16)],set:x=>{tail['flag'+o.toString(16)]=x;}});
  Object.defineProperty(s,'field3c88',{configurable:true,value:head});s.field130=t.vb;s.field3434=t.hostVb;head.field0=Object.freeze({address:0x5a76d0});head.field8=head;head.field4=head;
  // GetSprite1470 builds the head before the base ctor's eight-byte scope.
  frame(actor,8,(h,stack,vs)=>{vs.record(0,4).field0=0;h.writePointer(stack,4,actor);createNativeFamilyRoomToyConstruction(world).constructBase(actor,0);const vb=s.field130;s.field0=base[0];s.field3430.field0=base[1];s.field364c.field0=base[2];s['field'+((vb.field4+0x130)|0).toString(16)].field0=base[3];createNativeSpriteBowl(world).construct(actor);});
  const vb=s.field130;s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s['field'+((vb.field4+0x130)|0).toString(16)].field0=t.head;return actor;
 }
 const factoryFrame=(owner,body)=>frame(owner,4,(_h,_raw,views)=>{views.record(0,4).field0=0;return body();});
 //1110 retains the imported RNG and captures each virtual table before rand.
 function properties(actor,first){const s=actor.execution;if(Number(first)&255){
  for(const[i,value]of[[2,5],[6,3],[7,6]])v(actor,0x190,i,value);
  const random=world.nextRandom;if(typeof random!=='function')fail('nextRandom');
  for(const[i,offset,mod]of[[8,75,11],[9,55,11],[10,26,5],[11,75,11],[12,75,11],[15,90,11]]){const table=s.field0,n=random.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('CRT rand');invoke(actor,table,0x190,i,offset+(n>>2)%mod);}
 }s.field3c68=5;s.flag3c74=1;s.field3c80=10;}
 //1220:48 automatic bytes remain live even through inherited Foley calls.
 function foley(actor,event,flavor){return frame(actor,48,(_h,_raw,views)=>{
  if(event===5)return v(actor,0x2a4,views.record(8,20),2,0,100,0,0);
  const sounds=createNativeAlpoEventSound(world,invoke);
  if(event!==1&&event!==4)return use('playNativeCatnipBaseFoley',(a,e,f)=>sounds.handle(a,e,f),actor,event,flavor);
  v(actor,0x2ac);const area=world.global66a820,table=area.field0,point=v(actor,0x34,views.record(0,8));
  const type=use('invokeNativeCatnipAreaVirtual',(a,t,slot,p)=>sounds.areaVirtual(a,t,slot,p),area,table,0xb8,point);
  if(type===3||v(actor,0x27c)>10)return v(actor,0x2a4,views.record(28,20),0,0,100,0,0);
 });}
 //12e0: the 24-byte frame contains a POINT and copied RECT. Angle arithmetic
 // uses signed DWORD wrapping before the division, including INT_MIN.
 function eatOffset(actor,out,angle){return frame(actor,24,(_h,_raw,views)=>{angle|=0;const absolute=(angle<0?-angle:angle)|0,folded=absolute<=64?angle:((angle>64?128:-128)-angle)|0,x=-Math.trunc(folded/4)|0;
  v(actor,0x34,views.record(0,8));const r=v(actor,0x28),rect=views.record(8,16);rect.field0=r.field0;const top=r.field4;rect.field8=r.field8;const y=views.record(0,8).field4,bottom=r.fieldc,delta=(top-y+5)|0;rect.fieldc=bottom;out.field0=x;out.field4=delta;return out;
 });}
 function awayFrame(actor,offset,rect,point){const s=actor.execution,table=s.field0,name=away[s.field3c70];if(name===undefined)fail('bounded original Away row');const index=use('findNativeCatnipFrame',(f,n)=>createNativeFilmstripFrames(world).find(f,n),s.field3c60,name);return invoke(actor,table,0x2d0,(index+(offset|0))|0,rect,point);}
 //13b0: base Bowl removal first; a held plant taken from the Case plays1.
 function removed(actor,scene,first,second){return frame(actor,20,(_h,_raw,views)=>{
  use('removeNativeCatnipBase',(a,h)=>createNativeSpriteBowl(world,invoke).removed(a,h),actor,scene,first,second);
  if(nil(actor.execution.field3c38))return;
  for(const o of[0,4,8,12])views.pointers.add(o);
  const ref=use('getPetStartupCaseReference',out=>createNativePetStartupWorldReferences(world).caseReference(out),views.record(0,20)),target=ref.fieldc,match=scene===(nil(target)?null:target.execution.field3430),next=ref.field4;
  if(next!==ref){next.field8=ref.field8;ref.field8.field4=next;}
  if(match)return v(actor,0x2a4,views.record(0,20),1,0,100,0,0);
 });}
 function invokeSlot(actor,slot,...args){const method={0x200:removed,0x258:eatOffset,0x2a8:foley,0x2cc:awayFrame,0x2e4:properties}[slot];if(!method)fail('recovered module slot');return method(actor,...args);}
 return{construct,factoryFrame,properties,foley,eatOffset,awayFrame,removed,invoke:invokeSlot};
}
