import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
// Alpo+26c420b10 forwards to the target's live+10, preserving its byte return.
// Native boolean bodies4cfdb0/4b2670 are mapped per verified class slot.
export function createNativeGoalTargetTypes(world){
 const pet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const utility=t=>[0x5b5510,0x5b7648,0x5bbe20,0x5b64c8].includes(t?.address);
 const toy=t=>nativeStarterToyKind(t)||nativeAdoptionBallKind(t);
 const known=t=>pet(t)||utility(t)||toy(t);
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native goal target types requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native goal target types requires synchronous ${name}.`);return value;};
 function invoke(actor,table,slot,...args){
  if(known(table)){
   if(slot===0x26c||slot===0x270){const target=args[0];if(target===null||target===0)return 0;const captured=target.execution.field0,query=slot===0x26c?0x10:0x1c;return world.invokeNativeGoalCandidateOwnerVirtual===undefined?invoke(target,captured,query):call('invokeNativeGoalCandidateOwnerVirtual',target,captured,query);}
   if(slot===0x188){if(pet(table)||toy(table))return actor.execution.field3692&65535;if(table?.address===0x5b64c8)return 100;if(table?.address===0x5bbe20)return 211;}
   if(slot===0x10)return Number(pet(table));
   if(slot===0x1c)return 0;
   if(slot===0x20)return Number(Boolean(toy(table)));
   if(slot===0x214)return actor.execution.flag3667;
   if(slot===0x260||slot===0x264)return 0;
  }
  return call('invokeUnknownNativeGoalTargetTypes',actor,table,slot,...args);
 }
 return{invoke};
}
