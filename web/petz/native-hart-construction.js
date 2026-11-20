import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_REFERENCE_LINK_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_TEXTURE_REFERENCE_LINK_VTABLE,NATIVE_TEXTURE_CACHE_LINK_VTABLE} from './native-reference-link.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';

const table=address=>Object.freeze({address});
export const NATIVE_HART_TABLES=Object.freeze({
 root:table(0x5bb3d8),host:table(0x5bb3a4),member:table(0x5bb394),head:table(0x5bb384),
 vb:Object.freeze({address:0x5bb6b8,field0:-0x130,field4:0x3e50}),
 hostVb:Object.freeze({address:0x5bb6b0,field0:-4,field4:0xb4c}),
});

// Sprite_Hart4e84b0, InitHart4e8600, geometry4e8b20 and startup4ccc01.
// The constructor preserves untouched tail bytes. Initialization owns one
// Filmstrip, registers the actual sprite and translates its named ButtA bounds.
// Automatic storage comes from getNativeHartStackBytes(actor,size). Only native
// constructor exceptions free the unpublished owner; later failures keep it.
// Unsupported host errors retain the reached automatic-storage prefix.
export function createNativeHartConstruction(world){
 const fail=n=>{throw new Error(`Native Hart requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')fail(n);const result=world[n](...args);if(result?.then)fail(`synchronous ${n}`);return result;};
 const use=(n,f,...args)=>world[n]===undefined?f(...args):call(n,...args);
 function construct(raw,flag=1){
  const heap=nativeRuntimeMemoryFor(raw);if(!heap||heap.bytes(raw).length!==0x3f8c)fail('shared0x3f8c allocation');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,v=createNativeHeapRecordViews(heap,raw),tail=v.record(0x3c60,0x1c),t=NATIVE_HART_TABLES;
  for(let offset=0;offset<0x18;offset+=4){const key=`field${offset.toString(16)}`;Object.defineProperty(s,`field${(0x3c60+offset).toString(16)}`,{configurable:true,get:()=>tail[key],set:value=>{tail[key]=value;}});}
  Object.defineProperty(s,'flag3c78',{configurable:true,get:()=>tail.flag18,set:value=>{tail.flag18=value;}});
  for(const offset of [0x3f80,0x3f84,0x3f88])v.pointers.add(offset);
  let head=Object.getOwnPropertyDescriptor(s,'field3f80')?.value;
  if(!head){head=v.record(0x3f80,12);Object.defineProperty(s,'field3f80',{configurable:true,value:head});}
  if(flag){s.field130=t.vb;s.field3434=t.hostVb;head.field8=head;head.field4=head;head.field0=table(0x5a76d0);}
  try{use('constructNativeHartAlpo',a=>createNativeAlpoConstruction(a,world).construct(0),actor);}
  catch(error){
   if(flag&&Number.isInteger(error?.nativeCode)){
    const links=createNativeReferenceLink(world);head.field0=table(0x5a76d0);
    while(head.field4!==head){
     const reference=head.field4,captured=reference.field0;
     if([NATIVE_REFERENCE_LINK_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_TEXTURE_REFERENCE_LINK_VTABLE,NATIVE_TEXTURE_CACHE_LINK_VTABLE].includes(captured))links.unlink(reference);
     else if(captured===NATIVE_REFERENCE_LINK_BASE_VTABLE)links.detach(reference);
     else call('unlinkReferenceLink',reference,captured);
    }
    head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);
   }
   throw error;
  }
  s.field0=t.root;s.field3430.field0=t.host;s.field364c.field0=t.member;s[`field${(s.field130.field4+0x130).toString(16)}`].field0=t.head;
  for(const offset of [0x3665,0x3667,0x3668,0x3669,0x366a])s[`flag${offset.toString(16)}`]=0;
  for(const offset of [0x3c60,0x3c64,0x3c68,0x3c6c,0x3c74,0x3c70])s[`field${offset.toString(16)}`]=0;
  s.flag3c78=0;return actor;
 }
 function invoke(actor,captured,slot,...args){
  if(world.invokeNativeHartVirtual!==undefined)return call('invokeNativeHartVirtual',actor,captured,slot,...args);
  if(captured!==NATIVE_HART_TABLES.root)return call('invokeUnknownNativeHartVirtual',actor,captured,slot,...args);
  const s=actor.execution;
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x190){s[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]=args[1];return;}
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(args[0]);
  if(slot===0x1ac)return updateGeometry(actor,args[0]);
  if(slot===0x238)return s.flag3bcc;
  if(slot===0x23c){s.flag3bcc=args[0]&255;return;}
  if(slot===0x28){const heap=nativeRuntimeMemoryFor(actor);return createNativeHeapRecordViews(heap,heap.owner(actor)).record(0x140,16);}
  return call('invokeUnknownNativeHartVirtual',actor,captured,slot,...args);
 }
 function stack(actor,size){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeHartStackBytes',actor,size);
  if(!(bytes instanceof Uint8Array)||bytes.length!==size)fail(`0x${size.toString(16)} automatic bytes`);
  const raw=heap.registerStackStorage(bytes);return {heap,raw,views:createNativeHeapRecordViews(heap,raw)};
 }
 function allocate(size){
  const raw=call('allocateNativePetConstruction',size);
  if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter=String(size);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Hart allocation failed.'),{nativeCode:e.code});}
  nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;
 }
 function initialize(actor,id){
  const s=actor.execution,frame=stack(actor,0x444),{heap,raw,views}=frame;
  try{
   const captured=s.field0,info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x14,0x430),id,'Heart');
   invoke(actor,captured,0x1f4,info,4);
   const adjectiveTable=s.field0;s.field3b6c=30000;s.flag3b78=1;
   invoke(actor,adjectiveTable,0x190,6,2);
   for(const [index,value] of [[7,22],[8,100],[9,100],[10,100]])invoke(actor,s.field0,0x190,index,value);
   const allocation=allocate(0x150);views.pointers.add(0);views.record(0,4).field0=allocation;
   let strip;
   try{strip=use('constructNativeHartFilmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocation,s.field4);}
   catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
   s.field3c24=strip;use('loadNativeHartFilmstrip',(r,path)=>createNativeFilmstripLoading(world).load(r,path),strip,'\\Art\\Sprites\\Hart\\Hart.spr');
   s.field3c24.field112=0; // Native writes this WORD only, without resetting its Stack.
   const film=s.field3c24,drawTable=s.field0;
   const rect=use('getNativeHartNamedRectangle',(r,out,name)=>createNativeFilmstripFrames(world).namedRectangle(r,out,name),film,views.record(4,16),'HartA');
   invoke(actor,drawTable,0x2c,rect);
   use('registerNativeHart',a=>createNativePetUtilitySprites(a,world).register(a),actor);
   const result=invoke(actor,s.field0,0x1ac,0);heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function updateGeometry(actor,force){
  const s=actor.execution;
  const {heap,raw,views}=stack(actor,0x10);
  try{
   if(!(invoke(actor,s.field0,0x238)&255)&&!(force&255)){heap.releaseStackStorage(raw);return;}
   invoke(actor,s.field0,0x23c,0);
   const strip=s.field3c24;
   const rect=use('getNativeHartFrameRectangle',(r,out,index)=>createNativeFilmstripFrames(world).rectangle(r,out,index),strip,views.record(0,16),strip.field112);
   const drawTable=s.field0,left=rect.field0,top=rect.field4,draw=invoke(actor,drawTable,0x28),dx=(draw.field0-left)|0,dy=(draw.field4-top)|0;
   const configuredName=world.global64ad1c,name=configuredName===undefined?'ButtA':configuredName;
   const named=use('getNativeHartNamedRectangle',(r,out,name)=>createNativeFilmstripFrames(world).namedRectangle(r,out,name),s.field3c24,views.record(0,16),name);
   s.field3c60=named.field0;s.field3c68=named.field8;s.field3c64=named.field4;s.field3c6c=named.fieldc;
   const x=(s.field3c60+dx)|0,y=(s.field3c64+dy)|0,right=s.field3c68;
   s.field3c60=x;const bottom=(s.field3c6c+dy)|0;s.field3c64=y;s.field3c68=(right+dx)|0;s.field3c6c=bottom;
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function createGlobal(){
  const allocation=allocate(0x3f8c);let actor;
  try{actor=construct(allocation,1);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
  world.global66ac48=actor;
  const id=call('mapNativeLoadInfoId',1000);
  initialize(world.global66ac48,id);return world.global66ac48;
 }
 return {construct,initialize,updateGeometry,createGlobal,invoke};
}
