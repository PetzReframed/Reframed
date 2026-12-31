import {isNativeEditorAreaTable} from './native-editor-area-construction.js';
import {invokeNativeDesktopArea} from './native-desktop-area.js';
import {invokeNativeScreenSaverArea} from './native-screen-saver-area.js';
import {NATIVE_SPECIAL_AREA_TABLES} from './native-special-area-construction.js';
import {createNativeEditorAreaLifecycle} from './native-editor-area-lifecycle.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {createNativeSceneAreaVirtuals} from './native-scene-area-virtuals.js';
import {createNativeNurseryLifecycle} from './native-nursery-lifecycle.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeAdoptionBackgroundDestruction} from './native-adoption-background-destruction.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeFamilyRoomLifecycle} from './native-family-room-lifecycle.js';
import {createNativeAdoptionThumbnails} from './native-adoption-thumbnails.js';
import {createNativeAdoptionBackgroundConstruction} from './native-adoption-background-construction.js';
import {createNativeAdoptionBackgroundInitialization} from './native-adoption-background-initialization.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeAreaActivation} from './native-area-activation.js';
import {createNativeAdoptionAreaSprites} from './native-adoption-area-sprites.js';
import {isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {invokeNativePlaypenArea} from './native-playpen-area.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
// ENV RealGoTo10003140..100031b9 and RealExit100031c0..100031db.
// Inherited70/74 are tail dispatches4ad4b0/4ad4c0 through the LIVE78/7c.
// Thumbnail conversion remains explicit; sprite/base activation use recovered bodies.
export function createNativeAdoptionAreaLifecycle(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Adoption Area lifecycle requires ${name}.`);const value=world[name].call(world,...args);if(value?.then)throw new Error(`Native Adoption Area lifecycle requires synchronous ${name}.`);return value;};
 const baseEnter=area=>world.enterNativeArea4aefd0===undefined?createNativeAreaActivation(world).enter(area):call('enterNativeArea4aefd0',area);
 const baseExit=area=>world.exitNativeArea4af3c0===undefined?createNativeAreaActivation(world).exit(area):call('exitNativeArea4af3c0',area);
 const shell=()=>call('getShlGlobals');
 const adoption=()=>{if(!world.global66aac0)throw new Error('Native Adoption Area lifecycle requires constructed global66aac0.');return world.global66aac0.fieldc;};
 function enter(area){
  if(shell().flag1d&&shell().field368===0)shell().field370=20;
  else{const sample=call('nextRandom');if(!Number.isInteger(sample)||sample<0||sample>32767)throw new Error('Native Adoption Area lifecycle requires MSVCRT rand.');const ticks=(((sample>>2)%5)+15)*20;shell().field370=ticks;}
  if(world.loadNativeAdoptionPetBitmaps4de4b0===undefined)createNativeAdoptionThumbnails(world).load(adoption());else call('loadNativeAdoptionPetBitmaps4de4b0',adoption());
  if(world.enterNativeAdoptionSprite4ddd70===undefined)createNativeAdoptionAreaSprites(world).enter(adoption());else call('enterNativeAdoptionSprite4ddd70',adoption());
  return baseEnter(area);
 }
 function exit(area){if(world.killNativeAdoptionPets4de2b0===undefined)createNativeAdoptionAreaSprites(world).kill(adoption());else call('killNativeAdoptionPets4de2b0',adoption());return baseExit(area);}
 function createBackground(area,table){
  const raw=call('allocateNativePetConstruction',0x3c84);
  if(raw===null||raw===0){const error=call('getRawMemoryErrorState');error.parameter=String(0x3c84);error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native background allocation failed.'),{nativeCode:error.code,parameter:error.parameter});}
  nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);let actor;
  try{actor=createNativeAdoptionBackgroundConstruction(world).construct(raw,table.module);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
  nativeRuntimeMemoryFor(area).writePointer(area,0xc74,actor);
  return createNativeAdoptionBackgroundInitialization(world).initialize(actor,area.fieldaec);
 }
 function invoke(area,table,slot,...args){
  if(table===NATIVE_SPECIAL_AREA_TABLES.screenSaver)return invokeNativeScreenSaverArea(world,area,slot,...args);
  if(table===NATIVE_SPECIAL_AREA_TABLES.transitory&&world.desktopSceneAvailable)return invokeNativeDesktopArea(world,area,slot,...args);
  if(isNativePlaypenAreaTable(table))return invokeNativePlaypenArea(world,area,slot,...args);
  if(isNativeEditorAreaTable(table))return createNativeEditorAreaLifecycle(world).invoke(area,table,slot,...args);
  if(isNativeNurseryAreaTable(table))return createNativeNurseryLifecycle(world).invoke(area,table,slot,...args);
  if(isNativeSceneAreaTable(table))return createNativeSceneAreaVirtuals(world).invoke(area,table,slot,...args);
  if(isNativeFamilyRoomAreaTable(table))return createNativeFamilyRoomLifecycle(world).invoke(area,table,slot,...args);
  const env=isNativeAdoptionAreaTable(table),base=table===NATIVE_AREA_TABLES.root||table===NATIVE_AREA_TABLES.crib;
  if(env&&slot===0x8c)return createBackground(area,table);
  if(env&&slot===0x90){const child=area.fieldc74;if(child!==null&&child!==0){createNativeAdoptionBackgroundDestruction(world).deleteActor(child,1,(child.execution??child).field0);area.fieldc74=null;}return;}
  // Port addition: the Toy Case travels into the Adoption Center (+3c GetMoveCase) once constructed, while +54 GetShlMode and +40 GetMovePetz stay 0.
  if(env&&slot===0x3c)return world.global66ab54===null?0:1; //10002720
  if(env&&(slot===0x54||slot===0x40))return 0; //10002740/10002730
  if(env||base){
   if(slot===0x70)return invoke(area,area.field0,0x78);
   if(slot===0x74)return invoke(area,area.field0,0x7c);
   if(table===NATIVE_AREA_TABLES.crib&&(slot===0x78||slot===0x7c))return; //4098f0 RET
   if(table===NATIVE_AREA_TABLES.root&&slot===0x78)return baseEnter(area);
   if(table===NATIVE_AREA_TABLES.root&&slot===0x7c)return baseExit(area);
   if(env&&slot===0x78)return enter(area);
   if(env&&slot===0x7c)return exit(area);
  }
  return call('invokeUnknownNativeAdoptionAreaLifecycle',area,table,slot,...args);
 }
 return {enter,exit,invoke,hostServices:{invokeNativeAreaActivationVirtual:invoke,dispatchWorldSceneLifecycle:(area,slot)=>invoke(area,area.field0,slot)}};
}
