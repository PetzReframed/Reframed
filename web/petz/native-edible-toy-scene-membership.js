import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeLightFrameUpdate} from './native-light-frame-update.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeGarmentSprite,isNativeGarmentSlot} from './native-garment-sprite.js';

// EdibleSprite::Removed4edbe0..4edca4. The Case temporary is retired before
// rotation callbacks; native virtual110 retains its pre-getter root table.
// Leaving the Case's own Host (g_Case +0xc, then +3430) or the Clothes Closet's
// (g_CClo +3430) turns the toy to its grabbed X/Y/Z at once (+110 SetXYZRotation
// 47f530 with +31c/+320/+324) and re-poses it on its hold point (47f1a0).
export function createNativeEdibleToySceneMembership(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Edible scene membership requires ${name}.`);const value=world[name].call(world,...args);if(value?.then)throw new Error(`Native Edible scene membership requires synchronous ${name}.`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 const host=actor=>actor===null||actor===0?null:actor.execution.field3430;
 const invoke=(actor,table,slot,...args)=>{
  if(world.invokeNativeEdibleSceneVirtual!==undefined)return call('invokeNativeEdibleSceneVirtual',actor,table,slot,...args);
  if(isNativeGarmentSlot(table,slot))return createNativeGarmentSprite(world).invoke(actor,table,slot,...args); //the Pink Bow's own +31c
  if(nativeStarterToyKind(table)&&(slot===0x31c||slot===0x320))return 0;
  return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);
 };
 function removed(actor,scene,first,second){
  const ref=use('getPetStartupCaseReference',()=>createNativePetStartupWorldReferences(world).caseReference());
  let match=scene===host(ref.fieldc);
  if(!match){if(world.global66ab98===undefined)throw new Error('Native Edible scene membership requires global66ab98.');match=scene===host(world.global66ab98);}
  if(!match&&world.restoredClosets){for(const closet of world.restoredClosets.values())if(scene===host(closet)){match=true;break;}}
  const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}
  if(match){
   const s=actor.execution,table=s.field0,z=invoke(actor,table,0x324),y=invoke(actor,s.field0,0x320),x=invoke(actor,s.field0,0x31c);
   invoke(actor,table,0x110,x,y,z,1);
   use('popNativeEdibleScriptOnHoldPoint',a=>createNativeLightFrameUpdate(a,Object.assign(Object.create(world),createNativeLightFrameHost(world).hostServices)).popScriptOnHoldPoint(),actor);
   invoke(actor,s.field0,0x1ac,0);
  }
  return use('removeNativeEdibleToyBase',(a,target,one,two)=>createNativeToySceneMembership(world).removed(a,target,one,two),actor,scene,first,second);
 }
 return {removed};
}
