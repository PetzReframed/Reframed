import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeKitchenProp} from './native-kitchen-props.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeEnchantedBoxDrawing} from './native-enchanted-box-drawing.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {createNativeTextureBitmapStorage} from './native-texture-bitmap.js';
import {createNativeTextureDrawing} from './native-texture-drawing.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
import {createNativeYarnDrawing} from './native-yarn-drawing.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createMenorahCalendarLighting} from './native-menorah-calendar.js';
import {isWideBeachWave} from './native-wide-beach-wave.js';
import {createWideBeachWaveDrawing} from './native-wide-beach-wave-drawing.js';

// Actor dispatch may construct a fresh toy drawing owner for every call.
// Texture services read the world's current hooks and keep geometry per blit.
const texturesByWorld=new WeakMap();
const menorahsByWorld=new WeakMap();
const wavesByWorld=new WeakMap();

// Alpo4ac7e0 uses the current Filmstrip WORD and constant253, ignoring flags.
// Mouse/Milk/Bone4cbdc0 forward directly to ScriptSprite481bb0, without the Pet gate.
export const isNativeToyDrawingTable=table=>Boolean(isNativeEnchantedBoxTable(table)||nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||table===NATIVE_MOUSE_SPRITE_TABLES.root||nativeStarterToyKind(table)||nativeAdoptionBallKind(table));
const owner=value=>value.execution?value:createNativeActorStorage(nativeRuntimeMemoryFor(value),nativeRuntimeMemoryFor(value).owner(value),'alpo');
export function drawNativeAlpoSprite(world,value,clip,bounds,destination){
  return drawAlpoFrame(world,value,clip,bounds,destination,true);
}
export function drawProjectedWeatherSprite(world,value,clip,bounds,destination){
  return drawAlpoFrame(world,value,clip,bounds,destination,false);
}
function drawAlpoFrame(world,value,clip,bounds,destination,observeMotion){
  const actor=owner(value),film=actor.execution.field3c24;if(film===null||film===0)return;
  if(isWideBeachWave(world,actor)){
    let waves=wavesByWorld.get(world);
    if(!waves){waves=createWideBeachWaveDrawing(world);wavesByWorld.set(world,waves);}
    return waves.draw(actor,clip,bounds,destination);
  }
  let view=film instanceof Uint8Array?createNativeTextureBitmapStorage(film):film;
  if(world.shadeWideRoomFixture)view=world.shadeWideRoomFixture(actor,view,view.field112);
  if(nativeFamilyRoomToyKind(actor.execution.field0)==='menorah'){
    let light=menorahsByWorld.get(world);
    if(!light){light=createMenorahCalendarLighting(()=>world.getNativeMenorahTime?.()??Date.now());menorahsByWorld.set(world,light);}
    view=light(view,view.field112);
  }
  // Presentation observes the actual unscaled SPR origin; custom drawing keeps its existing bounds anchor.
  if(observeMotion)world.nativeFrameMotion?.sprite?.(actor,destination,view,bounds,world.drawNativeBitmap===undefined&&world.drawNativeBitmapSpriteClipped===undefined&&world.blitNativeBitmapSpriteFrame===undefined);
  let textures=texturesByWorld.get(world);
  if(!textures){textures=createNativeTextureDrawing(world);texturesByWorld.set(world,textures);}
  if(world.nativePetPalettes)return world.nativePetPalettes.aroundSprite(actor,()=>textures.draw(view,view.field112,destination,bounds,clip,253));
  return textures.draw(view,view.field112,destination,bounds,clip,253);
}
export function createNativeToyDrawing(world){
 let petDrawing;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native toy drawing requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native toy drawing requires synchronous ${name}.`);return result;};
 const drawAlpo=(value,clip,bounds,destination,_flags)=>drawNativeAlpoSprite(world,value,clip,bounds,destination);
 function invoke(value,table,slot,...args){
  if(!isNativeToyDrawingTable(table))return call('invokeUnknownNativeToyDrawingVirtual',value,table,slot,...args);
  const actor=owner(value);
  if(slot===0x74){
   if(isNativeEnchantedBoxTable(table))return createNativeEnchantedBoxDrawing(world).draw(actor,...args);
   if(table===NATIVE_MOUSE_SPRITE_TABLES.root||nativeStarterToyKind(table))return (petDrawing??=createNativePetDrawing(world)).drawScript(actor,...args);
   if(nativeKitchenPropKind(table)==='fcarmor')return; //Fantasy Castle Sprite_Armor 10001e10 draws nothing
   if(nativeKitchenPropKind(table)==='salonclosetcase')return createNativeKitchenProp(world,table).draw(actor,...args); //Sprite_CClo::Draw 4e6e00
   if(['vaselid','atmonkey','atweather','fcarm','fcknight','salonweather'].includes(nativeKitchenPropKind(table))){const s=actor.execution;if(s.field3c24===null||s.field3c24===0||!(s.flag3c60&255))return;return drawAlpo(actor,...args);} //Sprite_StaticVaseLid 58b570; AsianTemple monkey 10001530 and weather 10001780 draw only while +3c60
   if(nativeKitchenPropKind(table)==='sink')return call('invokeUnknownNativeToyDrawingVirtual',actor,table,slot,...args); //Kitchen Sink Draw 100022a0: native-kitchen-prop-phases.js
   if(nativeNurseryPropKind(table)||['window','yardleaf','yardprop','atcloudy','fcbook','salondoor','saloncloudy','salontub','salonhandle','salonbubbles','salonsuds','salonhead'].includes(nativeKitchenPropKind(table))||['star','chew','toss','beach','ragdoll','plush','boom','crab','bttl','fthr','fbug','hoop','flag','snwb'].includes(nativeAdoptionBallKind(table)))return drawAlpo(actor,...args); //only Yarn overrides Draw4ac7e0
   return typeof world.drawNativeYarnBall10001790==='function'?call('drawNativeYarnBall10001790',actor,...args):createNativeYarnDrawing(world).draw(actor,...args);
  }
  if(slot===0x50){(petDrawing??=createNativePetDrawing(world)).afterDrawRegions(actor);return invoke(actor,actor.execution.field0,0x120,1);}
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState((Number(args[0])&255)!==0);
  return call('invokeUnknownNativeToyDrawingVirtual',actor,table,slot,...args);
 }
 return{drawAlpo,invoke};
}
