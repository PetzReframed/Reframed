import {createNativePetInteractionHistory} from './native-pet-interaction-history.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
//Pet+7ec520630..5206e6; Trait+1845b6c0..45b6d4.
export function createNativePetCursorInteraction(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native cursor interaction requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native cursor interaction requires synchronous ${name}.`);return value;};
 const pointer=(o,n)=>{const h=nativeRuntimeMemoryFor(o);return h?h.readPointer(o,n):o[`field${n.toString(16)}`];},scalar=(o,n)=>{const h=nativeRuntimeMemoryFor(o);if(!h)return o[`field${n.toString(16)}`];const b=h.bytes(o,n,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);};
 function child(actor,table,slot,...args){if(world.invokeNativeCursorInteractionVirtual!==undefined)return call('invokeNativeCursorInteractionVirtual',actor,table,slot,...args);return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);}
 function react(actor){const clock=world.nextUnixTime;if(typeof clock!=='function')throw Error('Native cursor interaction requires nextUnixTime.');const now=()=>{const value=clock.call(world,null);if(value?.then||!Number.isInteger(value))throw Error('Native cursor interaction requires synchronous time_t.');return value;};const first=now(),old=scalar(actor.execution.field4b64,0x30),days=Math.trunc(((first-old)|0)*0.000011574074074074073)|0;
  if(days>0){const info=actor.execution.field4b64,traits=pointer(info,0x9b0),amount=scalar(info,0x18),target=nativePetzInfoTraits(traits)[7],table=target.field0;if(world.invokeNativeCursorInteractionTraitVirtual!==undefined)call('invokeNativeCursorInteractionTraitVirtual',target,table,0x18,amount);else if(table?.address===0x5a95bc){const value=target.field4,captured=target.field0;createNativePetBiorhythmUpdate(world).traitVirtual(target,captured,0x10,(value-amount)|0);}else call('invokeUnknownNativeCursorInteractionTraitVirtual',target,table,0x18,amount);child(actor,actor.execution.field0,0x72c,actor,7);}
  const table=actor.execution.field0,info=actor.execution.field4b64,traitValue=child(actor,table,0x72c,actor,7),history=pointer(info,0x5bb78);if(world.recordNativePetInteractionHistory4ee5a0===undefined)createNativePetInteractionHistory(world).record(history,0x504c4159,(100-traitValue)|0,60);else call('recordNativePetInteractionHistory4ee5a0',history,0x504c4159,(100-traitValue)|0,60);
  const firstStamp=now();actor.execution.field4b64.field30=firstStamp;const secondStamp=now();actor.execution.field4b64.field44=secondStamp;
 }
 function invoke(actor,table,slot,...args){if(slot===0x7ec&&(isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address)))return react(actor,...args);return call('invokeUnknownNativeCursorInteractionVirtual',actor,table,slot,...args);}
 return{react,invoke};
}
