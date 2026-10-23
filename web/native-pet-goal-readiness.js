import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {randomSample} from './goal-selection.js';

// Pet+7e8 520320..5203ce and +7f8 520600..520627. All three
// physiology values are captured before chance calls; failed early checks do
// not suppress the later checks or their shared RNG draws.
export function createNativePetGoalReadiness(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native goal readiness requires ${name}.`);const result=world[name].call(world,...args);if(result?.then)throw Error(`Native goal readiness requires synchronous ${name}.`);return result;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0;
 function child(actor,slot,...args){const table=actor.execution.field0;
  if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x2b8)return Number((randomSample(()=>call('nextRandom'))>>2)%100<args[0]);
  }
  return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);
 }
 function ready(actor){
  const first=child(actor,0x72c,actor,0),second=child(actor,0x72c,actor,1),third=child(actor,0x72c,actor,3);
  const a=first>20||low(child(actor,0x2b8,first));
  const b=second>20||low(child(actor,0x2b8,second));
  const c=third<50||low(child(actor,0x2b8,(100-third)|0));
  return Number(a&&b&&c);
 }
 function chance(actor){const elapsed=actor.execution.field3e1c;return elapsed<600?90:elapsed<1200?70:40;}
 function invoke(actor,table,slot,...args){if(known(table)){if(slot===0x7e8)return ready(actor);if(slot===0x7f8)return chance(actor);}return call('invokeUnknownNativePetGoalReadiness',actor,table,slot,...args);}
 return{ready,chance,invoke};
}
