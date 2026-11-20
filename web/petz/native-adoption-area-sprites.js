import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeAdoptionGeometry} from './native-adoption-geometry.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {isNativeAdoptionSpriteTable} from './native-adoption-sprite-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
//Adpt AreaGoTo4ddd70, KillPetz4de2b0, Door Reset4e7c60.
export function createNativeAdoptionAreaSprites(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Adoption Area sprites require ${name}.`);const value=world[name].call(world,...args);if(value?.then)throw new Error(`Native Adoption Area sprites require synchronous ${name}.`);return value;};
 const nil=value=>value===null||value===0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeAdoptionAreaSpriteVirtual!==undefined)return call('invokeNativeAdoptionAreaSpriteVirtual',actor,table,slot,...args);
  if(table===NATIVE_DOOR_TABLES.root){
   if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);
   if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  }
  if(isNativeAdoptionSpriteTable(table)&&slot===0x1ac)return createNativeAdoptionGeometry(world).update(actor,...args);
  if(slot===0x6c&&isNativeBreedVtable(table))return createNativeActorRemoval(world).invoke(actor,table,slot,...args); //KillPetz: Pet +6c 4d3cd0
  return call('invokeUnknownNativeAdoptionAreaSpriteVirtual',actor,table,slot,...args);
 }
 function resetDoor(actor){
  const s=actor.execution,frames=createNativeFilmstripFrames(world);s.field3c60=0;s.flag3c65=0;
  createNativeFilmstripPlayback(world).reset(s.field3c24,0);
  const strip=s.field3c24;if(frames.find(strip,'DoorA')>=0)frames.select(strip,frames.find(strip,'DoorA'));
  const rectStrip=s.field3c24,table=s.field0,rectangle=frames.namedRectangle(rectStrip,{},'DoorA');
  invoke(actor,table,0x2c,rectangle);return invoke(actor,s.field0,0x1f8);
 }
 function enter(actor){resetDoor(actor.execution.field3d1c);return invoke(actor,actor.execution.field0,0x1ac,1);}
 function kill(actor){
  for(const key of ['field3ce4','field3cf4']){
   const ref=actor.execution[key],pet=ref.fieldc;if(nil(pet))continue;
   invoke(pet,pet.execution.field0,0x6c,1);
   if(!nil(ref.fieldc)){
    const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}
    ref.fieldc=null;
   }
  }
 }
 return {resetDoor,enter,kill,hostServices:{enterNativeAdoptionSprite4ddd70:enter,killNativeAdoptionPets4de2b0:kill}};
}
