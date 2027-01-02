import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeFamilyRoomToyInitialization} from './native-family-room-toy-initialization.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {nativeToyDispenserPath} from './native-breed-load-info.js';
import {createNativeFilmstripLoading} from './native-filmstrip-loading.js';
import {createNativeBannerLoading} from './native-banner-loading.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from './native-family-room-toy-construction.js';

// Sprite_Food 49b1a0..49b383 (tables 5af94c/5af918/5af908/5af8f8) and the
// Sprite_Crum it hands out, 49afd0..49b19c (5af5f8/5af5c4/5af5b4/5af5a4), as
// built by the Cheese module. GetNewCrum (+2ec) has one caller: the Mouse's
// state 4 (52c6ec), when its target is food (adjective 2 = 14) with
// adjective 8 above 10. Pets eat the cheese itself.
// Rows are (adjective, value) then (adjective, base, rand modulus).
const MODULES=Object.freeze({
 'Toyz/Cheese.toy':{
  food:[[2,14],[6,4],[7,7],[8,35,11],[9,35,11],[10,28,5],[11,90,11],[12,100],[13,90,11],[19,15,11],[23,35,11],[26,15,11]], //module +2e4 10001340
  crumb:[[2,15],[6,4],[7,7],[8,5,11],[9,5,11],[10,28,5],[11,85,11],[12,100],[13,90,11],[19,15,11],[23,35,11],[26,15,11]], //module +2e4 100011e0
  film:'\\Art\\Sprites\\Toyz\\Food_C1\\Crum_C1.spr',banner:'\\Art\\Sprites\\Toyz\\Food_C1\\BEvent_Crum_C1.txt',films:[0x34a0,0x347c],
 },
});
export const NATIVE_SPRITE_FOOD_MODULES=Object.freeze(Object.keys(MODULES));
export const NATIVE_SPRITE_FOOD_SLOTS=Object.freeze([0x2ec,0x2f0]);
// Crum +198 49b160 and +19c 49b180 name the groups by the crumb's variant (3c68).
const GRABBED=['GrabbedA','GrabbedB','GrabbedC','GrabbedD','GrabbedE','GrabbedF'],DROPPED=['DroppedA','DroppedB','DroppedC','DroppedD','DroppedE','DroppedF'],RESTING=['RestingA','RestingB','RestingC','RestingD','RestingE','RestingF']; //645f0c, 645f24, 645f3c
const films=new WeakMap();
// Crum +2e0 builds its Petz5Filmstrip with module-local tables (destructor only).
export function nativeCrumbFilmstripTables(module){nativeFamilyRoomToyTables(module,true);if(!films.has(module)){const[root,member]=MODULES[module.container].films;films.set(module,Object.freeze({root:Object.freeze({module,rva:root}),member:Object.freeze({module,rva:member})}));}return films.get(module);}
export const isNativeCrumbFilmstripTable=table=>!!table?.module&&films.get(table.module)?.root===table;
const nil=value=>value===null||value===0||value===undefined;

