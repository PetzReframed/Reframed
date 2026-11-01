import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {NATIVE_MINI_GAME_TABLES} from './native-mini-game-tables.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeGoalTargetClassQueries,supportsNativeGoalTargetClassQuery} from './native-goal-target-class-queries.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {nativeRuntimeMemoryFor,nativeRuntimePointerSlots,nativeByteDataView} from './native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';

//41b6b0..41b817 snapshot query and5a76e0 predicate4c9350/405940.
//4c0c90 traversal retains the original policy priority2,4,8,then1/default.
//Pointer vectors borrow actors: no retained reference or actor destructor runs.
export const NATIVE_PET_SCENE_PREDICATE=Object.freeze({address:0x5a76e0});
export const NATIVE_SCENE_KIND_PREDICATE=Object.freeze({address:0x5a799c});
export const NATIVE_CHARACTER_SCENE_PREDICATE=Object.freeze({address:0x5b1538});
// Cache only positive classifications of canonical immutable EXE identities.
// Mutable/foreign tables and accessor-backed addresses keep every original
// classification read. Actor table and unavailable-byte loads remain live.
const actorTableClasses=new WeakMap();
export function createNativeSceneCandidateQuery(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native scene candidates requires ${name}.`);const v=world[name](...args);if(v?.then)throw new Error(`Native scene candidates requires synchronous ${name}.`);return v;};
 const nil=v=>v===null||v===0;
 const signed=v=>{if(!Number.isInteger(v))throw new Error('Native scene candidates requires signed count/flags.');return v|0;};
 // Single DWORD accesses need no whole-vector accessor array. The heap still
 // validates the live owner, alignment and exact view bounds on every access.
 // An in-range slot of a live base allocation reads through its pointer slots.
 const at=(raw,index)=>{const slots=nativeRuntimePointerSlots(raw);if(slots&&Number.isInteger(index)&&index>=0&&index<slots.count)return slots.read(index*4);const heap=nativeRuntimeMemoryFor(raw);return heap?heap.readPointer(raw,index*4):raw[index];};
 const put=(raw,index,value)=>{const slots=nativeRuntimePointerSlots(raw);if(slots&&Number.isInteger(index)&&index>=0&&index<slots.count){slots.memory.writePointer(raw,index*4,value);return;}const heap=nativeRuntimeMemoryFor(raw);if(heap)heap.writePointer(raw,index*4,value);else raw[index]=value;};
 function allocate(size){const raw=call('allocateNativePetConstruction',Math.max(size>>>0,1));if(!nil(raw)){nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);return raw;}
  const s=call('getRawMemoryErrorState');s.parameter=String(size|0);s.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native scene candidate allocation failed.'),{nativeCode:s.code,parameter:s.parameter});}
 function reserve(vector,capacity){
  const old=vector.field0;vector.field8=capacity;const raw=allocate((capacity*4)>>>0),initial=signed(vector.field4);vector.field0=raw;
  for(let i=0;i<initial;i++)put(raw,i,null);
  const count=signed(vector.field4),destination=vector.field0;for(let i=0;i<count;i++)put(destination,i,at(old,i));
  if(!nil(old))call('freeNativePetConstruction',old);
 }
 function append(vector,read){
  const needed=(signed(vector.field4)+1)|0;if(needed>signed(vector.field8))reserve(vector,Math.max(1,(vector.field8*2)|0,needed));
  const count=(signed(vector.field4)+1)|0,raw=vector.field0;vector.field4=count;put(raw,count-1,null);put(raw,count-1,read());
 }
 function actorVirtual(actor,slot){
  const s=actor.execution,table=s.field0,cached=table&&actorTableClasses.get(table);
  // +240 (basket): Sprite_Bask 4cfdb0 and the class-query tables answer themselves; every other class here inherits Alpo 4b2670 (false).
  if(slot===0x240&&supportsNativeGoalTargetClassQuery(table,0x240))return createNativeGoalTargetClassQueries(world).invoke(actor,table,0x240);
  if(cached)return slot===0x240?0:slot===0x68?s.flag1c8:slot===0x1c?cached.mouse:slot===0xc?cached.character:cached.pet;
  const pet=isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address);
  const mouse=table===NATIVE_MOUSE_SPRITE_TABLES.root;
  const known=nativeEditorOutlineKind(table)||table===NATIVE_MINI_GAME_TABLES.root||(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))||isNativeEnchantedBoxTable(table)||isNativeFootprintTable(table)||table===NATIVE_BANNER_SPRITE_TABLES.root||mouse||table===NATIVE_HART_TABLES.root||nativeWeatherParticleKind(table)||nativeWeatherSpriteKind(table)||pet||([0x5b5510,0x5b7648,0x5bbe20,0x5b64c8].includes(table?.address)||isNativeUtilitySpriteSubclass(table))||isNativeAdoptionSpriteTable(table)||table===NATIVE_DOOR_TABLES.root||nativeAdoptionBackgroundKind(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativeCaseTable(table)||isNativeLairTable(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||nativeFamilyRoomBackgroundKind(table);
  if(known){
   const canonical=mouse||table===NATIVE_BANNER_SPRITE_TABLES.root||table===NATIVE_HART_TABLES.root||table===NATIVE_DOOR_TABLES.root||isNativeCaseTable(table)||nativeWeatherParticleKind(table)||nativeWeatherSpriteKind(table);
   if(canonical&&Object.isFrozen(table))actorTableClasses.set(table,{pet:Number(pet),mouse:Number(mouse),character:Number(mouse||pet||table.address===0x5b7648)});
   return slot===0x240?0:slot===0x68?s.flag1c8:slot===0x1c?Number(mouse):slot===0xc?Number(mouse||pet||table?.address===0x5b7648):Number(pet);
  }
  return call('invokeNativeSceneCandidateActorVirtual',actor,table,slot);
 }
 // Port addition (Fast weather): a parked weather particle answers +68 from its
 // byte +1c8 and 0 to the pet, kind, character and basket tests (its cached
 // class), read without its record (native-weather-dormancy.js).
 function predicate(filter,actor){
  const table=filter.field0;
  if(![0x5a76e0,0x5a799c,0x5b1538,0x5b63e4].includes(table?.address))return call('invokeNativeSceneCandidatePredicate',filter,table,0xc,actor);
  const dormancy=world.nativeWeatherDormancy,parked=dormancy!==undefined&&dormancy.parked(actor);
  if(parked){if(dormancy.unavailable(actor))return null;}
  else if(nil(actor)||(Number(actorVirtual(actor,0x68))&255))return null;
  //predicate table is reloaded AFTER the actor unavailable callback.
  const heap=nativeRuntimeMemoryFor(filter),raw=heap?.bytes(filter);
  const mode=raw?nativeByteDataView(raw).getInt32(12,true):signed(filter.fieldc);
  const invert=mode===2,next=filter.field0;
  const result=parked&&[0x5a76e0,0x5a799c,0x5b1538,0x5b63e4].includes(next?.address)?0:next?.address===0x5a76e0?actorVirtual(actor,0x10):next?.address===0x5a799c?actorVirtual(actor,0x1c):next?.address===0x5b1538?actorVirtual(actor,0xc):next?.address===0x5b63e4?actorVirtual(actor,0x240):call('invokeNativeSceneCandidatePredicate',filter,next,0x14,actor,0);
  return ((Number(result)&255)!==0)===!invert?actor:null;
 }
 //skip (port addition, Fast weather): a flat walk leaves out the children it
 //names, for a caller to which they are known to make no difference.
 function enumerate(scene,vector,filter,flags,skip=null){
  if(flags&16){flags^=16;vector.field4=0;}
  const before=signed(vector.field4),sceneCount=signed(scene.field114);
  if(sceneCount===0)return 0;
  const capacity=Math.max((before*2)|0,(sceneCount+before)|0);if(capacity>signed(vector.field8))reserve(vector,capacity);
  let recursive=Boolean(flags&2),single=-1;
  if(!recursive&&(flags&4)){
   const policy=signed(scene.field10c);
   if(policy===1){single=(signed(scene.field114)-1)|0;if(single<0)return 0;
    //The original unusually INCREMENTS across trailing null slots.
    const source=scene.field110;while(nil(at(source,single))){single=(single+1)|0;if(single<0)return 0;}
   }else if(policy<2)return 0;
   recursive=true;
  }else if(!recursive&&(flags&8)){
   if(signed(scene.field10c)!==3)return 0;recursive=true;
  }
  const retainNull=!recursive&&Boolean(scene.flag109)&&Boolean(flags&1);
  for(let i=single<0?0:single;i<signed(scene.field114)||single>=0;i++){
   const child=at(scene.field110,i);if(recursive&&nil(child)){if(single>=0)break;continue;}
   if(typeof skip==="function"&&single<0&&!retainNull&&skip(child))continue;
   const found=predicate(filter,child);
   if(retainNull)append(vector,()=>found);
   else if(!nil(found)){const source=scene.field110;append(vector,()=>at(source,i));}
   if(recursive){const current=at(scene.field110,i),nested=current.execution.field3430;if(nested.flag8)enumerate(nested,vector,filter,flags,skip);}
   if(single>=0)break;
  }
  return (signed(vector.field4)-before)|0;
 }
 function query(scene,output,filter,flags=0,skip=null){
  const temporary={field0:allocate(0),field4:0,field8:0};flags=signed(flags);
  if(flags&16){flags^=16;output.field4=0;}const before=signed(output.field4);
  let result;
  try{
   enumerate(scene,temporary,filter,flags,skip);
   if(temporary.field4!==0){const capacity=Math.max((output.field4*2)|0,(output.field4+temporary.field4)|0);if(capacity>output.field8)reserve(output,capacity);
    for(let i=0;i<temporary.field4;i++){const actor=at(temporary.field0,i);append(output,()=>actor);}}
   result=(signed(output.field4)-before)|0;
  }catch(error){if(Number.isInteger(error?.nativeCode)&&!nil(temporary.field0))call('freeNativePetConstruction',temporary.field0);throw error;}
  if(!nil(temporary.field0))call('freeNativePetConstruction',temporary.field0);return result;
 }
 //Host::Count4c13d0 and predicate vector count4ca0d0 allocate no output.
 function count(scene,filter,flags=0){
  if(signed(scene.field114)===0)return 0;
  let recursive=Boolean(flags&2),single=-1;
  if(!recursive&&(flags&4)){
   const mode=signed(scene.field10c);
   if(mode===1){single=(signed(scene.field114)-1)|0;if(single<0)return 0;const source=scene.field110;while(nil(at(source,single))){single=(single+1)|0;if(single<0)return 0;}}
   else if(mode<2)return 0;
   recursive=true;
  }else if(!recursive&&(flags&8)){if(signed(scene.field10c)!==3)return 0;recursive=true;}
  let result=0;
  if(single>=0){if(!nil(predicate(filter,at(scene.field110,single))))result=1;}
  else for(let i=0;i<signed(scene.field114);i++)if(!nil(predicate(filter,at(scene.field110,i))))result=(result+1)|0;
  if(recursive)for(let i=single>=0?single:0;single>=0||i<signed(scene.field114);i++){
   const actor=at(scene.field110,i);if(!nil(actor)&&actor.execution.field3430.flag8)result=(result+count(actor.execution.field3430,filter,flags))|0;
   if(single>=0)break;
  }
  return result;
 }
 return {query,enumerate,predicate,count,invokeActor:actorVirtual};
}
