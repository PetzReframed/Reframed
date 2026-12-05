import {nativeEditorOutlineKind} from './native-editor-outline.js';
import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativeFootprintTable} from './native-footprint.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeWeatherSpriteKind} from './native-weather-sprite-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {nativeCatFishAvailable} from './native-cat-fish-food.js';
// Alpo+26c420b10 forwards to the target's live+10, preserving its byte return.
// Native boolean bodies4cfdb0/4b2670 are mapped per verified class slot.
// The table predicates read only module registries, so they are shared; a
// factory then allocates only its own call and invoke.
const pet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
const utility=t=>([0x5b5510,0x5b7648,0x5bbe20,0x5b64c8].includes(t?.address)||isNativeUtilitySpriteSubclass(t));
const toy=t=>nativeStarterToyKind(t)||nativeAdoptionBallKind(t)||nativeFamilyRoomToyKind(t)||isNativePictureFrameTable(t)||isNativeEnchantedBoxTable(t);
const prop=t=>(nativeNurseryPropKind(t)||nativeKitchenPropKind(t)||isNativeKitchenCabinetTable(t))||nativeEditorOutlineKind(t)||t===NATIVE_MOUSE_SPRITE_TABLES.root||t===NATIVE_BANNER_SPRITE_TABLES.root||isNativeFootprintTable(t)||t===NATIVE_HART_TABLES.root||t===NATIVE_DOOR_TABLES.root||isNativeAdoptionSpriteTable(t)||nativeAdoptionBackgroundKind(t)||nativeWeatherParticleKind(t)||nativeWeatherSpriteKind(t);
// Every predicate is total and reads only registries, so the order of this
// disjunction (toys and pets first, the usual tables) cannot change it.
const known=t=>toy(t)||pet(t)||prop(t)||utility(t)||nativeFamilyRoomBackgroundKind(t)||isNativeLairTable(t)||isNativeCaseTable(t);
// +188 (GetType) of a known table: its constant, NATIVE_GOAL_TARGET_TYPE_FIELD
// for the actor's +3692 WORD, or null when the table has no verified body.
export const NATIVE_GOAL_TARGET_TYPE_FIELD=-1;
function knownType188(table){if(table===NATIVE_MOUSE_SPRITE_TABLES.root)return 300;if((nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table)))return 0xd1;if(nativeEditorOutlineKind(table))return 0xd1;/*Editor Sprite_Outline 10001360*//*Nursery Window/Mobile local mov ax,0xd1*/if(table?.address===0x5b0040)return 0xcf;/*Sprite_Hole49b9a0*/if(isNativeFootprintTable(table))return 205;if(table===NATIVE_HART_TABLES.root)return 206;if(table===NATIVE_DOOR_TABLES.root)return 204;if(isNativeAdoptionSpriteTable(table))return 200;if(nativeAdoptionBackgroundKind(table)||nativeWeatherParticleKind(table)||nativeWeatherSpriteKind(table))return 209;if(isNativeCaseTable(table))return 201;if(isNativeLairTable(table))return 208;if(nativeFamilyRoomBackgroundKind(table))return 209;if(pet(table)||toy(table))return NATIVE_GOAL_TARGET_TYPE_FIELD;if(table?.address===0x5b64c8)return 100;if(table?.address===0x5bbe20||isNativeUtilitySpriteSubclass(table))return 211;return null;}
// The +188 body invoke() runs for this table, as knownType188 reports it;
// null when invoke() reaches invokeUnknownNativeGoalTargetTypes. It reads
// only module registries, never the actor or world. Every table for which
// knownType188 has a type other than 0xcf (the Sprite_Hole address) is one of
// known's tables, so known is evaluated only for that address.
export function nativeGoalTargetType188(table){
 if(table===NATIVE_BANNER_SPRITE_TABLES.root)return 101;
 const type=knownType188(table);
 return type===0xcf&&!known(table)?null:type;
}
export function createNativeGoalTargetTypes(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native goal target types requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native goal target types requires synchronous ${name}.`);return value;};
 function invoke(actor,table,slot,...args){
  if(table===NATIVE_BANNER_SPRITE_TABLES.root&&slot===0x188)return 101; //4b3ec0
  if(known(table)){
   if(slot===0x26c||slot===0x270){const target=args[0];if(target===null||target===0)return 0;const captured=target.execution.field0,query=slot===0x26c?0x10:0x1c;return world.invokeNativeGoalCandidateOwnerVirtual===undefined?invoke(target,captured,query):call('invokeNativeGoalCandidateOwnerVirtual',target,captured,query);}
   if(slot===0x188){const type=knownType188(table);if(type===NATIVE_GOAL_TARGET_TYPE_FIELD)return actor.execution.field3692&65535;if(type!==null)return type;}
   if(slot===0xc)return Number(pet(table)||table===NATIVE_MOUSE_SPRITE_TABLES.root||table?.address===0x5b7648); //GetIsChrz: CharacterSprite 4cfdb0
   if(slot===0x10)return Number(pet(table));
   if(slot===0x1c)return Number(table===NATIVE_MOUSE_SPRITE_TABLES.root);
   if(slot===0x20)return Number(Boolean(toy(table)));
   if(slot===0x214)return actor.execution.flag3667;
   if(slot===0x260&&nativeFamilyRoomToyKind(table)==='seed')return actor.execution.flag3c70&255; //Sprite_Seed::GetRooted 4a2690
   if(slot===0x260&&nativeKitchenPropKind(table)==='westtrough')return 1; //Fixed water source uses the rooted-food exception without permitting pickup.
   if(slot===0x260&&world.nativeCatsEatFish===true&&nativeCatFishAvailable(actor))return 1; //Eat in its Bowl Host without making the fish grabbable.
   if(slot===0x264&&nativeFamilyRoomToyKind(table)==='bfly')return 1; //Flowers 10001330 GetNonGrabbableFlyingSprite
   if(slot===0x264&&nativeAdoptionBallKind(table)==='crab')return 1; //Hermit Crab 10001350
   if(slot===0x260||slot===0x264)return 0;
  }
  if(typeof world.invokeUnknownNativeGoalTargetTypes!=='function')throw Error(`Native goal target types requires invokeUnknownNativeGoalTargetTypes (slot0x${slot.toString(16)}, table ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)}).`);
  return call('invokeUnknownNativeGoalTargetTypes',actor,table,slot,...args);
 }
 return{invoke};
}
