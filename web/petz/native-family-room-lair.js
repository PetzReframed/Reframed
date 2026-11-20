import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAlpoConstruction,NATIVE_ALPO_CONSTRUCTION_VTABLES} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {nativeFamilyRoomTables} from './native-family-room-construction.js';
import {nativeEditorAreaTables} from './native-editor-area-construction.js';
import {nativeKitchenTables} from './native-kitchen-construction.js';
import {nativeBackYardTables} from './native-back-yard-construction.js';
import {nativeSnowSceneTables} from './native-snow-scene-construction.js';
import {createNativeBreedLoadInfo} from './native-breed-load-info.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativePetUtilitySprites} from './native-pet-utility-sprites.js';
import {createNativeHostInitialization} from './native-host-initialization.js';

// Sprite_Lair49cb30..49cbf9 and Family Room's derived inline table stores.
const table=address=>Object.freeze({address});
export const NATIVE_LAIR_TABLES=Object.freeze({root:table(0x5b0ac0),host:table(0x5b0a8c),member:table(0x5b0a7c),head:table(0x5b0a6c),
 vb:Object.freeze({address:0x5b0da8,field0:-0x130,field4:0x3b30}),hostVb:Object.freeze({address:0x5b0da0,field0:-4,field4:0x82c})});
const owners=new WeakMap(),roots=new WeakSet([NATIVE_LAIR_TABLES.root]);
export const isNativeLairTable=value=>roots.has(value);
export function createNativeFamilyRoomLair(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Lair requires ${name}.`);const value=world[name](...args);if(value?.then)throw new Error(`Native Lair requires synchronous ${name}.`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const nil=x=>x===null||x===0;
 function construct(raw,module=null,virtualBase=1){
  let derived=null;
  if(module!==null){
   if(module.container==='Area/Kitchen.env'){
    const tables=nativeKitchenTables(module);if(!owners.has(module)){const t={root:tables.lair,member:tables.lairMember,head:tables.lairHead};owners.set(module,t);roots.add(t.root);}
   }else if(module.container==='Area/Back Yard.env'){
    const tables=nativeBackYardTables(module);if(!owners.has(module)){const t={root:tables.lair,member:tables.lairMember,head:tables.lairHead};owners.set(module,t);roots.add(t.root);}
   }else if(module.container==='Area/Snow Scene.env'){
    const tables=nativeSnowSceneTables(module);if(!owners.has(module)){const t={root:tables.lair,member:tables.lairMember,head:tables.lairHead};owners.set(module,t);roots.add(t.root);}
   }else if(module.container==='Area/Editor.env'){
    const tables=nativeEditorAreaTables(module);if(!owners.has(module)){const t={root:tables.lair,member:tables.lairMember,head:tables.lairHead};owners.set(module,t);roots.add(t.root);}
   }else{
    nativeFamilyRoomTables(module);
    if(!owners.has(module)){const opaque=rva=>Object.freeze({module,rva});const t={root:opaque(0x7544),member:opaque(0x7534),head:opaque(0x7524)};owners.set(module,t);roots.add(t.root);}
   }
   derived=owners.get(module);
  }
  const actor=createNativeActorStorage(nativeRuntimeMemoryFor(raw),raw,'alpo'),s=actor.execution;let head;
  if(virtualBase!==0){s.field130=NATIVE_LAIR_TABLES.vb;s.field3434=NATIVE_LAIR_TABLES.hostVb;head=s.field3c60;head.field8=head;head.field4=head;head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;}
  try{createNativeAlpoConstruction(actor,world).construct(0);}
  catch(error){if(Number.isInteger(error?.nativeCode)&&head){const links=createNativeReferenceLink(world);head.field0=NATIVE_ALPO_CONSTRUCTION_VTABLES.linkHead;while(head.field4!==head)links.unlink(head.field4);head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(head);}throw error;}
  const vb=s.field130;s.field0=NATIVE_LAIR_TABLES.root;s.field3430.field0=NATIVE_LAIR_TABLES.host;s.field364c.field0=NATIVE_LAIR_TABLES.member;
  s[`field${(vb.field4+0x130).toString(16)}`].field0=NATIVE_LAIR_TABLES.head;
  for(const offset of [0x3665,0x3667,0x3668,0x3669,0x366a])s[`flag${offset.toString(16)}`]=0;
  if(derived){s.field0=derived.root;s.field364c.field0=derived.member;s.field3c60.field0=derived.head;}
  return actor;
 }
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeLairVirtual!==undefined)return call('invokeNativeLairVirtual',actor,table,slot,...args);
  if(!isNativeLairTable(table))return call('invokeUnknownNativeLairVirtual',actor,table,slot,...args);
  if(slot===0x2d8)return initialize(actor,...args);
  if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
  if(slot===0x190){actor.execution[`field${(0x3ac4+args[0]*4).toString(16)}`]=args[1]|0;return;}
  if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
  if(slot===0x2dc)return fixFrame(actor,...args);
  if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args); //SetDirty 4a7d00
  return call('invokeUnknownNativeLairVirtual',actor,table,slot,...args);
 }
 // FixFrame 49cf70 (Area::RunUpdate +2dc when Mouse Holes Closed changes): the
 // "LairB" (covered) or "LairA" comment frame, its bounds as the draw rect, dirty.
 function fixFrame(actor,covered){
  const s=actor.execution,film=s.field3c24;if(nil(film))return;
  const frames=createNativeFilmstripFrames(world),name=(covered&255)?'LairB':'LairA';
  if(frames.find(film,name)>=0)frames.select(film,frames.find(film,name));
  const bounds=frames.namedRectangle(film,{},name);invoke(actor,s.field0,0x2c,bounds);invoke(actor,s.field0,0x4c,1);
 }
 // InitLair49cc10..49cdc1: the supplied library is cloned only when both
 // library and path pointers are nonnull; the alternative uses caller RECT.
 function initialize(actor,id,library,path,rect){
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeLairStackBytes',actor,0x444);
  if(!(bytes instanceof Uint8Array)||bytes.length!==0x444)throw new Error('Native Lair requires actual0x444 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution;
  try{
   const captured=s.field0,info=createNativeBreedLoadInfo(world).construct(heap.bytes(raw,0x14,0x430),id,'Lair');
   invoke(actor,captured,0x1f4,info,3);
   const old=s.flag136;s.field3b6c=-50000;s.flag3b78=1;
   if(old!==1){s.flag137=1;s.flag13c=1;s.flag136=1;}
   for(const [index,value]of [[6,1],[7,-1],[8,0],[9,0],[25,60]])invoke(actor,s.field0,0x190,index,value);
   if(!nil(library)&&!nil(path)){
    s.field4=call('getRawMemoryLibrary',library);
    const allocation=call('allocateNativePetConstruction',0x150);
    if(nil(allocation)){
     const error=call('getRawMemoryErrorState');error.parameter='336';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);
     throw Object.assign(new Error('Native Lair Filmstrip allocation failed.'),{nativeCode:error.code});
    }
    heap.bytes(allocation).fill(0);let strip;
    try{strip=use('constructNativeLairFilmstrip',(r,l)=>createNativeFilmstripLoading(world).construct(r,l),allocation,s.field4);}
    catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',allocation);throw error;}
    s.field3c24=strip;use('loadNativeLairFilmstrip',(r,p)=>createNativeFilmstripLoading(world).load(r,p),strip,path);
    const film=s.field3c24,frames=createNativeFilmstripFrames(world),find=(r,n)=>use('findNativeLairFrame',(r,n)=>frames.find(r,n),r,n);
    if((find(film,'LairA')<<16>>16)>=0)use('selectNativeLairFrame',(r,n)=>frames.select(r,n),film,find(film,'LairA'));
    const live=s.field3c24,drawTable=s.field0;
    const bounds=use('getNativeLairNamedRectangle',(r,o,n)=>frames.namedRectangle(r,o,n),live,views.record(4,16),'LairA');
    invoke(actor,drawTable,0x2c,bounds);
   }else invoke(actor,s.field0,0x2c,rect);
   use('registerNativeLair',a=>createNativePetUtilitySprites(a,world).register(a),actor);
   const result=use('initializeNativeLairHost',a=>createNativeHostInitialization(a,world).init(a.execution.field3430,3,0,0),actor);
   heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return {construct,initialize,invoke};
}
