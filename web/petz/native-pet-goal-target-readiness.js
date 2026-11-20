import {createNativePetFoodPreference} from './native-pet-food-preference.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativeDramaTargetValue} from './native-drama-target-value.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {randomSample} from './goal-selection.js';
// Pet+7f05203d0 and+7f45204d0. Target is captured once; owner, target and
// Drama tables are reloaded at each actual call. No inferred generic nonPet slots.
export function createNativePetGoalTargetReadiness(world){
 const call=(name,...args)=>{if(name==='invokeNativeGoalTargetDramaVirtual'&&world[name]===undefined)return createNativeDramaTargetValue(world).invoke(...args);if(typeof world[name]!=='function')throw Error(`Native target readiness requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native target readiness requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite')),cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function virtual(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if([0x26c,0x10,0x20,0x1c].includes(slot))return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);if(known(table)){if(slot===0x4dc)return createNativePetFoodPreference(world).invoke(actor,table,slot,...args);if(slot===0x760)return createNativePetGoalTargetInfo(world).invoke(actor,table,slot,...args);if(slot===0x414||slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);if(slot===0x2b8)return((randomSample(()=>call('nextRandom'))>>2)%100)<args[0];}return call('invokeUnknownNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);}
 function willing(actor,target){
  if(nil(target)||target===empty())return true;
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native target readiness requires shared actor.');const bytes=call('getNativePetGoalTargetReadinessStackBytes',16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native target readiness requires16-byte scratch.');
  const raw=heap.registerStackStorage(bytes),output=createNativeHeapRecordViews(heap,raw).record(0,16);const finish=r=>{heap.releaseStackStorage(raw);return r;};
  try{virtual(actor,0x760,target,output,0);const score=output.field0;if(score<50&&low(virtual(actor,0x2b8,(100-score)|0)))return finish(false);
   if(low(virtual(actor,0x26c,target))){for(const category of[2,4,6,8,10]){const drama=actor.execution.field3d54,table=drama.field0;if(call('invokeNativeGoalTargetDramaVirtual',drama,table,0x1c,category,target)>50)return finish(false);}}
   return finish(true);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function avoid(actor,target){
  if(nil(target))return false;
  if(virtual(actor,0x414,actor,9)<=50)return false;
  const hungry=virtual(actor,0x72c,actor,1)>90;
  if(target===cursor()&&(hungry||low(virtual(actor,0x2b8,10)))&&low(virtual(actor,0x2b8,25)))return true;
  if(virtual(target,0x18c,12)>0)return !low(virtual(actor,0x4dc,target));
  if(low(virtual(target,0x20))){if(virtual(target,0x18c,29)>0)return false;if(virtual(target,0x18c,31)>0)return false;return virtual(actor,0x2b8,50);}
  if(low(virtual(target,0x1c)))return virtual(actor,0x2b8,90);
  if(!low(virtual(target,0x10)))return false;
  const pet=known(target.execution.field0)?target:call('castNativeGoalReadinessTargetToPet',target,0,0x63bfb0,0x6477a0,0);
  return virtual(actor,0x414,pet,9)<=50;
 }
 function invoke(actor,table,slot,...args){if(known(table)){if(slot===0x7f0)return willing(actor,...args);if(slot===0x7f4)return avoid(actor,...args);}return call('invokeUnknownNativePetGoalTargetReadiness',actor,table,slot,...args);}
 return{invoke,willing,avoid};
}