export function createNativeSpriteFood(world,invokeVirtual){
 const fail=name=>{throw Error(`Native Sprite_Food requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const dispatch=(...args)=>(invokeVirtual??createNativeToyUpdateVirtuals(world))(...args),virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const random=()=>{const value=call('nextRandom');if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand');return value>>2;};
 const module=(actor,kind)=>{const table=actor.execution.field0,found=MODULES[table?.module?.container];if(nativeFamilyRoomToyKind(table)!==kind||!found)fail(`canonical ${kind} module table`);return found;};
 // Constructor tails 49b23d..49b24f and 49b06d..49b07f.
 function construct(actor){const s=actor.execution;s.flag365c=1;s.flag365d=1;s.flag365e=1;s.flag3660=1;return actor;}
 function constructCrumb(actor){const s=actor.execution;s.flag365e=1;s.flag3661=1;s.flag3662=1;s.flag366a=0;return actor;}
 const setAdjective=(s,index,value)=>{s[`field${(0x3ac4+Math.imul(index,4)).toString(16)}`]=value|0;}; //+190 4206d0
 function write(actor,rows,first){const s=actor.execution;if(!(Number(first)&255))return;for(const row of rows)setAdjective(s,row[0],row.length===2?row[1]:row[1]+(random()%row[2]));}
 const adjectives=(actor,first)=>write(actor,module(actor,'food').food,first);
 // The crumb draws its variant (0 or 1) on every call, after any adjectives.
 function crumbAdjectives(actor,first){write(actor,module(actor,'crumb').crumb,first);actor.execution.field3c68=random()%2;}
 // Crum +2e0 10001110: one filmstrip, then the banner list.
 function crumbResources(actor){const data=module(actor,'crumb');filmstrip(actor,data.film);banner(actor,data.banner);}
 function filmstrip(actor,path){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),strips=createNativeFilmstripLoading(world);
  const raw=call('allocateNativePetConstruction',0x150);
  if(nil(raw)){const state=call('getRawMemoryErrorState');state.code=1;state.parameter='336';call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Filmstrip allocation failure.'),{nativeCode:state.code});}
  heap.bytes(raw).fill(0);
  try{use('constructNativePetz5Filmstrip',(r,library)=>strips.construct(r,library),raw,s.field4);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
  const tables=nativeCrumbFilmstripTables(s.field0.module);raw.field0=tables.root;raw.field8=tables.member;s.field3c24=raw;
  use('loadNativePetz5Filmstrip',(strip,p)=>strips.load(strip,p),s.field3c24,path);
  s.field3c24.field112=0;
 }
 function banner(actor,path){const heap=nativeRuntimeMemoryFor(actor),member=actor.execution.field364c,views=createNativeHeapRecordViews(heap,heap.owner(actor));use('loadNativeStarterToyBanner',(a,m,t,p,v)=>createNativeBannerLoading(world).loadNativeBreedBanner(a,m,t,p,v),actor,member,member.field0,path,views.record(0x3650,12));}
 // Module +2f0 10001650: DLLNew(2, own path, 1) cast from XDownload to ToySprite.
 function dispense(actor){
  const path=nativeToyDispenserPath(actor),heap=nativeRuntimeMemoryFor(actor);
  const value=use('loadNativeHostToyDownload',(type,p,selector)=>createNativeDownloadLoading(world,heap).load(type,p,selector),2,path,1);
  if(nil(value))return null;if(world.castNativeHostToyDownload===undefined&&nativeFamilyRoomToyKind(value?.execution?.field0??value?.field0))return value; //__RTDynamicCast XDownload->ToySprite of a known toy class
  return call('castNativeHostToyDownload',value,'XDownload','ToySprite');
 }
 // GetNewCrum 49b330: +2f0, InitToy(1,0), then +38 at the food's +34 centre
 // through the crumb's table captured before +34. The crumb joins no Host.
 function newCrumb(actor){
  const item=virtual(actor,0x2f0);if(nil(item))return null;
  createNativeFamilyRoomToyInitialization(world).invoke(item,item.execution.field0,0x2d8,1,0);
  const table=item.execution.field0,heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(16)),views=createNativeHeapRecordViews(heap,raw);
  try{const point=virtual(actor,0x34,views.record(8,8));dispatch(item,table,0x38,views.record(0,8),point.field0,point.field4);heap.releaseStackStorage(raw);}
  catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  return item;
 }
 // Crum +198 49b160 ignores its argument; +19c 49b180 ignores both.
 const grabbed=actor=>createNativeToyPickup(world,dispatch).pickup(actor,GRABBED[actor.execution.field3c68]);
 const dropped=actor=>{const index=actor.execution.field3c68;return createNativeToyPickup(world,dispatch).release(actor,DROPPED[index],RESTING[index]);};
 function invoke(actor,table,slot,...args){
  const kind=nativeFamilyRoomToyKind(table);
  if(kind==='food'&&slot===0x2ec)return newCrumb(actor);
  if(kind==='food'&&slot===0x2f0)return dispense(actor);
  if(kind==='crumb'&&slot===0x198)return grabbed(actor);
  if(kind==='crumb'&&slot===0x19c)return dropped(actor);
  fail(`recovered slot 0x${slot.toString(16)}`);
 }
 return{construct,constructCrumb,adjectives,crumbAdjectives,crumbResources,dispense,newCrumb,invoke};
}
