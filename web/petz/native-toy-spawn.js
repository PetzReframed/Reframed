import {NATIVE_TOY_RESOURCE_INVENTORY} from './native-toy-resource-inventory.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeAdoptionToyDestruction} from './native-adoption-toy-destruction.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeToyModuleEventSound,isNativeToyModuleEventSoundTable} from './native-toy-module-event-sound.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeToyUse} from './native-toy-use.js';
import {setNativeAlpoHolder,setNativeAlpoVelocity} from './native-toy-update-virtuals.js';
import {createNativeToyClassOverrides,isNativeToyClassOverride} from './native-toy-class-overrides.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {isNativeAutoRollingBallTable,NATIVE_AUTO_ROLLING_BALL_SLOTS} from './native-auto-rolling-ball.js';

// Runtime toy spawn shared by switchSprite+10 (56c6a0) and the State1/State12
// Hair Ball branch: a \Resource\Toyz path goes through DownloadInfo::Load463600
// (type2, selector0) and __RTDynamicCast(XDownload→ToySprite). Only modules the
// starter-toy platform constructs are spawned (including Stick's Sprite_Stic);
// any other toy stays an explicit spawnUnknownNativeToy boundary, not the silent
// "not in catalog" null the unmounted module would otherwise produce.
const toyz=new Set(NATIVE_TOY_RESOURCE_INVENTORY.map(row=>row.container).filter(name=>name.startsWith('Toyz/')).map(name=>name.toUpperCase()));
export function createNativeToySpawn(world,heap=null){
 const fail=n=>{throw new Error(`Native toy spawn requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const nil=value=>value===null||value===0||value===undefined;
 const text=path=>{if(typeof path==='string')return path.split('\0')[0];if(!(path instanceof Uint8Array)||path.indexOf(0)<0)fail('terminated ANSI path');return String.fromCharCode(...path.subarray(0,path.indexOf(0)));};
 const container=path=>text(path).replace(/^\\Resource\\/i,'').replaceAll('\\','/').toUpperCase();
 const spawnable=path=>toyz.has(container(path));
 function spawn(path){
  if(!spawnable(path))return call('spawnUnknownNativeToy',path);
  const loaded=world.loadNativeHostToyDownload===undefined?createNativeDownloadLoading(world,heap).load(2,path,0):call('loadNativeHostToyDownload',2,path,0);
  if(nil(loaded))return null;
  const table=loaded.execution?.field0??loaded.field0;
  return world.castNativeHostToyDownload===undefined&&(nativeStarterToyKind(table)||nativeAdoptionBallKind(table))?loaded:call('castNativeHostToyDownload',loaded,'XDownload','ToySprite');
 }
 // Inherited ToySprite/EdibleSprite bodies every spawnable module shares, plus
 // each module's +2a8 (module code, or the 4a8ce0 thunk) and the bodies it reaches.
 function toyVirtual(toy,table,slot,...args){
  if(world.invokeNativeSpawnedToyVirtual!==undefined)return call('invokeNativeSpawnedToyVirtual',toy,table,slot,...args);
  if(nativeStarterToyKind(table)||nativeAdoptionBallKind(table)){
   if(isNativeToyClassOverride(table,slot))return createNativeToyClassOverrides(world).virtual(toy,table,slot,...args); //Chew274, Toss19c/2ec, Beach19c, ragdoll bodies
   if(isNativeAutoRollingBallTable(table)&&NATIVE_AUTO_ROLLING_BALL_SLOTS.includes(slot))return createNativeToyUpdateVirtuals(world)(toy,table,slot,...args); //module bodies and PlayFoleySound 4a8ce0
   if((slot===0x198||slot===0x19c)&&nativeStarterToyKind(table))return createNativeToyUpdateVirtuals(world)(toy,table,slot,...args); //EdibleSprite 4ec6b0/4ec7a0
   if(slot===0x19c&&['star','yarn'].includes(nativeAdoptionBallKind(table)))return createNativeToyPickup(world,toyVirtual).release(toy,...args); //every Sprite_Ball module publishes ToySprite release4ebb50
   if(slot===0x208&&nativeAdoptionBallKind(table))return createNativeAlpoDrawPoint(toy,world).clip(); //4a83a0, reached by an unanimated release
   if(slot===0x2d8)return createNativeAdoptionStarterToyInitialization(world).invoke(toy,table,slot,...args); //4eb890
   if(slot===0x180)return toy.execution.field366c; //GetGrabCurs4206a0, used by Toy Closet pickup
   if(slot===0x18c)return toy.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]; //4206c0
   if(slot===0x38)return createNativeAlpoDrawPoint(toy,world).setDrawPoint(...args); //4a80a0
   if(slot===0x298)return setNativeAlpoVelocity(toy,...args); //4a89e0
   if(slot===0x220)return setNativeAlpoHolder(toy,world,...args); //4a86e0
   if(slot===0x274)return createNativeToyUse(world,toyVirtual).use(toy,...args); //4a88f0
   if(slot===0&&table.module)return createNativeAdoptionToyDestruction(world).deleteActor(toy,args[0],table);
   if(slot===0x2a8&&isNativeToyModuleEventSoundTable(table))return createNativeToyModuleEventSound(world,toyVirtual).handle(toy,table,...args);
   if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(toy,...args); //4a8c90
   if(slot===0x2ac)return createNativeAlpoEventSound(world,toyVirtual).surface(toy); //4a9320
   if(slot===0x34)return createNativeToyUpdateVirtuals(world)(toy,table,slot,...args); //48d490
   if(slot===0x27c){const bytes=nativeRuntimeMemoryFor(toy).bytes(toy,0x3bd0,8);return new DataView(bytes.buffer,bytes.byteOffset,8).getFloat64(0,true);} //420b50
  }
  return call('invokeUnknownNativeSpawnedToyVirtual',toy,table,slot,...args);
 }
 return {spawn,spawnable,toyVirtual};
}
