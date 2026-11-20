import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeScriptSpriteSelection} from './native-script-sprite-selection.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeReferenceLink,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE} from './native-reference-link.js';

// Pet+610577840..5779f0. The biorhythm owner supplies its actual Trait+14
// dispatcher; unknown owner tables remain explicit. Normal retirement leaves
// dead automatic reference bytes intact; native exception unwind destroys it.
export function createNativePetProximityBiorhythm(world,traitVirtual){
 const fail=x=>{throw Error(`Native pet proximity biorhythm requires ${x}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);return world[name](...args);};
 const low=x=>Number(x)&255;
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address??t);
 function child(actor,table,slot,...args){
  if(world.invokeNativePetProximityVirtual!==undefined)return call('invokeNativePetProximityVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x424)return createNativeScriptSpriteSelection(world).invoke(actor,table,slot,...args);
   if(slot===0x328)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x2b8)return createNativePetGoalPause(world).child(actor,table,slot,...args);
  }
  return call('invokeNativePetProximityVirtual',actor,table,slot,...args);
 }
 function affect(actor,flag){
  const heap=nativeRuntimeMemoryFor(actor)??fail('shared heap actor');
  const raw=heap.registerStackStorage(new Uint8Array(48)),views=createNativeHeapRecordViews(heap,raw);
  for(const at of[0,4,8,12])views.pointers.add(at);
  const ref=views.record(0,16),ownRect=views.record(16,16),peerRect=views.record(32,16),links=createNativeReferenceLink(world);
  ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=NATIVE_CHARACTER_REFERENCE_LINK_VTABLE;
  const v=(slot,...args)=>child(actor,actor.execution.field0,slot,...args);
  const retire=()=>{const previous=ref.field4;if(previous!==ref){previous.field8=ref.field8;ref.field8.field4=ref.field4;}};
  try{
   if(low(v(0x424,ref,-1))){
    const peer=ref.fieldc;
    if(peer===null||peer===0){links.destroy(ref,0);heap.releaseStackStorage(raw);return;}
    v(0x328,ownRect,actor);v(0x328,peerRect,peer);
    if(ownRect.field0<peerRect.field8&&ownRect.field4<peerRect.fieldc&&ownRect.field8>peerRect.field0&&ownRect.fieldc>peerRect.field4){
     const active=low(flag),amount=active?5:1;
     for(const index of[3,5]){
      if((active&&low(v(0x2b8,20)))||low(v(0x2b8,1))){
       const trait=nativePetzInfoTraits(peer.execution.field4b64.field9b0.field0)[index],table=trait.field0;
       if(typeof traitVirtual!=='function')fail('Trait virtual dispatcher');
       traitVirtual(trait,table,0x14,amount);
      }
     }
    }
   }
   retire();heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){links.destroy(ref,0);heap.releaseStackStorage(raw);}throw error;}
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x610)return affect(actor,args[0]);return call('invokeUnknownNativePetProximityVirtual',actor,table,slot,...args);}
 return{affect,invoke,child};
}
