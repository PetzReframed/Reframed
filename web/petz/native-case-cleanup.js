import {isNativeSalonAreaTable} from './native-salon-construction.js';
import {nativeSalonToyKind} from './native-salon-toys.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {createNativeClothesCloset,NATIVE_CLOTHES_CLOSET_TABLES} from './native-clothes-closet.js';
import {createNativeCaseDropTarget} from './native-case-drop-target.js';
import {createNativeGarmentSprite,isNativeGarmentSlot} from './native-garment-sprite.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {createNativeCaseHostAdd} from './native-case-host-add.js';
import {createNativeCaseSize} from './native-case-size.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeSpriteSpray} from './native-sprite-spray.js';
import {createNativeYellowCatDancer} from './native-yellow-cat-dancer.js';
import {isNativeCaseTable,NATIVE_CASE_TABLES} from './native-case-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {isMountedWallDecoration} from './native-wall-decorations.js';
import {isNativeNightLightTable} from './native-toy-night-light.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {nativeActorRecordViews} from './native-actor-storage.js';
// Options > Cleanup, 4046b0 arm 404a2d..404aec: Get_g_Case 4e0950 into a
// SpriteReference local, Case +2ec CleanUpPlaypen(1) 4e2f70, retire the local,
// Sprite_CClo::NukeClot 4e6c20 on g_CClo (66ab98), a second Get_g_Case local,
// Case +2f0 DestroyAllToys 4e31a0, retire it.
//  - CleanUpPlaypen: the Area's pets (41b990, PetzMatch 5a76e0, flags 2) whose
//    Host +3b64 casts Host->AlpoSprite (59430c) or that hold a sprite (+330c),
//    and are not leaving (+3e0c), run ResetPet +918, last to first. The Area's
//    toys (ToyzMatch 5b696c tests +20, flags 0x18) then get four passes, last to
//    first: GetCaseable +144, GetCleanUpOrder +1c4 == pass and not
//    GetIsInside(Case) +1bc go to Case Host +14 (MoveAlpoInside 4e2560, second
//    argument 0); every toy whose GetAdjValue(2) +18c is 16 runs
//    SetShouldIBeDeleted +6c(1) in every pass. With the argument set, every toy
//    whose GetSaveable +178 is false runs +6c(1). Finally Case SetSize 4e2b90
//    with its own +3c60 and the vector is freed (463fe0).
//  - NukeClot: the Area's clothing (ClotMatch 5bac88 tests +24, flags 0) goes
//    to CClo Host +14 (4e6510). g_CClo is not constructed here (null); the
//    loop only dereferences it when a clothing sprite is present.
//  - DestroyAllToys: the Case Host's own toys (4c0c90, ToyzMatch, flags 0)
//    run +6c(1), first to last.
// Every Alpo class here shares 4205b0 (+365d), 4206f0 (+3b98), 4206c0
// (+3ac4[i]), 420680 (+366a), 4a7bb0 (GetIsInside), 420c90 (+1c8); +6c is
// Alpo 4a85e0, Pet 4d3cd0 or Sprite_Spra 499cc0; +20 is 4cfdb0 for toys.
const TOYZ_MATCH=Object.freeze({address:0x5b696c}),CLOT_MATCH=Object.freeze({address:0x5bac88}),SMART_OBJECT=Object.freeze({address:0x5a76d0});
export const NATIVE_CASE_CLEANUP_PREDICATES=Object.freeze({toys:TOYZ_MATCH,clothing:CLOT_MATCH});
export const BROWSER_CLEANUP_OPTIONS_KEY='petz-port.cleanup-options';
export const normalizeNativeCleanupOptions=value=>({keepWalls:value?.keepWalls===true,keepLedges:value?.keepLedges===true});
export function readBrowserCleanupOptions(storage,fallback=null){
 try{const raw=storage?.getItem?.(BROWSER_CLEANUP_OPTIONS_KEY);return normalizeNativeCleanupOptions(raw?JSON.parse(raw):fallback);}
 catch{return normalizeNativeCleanupOptions(fallback);}
}
export function writeBrowserCleanupOptions(storage,options,onError=null){
 const next=normalizeNativeCleanupOptions(options);
 if(!storage)return next;
 try{
  if(!next.keepWalls&&!next.keepLedges)storage.removeItem?.(BROWSER_CLEANUP_OPTIONS_KEY);
  else storage.setItem?.(BROWSER_CLEANUP_OPTIONS_KEY,JSON.stringify({version:1,...next}));
 }catch(error){onError?.(error);}
 return next;
}
export function createNativeCaseCleanup(world){
 const fail=n=>{throw Error(`Native Case cleanup requires ${n}.`);},nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const global=n=>{if(world[n]===undefined)fail(n);return world[n];};
 const pet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const toy=t=>nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t);
 const other=t=>isNativeCaseTable(t)||t===NATIVE_DOOR_TABLES.root||isNativeLairTable(t)||nativeFamilyRoomBackgroundKind(t)||t===NATIVE_MOUSE_SPRITE_TABLES.root||t===NATIVE_BANNER_SPRITE_TABLES.root||t===NATIVE_HART_TABLES.root||isNativeFootprintTable(t)||(nativeNurseryPropKind(t)||nativeKitchenPropKind(t)||isNativeKitchenCabinetTable(t))||isNativeAdoptionSpriteTable(t)||nativeAdoptionBackgroundKind(t)||nativeWeatherParticleKind(t)||nativeWeatherSpriteKind(t)||([0x5b5510,0x5b7648,0x5bbe20,0x5b64c8].includes(t?.address)||isNativeUtilitySpriteSubclass(t));
 const adjective=(s,i)=>s[`field${(0x3ac4+Math.imul(i,4)).toString(16)}`];
 const links=createNativeReferenceLink(world);
 function child(actor,slot,...args){
  const t=actor.execution.field0,s=actor.execution;
  if(world.invokeNativeCaseCleanupVirtual!==undefined)return call('invokeNativeCaseCleanupVirtual',actor,t,slot,...args);
  const isPet=pet(t),isToy=toy(t);
  if(isPet||isToy||other(t)){
   if(slot===0x20)return isToy?1:0; //4cfdb0 / 4b2670
   if(slot===0x24)return Number(isNativeGarmentSlot(t,0x24)); //only Sprite_Clot_Flat/More answer 4cfdb0
   if(slot===0x68)return s.flag1c8; //420c90
   if(slot===0x1bc)return isInside(actor,args[0]); //4a7bb0
   if(isToy){
    if(slot===0x144)return s.flag365d; //4205b0
    if(slot===0x1c4)return s.field3b98; //4206f0
    if(slot===0x18c)return adjective(s,args[0]|0); //4206c0
    if(slot===0x178)return s.flag366a; //420680
    if(slot===0x6c)return nativeFamilyRoomToyKind(t)==='spra'?createNativeSpriteSpray(world).setDeleted(actor,...args):nativeFamilyRoomToyKind(t)==='danc'?createNativeYellowCatDancer(world).setDeleted(actor,...args):createNativeActorRemoval(world).removeAlpo(actor,...args); //499cc0 / 4a85e0
   }
   if(isPet&&slot===0x918)return createNativePetAreaExit(world).exit(actor); //57e600
  }
  return call('invokeUnknownNativeCaseCleanupVirtual',actor,t,slot,...args);
 }
 const cast=(actor,host,type)=>call('castNativeHost',actor,host,type); //59430c(host,0,Host,type,0)
 // AlpoSprite::GetIsInside 4a7bb0: false inside an Area; true when the holding
 // sprite is the argument; otherwise the holder answers. A Host that is neither
 // an Area nor an AlpoSprite dereferences null at 4a7c4a, as the original does.
 function isInside(actor,sprite){
  const s=actor.execution;
  if(!nil(s.field3b64)&&!nil(cast(actor,s.field3b64,'Area')))return 0;
  const holder=nil(s.field3b64)?null:cast(actor,s.field3b64,'AlpoSprite');
  if((holder??0)===sprite)return 1;
  if(nil(holder))fail('a holding AlpoSprite (the original dereferences null at 4a7c4a)');
  return child(holder,0x1bc,sprite);
 }
 // Match::ScreenAlpo 4c9350 for ToyzMatch (+14 4c1c50 -> +20) and ClotMatch
 // (+14 4e6df0 -> +24); PetzMatch stays with the shared query.
 function screen(filter,table,slot,actor){
  if(slot!==0xc||(table!==TOYZ_MATCH&&table!==CLOT_MATCH))return call('invokeNativeSceneCandidatePredicate',filter,table,slot,actor);
  if(nil(actor)||low(child(actor,0x68)))return null;
  const test=low(child(actor,table===TOYZ_MATCH?0x20:0x24));
  return (filter.fieldc===2?!test:test)?actor:null;
 }
 const query=createNativeSceneCandidateQuery(new Proxy(world,{get(o,k){if(k==='invokeNativeSceneCandidatePredicate')return screen;const x=o[k];return typeof x==='function'?x.bind(world):x;}}));
 const heapOf=p=>nativeRuntimeMemoryFor(p)??fail('shared vector storage');
 const at=(vector,i)=>heapOf(vector.field0).readPointer(vector.field0,i*4);
 function vector(){ //463ff0(0)
  const raw=call('allocateNativePetConstruction',1);
  if(nil(raw)){const e=call('getRawMemoryErrorState');e.parameter='0';e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Case cleanup vector allocation failed.'),{nativeCode:e.code});}
  return{field0:raw,field4:0,field8:0};
 }
 const release=v=>{if(!nil(v.field0))call('freeNativePetConstruction',v.field0);}; //463fe0
 const match=table=>{const p={field0:table,fieldc:0};p.field4=p;p.field8=p;return p;};
 const retire=p=>{p.field0=SMART_OBJECT;while(p.field4!==p)links.unlink(p.field4);p.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;links.detach(p);}; //XSmartObject, then XDLink::Detach
 const caseHost=actor=>actor.execution.field3430;
 const moveInside=(host,sprite)=>{if(world.moveNativeAlpoInsideCase4e2560!==undefined)return call('moveNativeAlpoInsideCase4e2560',host,sprite,0);if(host.field0!==NATIVE_CASE_TABLES.host)fail('Sprite_Case Host +14');return createNativeCaseHostAdd(world).add(host,sprite,0);}; //4e2560
 const ledgeOf=actor=>{const heap=nativeRuntimeMemoryFor(actor);if(heap)nativeActorRecordViews(heap,actor).pointers.add(0x367c);return actor?.execution?.field367c??null;};
 const childrenOf=host=>{if(nil(host)||!(host.field114>0)||nil(host.field110))return[];if(Array.isArray(host.field110))return host.field110.slice(0,host.field114);const heap=nativeRuntimeMemoryFor(host.field110);if(!heap)return[];const out=[];for(let i=0;i<host.field114;i++)out.push(heap.readPointer(host.field110,i*4));return out;};
 function preservedFilter(area,options){
  const {keepWalls,keepLedges}=normalizeNativeCleanupOptions(options);
  if((!keepWalls&&!keepLedges)||nil(area))return null;
  let hasOutlet=null;
  const outletAvailable=()=>{
   if(hasOutlet!==null)return hasOutlet;
   if(nil(area.field668)||!(area.field66c>13))return hasOutlet=true;
   const region=createNativeAreaPermissions(world).invoke(area,area.field0,0xb0,13);
   return hasOutlet=!nil(region?.field2c)||(region?.field4??0)>0;
  };
  const stoolLedges=new Map(),direct=childrenOf(area);
  for(const a of direct){
   const s=a?.execution;
   if(!s||low(s.flag1c8)||nativeFamilyRoomToyKind(s.field0)!=='stol')continue;
   if(!nil(s.field3c68))stoolLedges.set(s.field3c68,a);
   if(!nil(s.field3c6c))stoolLedges.set(s.field3c6c,a);
  }
  const isWallHung=top=>{
   if(!keepWalls||isNativePlaypenAreaTable(area.field0))return false;
   const s=top?.execution;
   if(!s||s.field3b64!==area||!isMountedWallDecoration(s))return false;
   if(isNativeNightLightTable(s.field0)&&!outletAvailable())return false;
   return true;
  };
  const isOnRoomLedge=top=>{
   if(!keepLedges)return false;
   const seen=new Set();let current=top;
   while(current&&!seen.has(current)){
    seen.add(current);
    const s=current.execution;
    if(!s||s.field3b64!==area||!nil(s.field3c38))return false;
    const ledge=ledgeOf(current);
    if(nil(ledge))return false;
    const stool=stoolLedges.get(ledge);
    if(!stool)return true;
    current=stool;
   }
   return false;
  };
  const rootMemo=new Map();
  const keptRoot=top=>{
   if(rootMemo.has(top))return rootMemo.get(top);
   const kept=isWallHung(top)||isOnRoomLedge(top);
   rootMemo.set(top,kept);return kept;
  };
  for(const a of direct)if(a)keptRoot(a);
  return actor=>{
   const seen=new Set();let current=actor;
   while(current&&!seen.has(current)){
    seen.add(current);
    const s=current.execution;
    if(!s||!nil(s.field3c38))return false;
    if(s.field3b64===area)return keptRoot(current);
    if(nil(s.field3b64))return false;
    const holder=cast(current,s.field3b64,'AlpoSprite');
    if(nil(holder)||pet(holder.execution?.field0)||holder.execution?.field0===NATIVE_MOUSE_SPRITE_TABLES.root)return false;
    current=holder;
   }
   return false;
  };
 }
 // Sprite_Case::CleanUpPlaypen 4e2f70.
 function cleanUpPlaypen(caseActor,all,repairSalon=false,options=null){
  const v=vector(),area=global('global66a820'),skip=preservedFilter(area,options);
  try{
   const pets=match(NATIVE_PET_SCENE_PREDICATE);query.query(area,v,pets,2,0);retire(pets);
   for(let i=v.field4-1;i>=0;i--){
    const actor=at(v,i),s=actor.execution;
    const holder=!nil(s.field3b64)?cast(actor,s.field3b64,'AlpoSprite'):null;
    const held=!nil(holder)&&!skip?.(holder);
    if((held||!nil(s.field330c))&&!low(s.flag3e0c))child(actor,0x918);
   }
   const toys=match(TOYZ_MATCH);query.query(area,v,toys,0x18,0);retire(toys);
   for(let pass=0;pass<4;pass++)for(let i=v.field4-1;i>=0;i--){
    const actor=at(v,i);if(skip?.(actor))continue;
    if(low(child(actor,0x144))&&(child(actor,0x1c4)|0)===pass&&!low(child(actor,0x1bc,caseActor)))moveInside(caseHost(caseActor),actor);
    if((child(at(v,i),0x18c,2)|0)===16)child(at(v,i),0x6c,1);
   }
   if(low(all))for(let i=v.field4-1;i>=0;i--){const actor=at(v,i);if(!skip?.(actor)&&!low(child(actor,0x178)))child(actor,0x6c,1);}
   // Reframed explicit Cleanup enhancement: restored surplus tools are non-caseable.
   // Preserve Salon's live pair and nested/carried tools; use normal deferred removal.
   if(repairSalon&&isNativeSalonAreaTable(area.field0))for(let i=v.field4-1;i>=0;i--){
    const actor=at(v,i);if(skip?.(actor))continue;
    const kind=nativeSalonToyKind(actor.execution.field0),canonical=kind==='sponge'?area.fieldc6c:kind==='towel'?area.fieldc70:null;
    if(!nil(canonical)&&nativeSalonToyKind(canonical.execution.field0)===kind&&actor!==canonical&&actor.execution.field3b64===area&&nil(actor.execution.field3c38))child(actor,0x6c,1);
   }
   if(world.setNativeCaseSize4e2b90!==undefined)call('setNativeCaseSize4e2b90',caseActor,caseActor.execution.field3c60);else createNativeCaseSize(world).size(caseActor,caseActor.execution.field3c60);
  }catch(error){if(Number.isInteger(error?.nativeCode))release(v);throw error;}
  release(v);
 }
 // Sprite_Case::DestroyAllToys 4e31a0.
 function destroyAllToys(caseActor){
  const v=vector();
  try{
   const toys=match(TOYZ_MATCH);query.enumerate(caseHost(caseActor),v,toys,0);retire(toys);
   for(let i=0;i<v.field4;i++)child(at(v,i),0x6c,1);
  }catch(error){if(Number.isInteger(error?.nativeCode))release(v);throw error;}
  release(v);
 }
 // Sprite_CClo::NukeClot 4e6c20, each garment handed to the closet's Host +14 (MoveAlpoInside 4e6510).
 const moveClothing=(host,alpo)=>{if(world.invokeNativeClothingCaseHostVirtual!==undefined)return call('invokeNativeClothingCaseHostVirtual',host,0x14,alpo,0);if(host.field0!==NATIVE_CLOTHES_CLOSET_TABLES.host)fail('Sprite_CClo Host +14');return createNativeClothesCloset(world).moveInside(host,alpo,0);};
 function nukeClot(clothingCase,toys=false,options=null){
  const v=vector(),area=global('global66a820'),skip=preservedFilter(area,options);
  try{
   const filter=match(toys?TOYZ_MATCH:CLOT_MATCH);query.query(area,v,filter,8,0);retire(filter);
   for(let i=0;i<v.field4;i++){
    const actor=at(v,i);if(skip?.(actor))continue;
    if(toys&&(child(actor,0x18c,4)!==-1||createNativeCaseDropTarget(world).children(actor)))continue;
    if(nil(clothingCase))fail(toys?'g_TClo':'g_CClo (NukeClot dereferences its null receiver at 4e6ceb)');
    moveClothing(clothingCase.execution.field3430,actor);
   }
  }catch(error){if(Number.isInteger(error?.nativeCode))release(v);throw error;}
  release(v);
 }
 function caseVirtual(caseActor,slot,...args){
  const t=caseActor.execution.field0;
  if(!isNativeCaseTable(t))return call('invokeUnknownNativeCaseCleanupVirtual',caseActor,t,slot,...args);
  if(slot===0x2ec)return cleanUpPlaypen(caseActor,...args);
  if(slot===0x2f0)return destroyAllToys(caseActor);
  fail(`Sprite_Case slot 0x${slot.toString(16)}`);
 }
 // 4046b0 0x4e2e arm (404a2d..404aec).
 function command(options=null){
  if(world.restoredRoomSet){
   // Return closet items before the room pass retires unsaveable garments.
   const clothes=world.restoredClosets?.get('Clothes Closet'),toys=world.restoredClosets?.get('Toy Closet');
   if(clothes)nukeClot(clothes,false,options);
   if(toys)nukeClot(toys,true,options);
  }
  const references=createNativePetStartupWorldReferences(world);
  let local=references.caseReference();
  try{caseVirtual(local.fieldc,0x2ec,1,true,options);}catch(error){if(Number.isInteger(error?.nativeCode))links.destroy(local,0);throw error;}
  links.destroy(local,0);
  if(!world.restoredRoomSet)nukeClot(global('global66ab98'),false,options);
  local=references.caseReference();
  try{caseVirtual(local.fieldc,0x2f0);}catch(error){if(Number.isInteger(error?.nativeCode))links.destroy(local,0);throw error;}
  links.destroy(local,0);
  return 1;
 }
 return{command,cleanUpPlaypen,destroyAllToys,nukeClot,isInside,invoke:child};
}
