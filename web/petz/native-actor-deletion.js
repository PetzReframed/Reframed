import {createNativeMiniGameBase} from './native-mini-game-base.js';
import {NATIVE_MINI_GAME_TABLES} from './native-mini-game-tables.js';
import {createNativeBirdFeeder,isNativeBirdFeederBirdTable} from './native-bird-feeder.js';
import {isNativeSnowSceneGoalUtilityTable} from './native-snow-scene-construction.js';
import {isNativeFootprintTable,createNativeFootprint} from './native-footprint.js';
import {isNativeEditorDrawPortTable,isNativeEditorIconsTable,NATIVE_EDITOR_MEMORY_VTABLE} from './native-editor-area-construction.js';
import {createNativeMemoryDestruction} from './native-memory-destruction.js';
import {createNativeTextureBitmap} from './native-texture-bitmap.js';
import {createNativeSurfaceDestruction} from './native-surface-destruction.js';
import {nativeEditorOutlineKind,createNativeEditorOutline} from './native-editor-outline.js';
import {isNativeUtilitySpriteTable} from './native-utility-sprite-tables.js';
import {createNativeGarmentSprite,isNativeGarmentSlot} from './native-garment-sprite.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeKitchenProp} from './native-kitchen-props.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeEnchantedBoxDestruction} from './native-enchanted-box-destruction.js';
import {createNativePetDestruction} from './native-pet-destruction.js';
import {NATIVE_PET_CONSTRUCTION_VTABLES} from './native-pet-construction.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeAdoptionToyDestruction} from './native-adoption-toy-destruction.js';
import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {isNativePictureFrameTable,createNativeFamilyRoomPictureFrame} from './native-family-room-picture-frame.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {createNativeCaseDestruction} from './native-case-destruction.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeMouseSpriteDestruction} from './native-mouse-sprite-destruction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {NATIVE_BANNER_SPRITE_TABLES} from './native-banner-sprite-construction.js';
import {NATIVE_HART_TABLES} from './native-hart-construction.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {NATIVE_UTILITY_SPRITE_VTABLES} from './native-pet-utility-sprites.js';
import {createNativeAlpoDestruction} from './native-alpo-destruction.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {nativeAdoptionBackgroundKind} from './native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundDestruction} from './native-adoption-background-destruction.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {createNativeAdoptionSpriteDestruction} from './native-adoption-sprite-destruction.js';
import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {createNativeBreedDeletion} from './native-breed-deletion.js';
import {nativeFamilyRoomBackgroundKind} from './native-family-room-background.js';
import {createNativeFamilyRoomBackgroundDestruction} from './native-family-room-background-destruction.js';
import {createNativeKitchenCabinet,isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
// Original root-slot scalar wrappers; preserve the caller's captured table.

export function createNativeActorDeletion(world){
 function* invokeTask(actor,table,slot,flags){
  if(slot===0){
   if(table===NATIVE_MINI_GAME_TABLES.root)return createNativeMiniGameBase(world).deleteActor(actor,flags); //593750
   if(isNativeEditorDrawPortTable(table)){createNativeSurfaceDestruction(world).destroy(actor);if(flags&1){if(typeof world.freeNativePetConstruction!=='function')throw Error('Native Editor draw-port deletion requires freeNativePetConstruction.');const result=world.freeNativePetConstruction(actor);if(result?.then)throw Error('Native Editor draw-port deletion requires synchronous free.');}return actor;} //Editor1000c710 -> XDrawPort464290

   if(table===NATIVE_EDITOR_MEMORY_VTABLE)return createNativeMemoryDestruction(world).deleteMemory(actor,flags); //Editor.env XMemory subclass 1f804 +0 10006300: ~XMemory, PetzDelete when flags&1
   if(isNativeEditorIconsTable(table)){createNativeTextureBitmap(world).destroy(actor,flags);return actor;} //Editor.env Petz5Filmstrip subclass 1f130 +0 100056d0: ~Petz5Filmstrip, PetzDelete when flags&1
   if(nativeEditorOutlineKind(table))return createNativeEditorOutline(world).deleteActor(actor,flags,table);
   if(table===NATIVE_PET_CONSTRUCTION_VTABLES.root)return yield* createNativePetDestruction(world).deletePetTask(actor,flags);
   if(isNativeGarmentSlot(table,0))return createNativeGarmentSprite(world).deleteActor(actor,flags); //garment module 10001540 (Flat) or 10001410 (More)
   if(nativeStarterToyKind(table)||nativeAdoptionBallKind(table))return createNativeAdoptionToyDestruction(world).deleteActor(actor,flags,table);
   if(isNativePictureFrameTable(table))return createNativeFamilyRoomPictureFrame(world).deleteActor(actor,flags,table);
   if(table===NATIVE_CASE_TABLES.root)return createNativeCaseDestruction(world).invoke(actor,table,slot,flags);
   if(table===NATIVE_MOUSE_SPRITE_TABLES.root)return createNativeMouseSpriteDestruction(world).invoke(actor,table,slot,flags);
   if(isNativeFootprintTable(table))return createNativeFootprint(world).destroy(actor,flags); //5bb078+0 ->4eadc0
   if(isNativeEnchantedBoxTable(table))return createNativeEnchantedBoxDestruction(world).deleteActor(actor,flags,table);
   if(nativeFamilyRoomToyKind(table))return createNativeFamilyRoomToyDestruction(world).deleteActor(actor,flags,table);
   // Utility/Lair4eadc0, Hart4e85c0 and Banner4b3ee0 call the same
   //4e85f0 ->Alpo4a6bf0 body, then their own displaced head/free.
   if(isNativeUtilitySpriteTable(table)||isNativeLairTable(table)||table===NATIVE_HART_TABLES.root||table===NATIVE_BANNER_SPRITE_TABLES.root||table===NATIVE_DOOR_TABLES.root||table===NATIVE_CURSOR_TABLES.root){createNativeAlpoDestruction(world).destroy(actor);createNativeReferenceHeadDestruction(world).destroy(actor.execution[table===NATIVE_HART_TABLES.root?'field3f80':table===NATIVE_BANNER_SPRITE_TABLES.root?'field3eb8':table===NATIVE_DOOR_TABLES.root?'field3c98':table===NATIVE_CURSOR_TABLES.root?'field3cd0':isNativeSnowSceneGoalUtilityTable(table)?'field3c68':'field3c60']);if(flags&1){if(typeof world.freeNativePetConstruction!=='function')throw Error('Native actor deletion requires freeNativePetConstruction.');const result=world.freeNativePetConstruction(actor);if(result?.then)throw Error('Native actor deletion requires synchronous freeNativePetConstruction.');}return actor;}

   if(nativeAdoptionBackgroundKind(table))return createNativeAdoptionBackgroundDestruction(world).deleteActor(actor,flags,table);
   if(isNativeAdoptionSpriteTable(table))return createNativeAdoptionSpriteDestruction(world).invoke(actor,table,slot,flags);
   const breed=getNativeBreedVtableEvidence(table);
   if(breed)return yield* createNativeBreedDeletion(world).invokeTask(actor,table,slot,flags);
   if(nativeFamilyRoomBackgroundKind(table))return createNativeFamilyRoomBackgroundDestruction(world).deleteActor(actor,flags,table);
   if(isNativeBirdFeederBirdTable(table))return createNativeBirdFeeder(world).deleteActor(actor,flags,table);
   if(nativeKitchenPropKind(table)==='westgopher')return createNativeKitchenProp(world,table).deleteActor(actor,flags,table); //Wild West captured4480 body
   if(nativeKitchenPropKind(table))return createNativeKitchenProp(world,table).deleteActor(actor,flags); //Kitchen 10001240/10001b70
   if(isNativeKitchenCabinetTable(table))return createNativeKitchenCabinet(world).deleteActor(actor,flags); //Kitchen 10003160 -> ~Sprite_Cabn 4df3d0
  }
  if(typeof world.invokeUnknownNativeActorDeletionVirtual!=='function')throw Error(`Native actor deletion requires recovered captured table/slot ${slot} (${table?.module?.container??'EXE'}:${Number.isInteger(table?.rva)?table.rva.toString(16):Number.isInteger(table?.address)?table.address.toString(16):'unknown'}, actor ${actor.nativeKind??actor.kind??'unknown'}).`);
  const result=world.invokeUnknownNativeActorDeletionVirtual(actor,table,slot,flags);
  if(result?.then)throw Error('Native actor deletion requires synchronous unknown virtual.');
  return result?.next?yield* result:result;
 }
 const invoke=(...args)=>runNativeSynchronousTask(invokeTask(...args));
 return{invoke,invokeTask};
}
