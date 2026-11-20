import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
const table=address=>Object.freeze({address});
const make=(root,host,member,head,vb,hostVb,offset)=>Object.freeze({root:table(root),host:table(host),member:table(member),head:table(head),vb:Object.freeze({address:vb,field0:-0x130,field4:offset-0x130}),hostVb:Object.freeze({address:hostVb,field0:-4,field4:offset-0x3434}),offset});
export const NATIVE_WEATHER_SPRITE_TABLES=Object.freeze({snow:make(0x5bd990,0x5bd95c,0x5bd94c,0x5bd93c,0x5bdc84,0x5bdc7c,0x3c88),rain:make(0x5bd63c,0x5bd608,0x5bd5f8,0x5bd5e8,0x5bd930,0x5bd928,0x3c90)});
// The first key, in definition order, whose root is this table; no allocation per query.
export const nativeWeatherSpriteKind=root=>NATIVE_WEATHER_SPRITE_TABLES.snow.root===root?'snow':NATIVE_WEATHER_SPRITE_TABLES.rain.root===root?'rain':null;
// WeatherMaker base4f0960 then SnowMaker4f11b0/RainMaker4f0c30.
export function createNativeWeatherSpriteConstruction(world){
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native weather sprite requires ${n}.`);return world[n](...args);};
 function construct(raw,kind,flag=1){
  const t=NATIVE_WEATHER_SPRITE_TABLES[kind],heap=nativeRuntimeMemoryFor(raw);if(!t||!heap||heap.bytes(raw).length!==t.offset+12)throw Error('Native weather sprite requires exact shared allocation.');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0x3c60,t.offset,t.offset+4,t.offset+8])v.pointers.add(offset);
  const tail=v.record(0x3c60,t.offset-0x3c60),head=v.record(t.offset,12);
  for(let offset=0x3c60;offset<t.offset;offset+=4){const key=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,`field${offset.toString(16)}`,{configurable:true,get:()=>tail[key],set:value=>{tail[key]=value;}});}
  for(const offset of [0x3c6c,0x3c6d,0x3c6e,0x3c7c]){const key=`flag${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,`flag${offset.toString(16)}`,{configurable:true,get:()=>tail[key],set:value=>{tail[key]=value;}});}
  Object.defineProperty(s,`field${t.offset.toString(16)}`,{configurable:true,value:head});
  s.field130=t.vb;s.field3434=t.hostVb;head.field0=table(0x5a76d0);head.field4=head;head.field8=head;
  const retire=()=>{const links=createNativeReferenceLink(world);while(head.field4!==head)links.unlink(head.field4);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);};
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(e){if(Number.isInteger(e?.nativeCode))retire();throw e;}
  try{
   s.field3c60=null;s.field3c64=0;s.field3c68=0;const empty=call('allocateNativePetConstruction',1);
   if(empty===null||empty===0){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Weather vector allocation failed'),{nativeCode:e.code});}
   heap.bytes(empty).fill(0);s.field3c60=empty;
   s.field0=table(0x5bd2e8);s.field3430.field0=table(0x5bd2b4);s.field364c.field0=table(0x5bd2a4);head.field0=table(0x5bd294);s.flag3c6c=0;s.field3c78=0;s.flag3c7c=0;
   s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;head.field0=t.head;s.flag3c6d=Number(flag)&255;s.flag3c6e=0;s.field3c84=kind==='snow'?64:256;s.field3c70=0;s.field3c74=kind==='snow'?10:1;
   if(kind==='rain'){s.field3c88=0;s.field3c8c=0;}
   for(const offset of [0x3665,0x3667,0x3668,0x3669,0x366a])s[`flag${offset.toString(16)}`]=0;
  }catch(e){if(Number.isInteger(e?.nativeCode)){createNativeAlpoDestruction(world).destroy(actor);retire();}throw e;}
  return actor;
 }
 return{construct};
}
