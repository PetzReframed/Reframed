import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {getNativeGoalRegistry} from './native-behavior-registry.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
// Pet+7e0 520140 and +7e4 57e440. The two ten-slot scans deliberately
// differ: an empty owner slot is skipped; an empty target slot ends the scan.
export function createNativePetGoalSocialGate(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native goal social gate requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native goal social gate requires synchronous ${name}.`);return value;};
 const rows=actor=>nativePetTokenArray(actor.execution.field3d50.field14,'goal');
 function child(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(known(table)&&slot===0x10)return 1;return invoke(actor,table,slot,...args);}
 function targetOccupied(_actor,target){
  for(let i=0;i<10;i++){
   const row=rows(target)[i],id=row.field4;if(id===-1)return 0;
   const peer=row.field18.fieldc,priority=row.field38;
   if(peer!==null&&peer!==0){
    // Invalid IDs reach the original null-descriptor dereference; do not turn
    // corrupt state into a successful or silently rejected candidate.
    let descriptor=null;
    if(id>=0){const registry=world.getNativeGoalRegistry===undefined?getNativeGoalRegistry(world):call('getNativeGoalRegistry');if(id<registry.field4)descriptor=registry.field0[id];}
    if(low(descriptor.flag14)&&low(child(peer,0x10))&&(i===0||priority>=98))return 1;
   }
  }
  return 0;
 }
 function occupied(actor,target,action,force){
  if(action>=24&&action<=37||low(force))return 0;
  if(low(child(actor,0x7e4,target)))return 1;
  const captured=rows(actor);
  for(let i=0;i<10;i++){const row=captured[i],id=row.field4;if(id!==-1&&id!==65&&row.field38>=98&&(row.field8.fieldc===target||row.field18.fieldc===target))return 1;}
  return 0;
 }
 function invoke(actor,table,slot,...args){if(known(table)){if(slot===0x7e0)return occupied(actor,...args);if(slot===0x7e4)return targetOccupied(actor,...args);}if(slot===0x10)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args); //a toy, prop or Case target row: its IsThisAPet (57e487)
 return call('invokeUnknownNativePetGoalSocialGate',actor,table,slot,...args);}
 return{invoke,occupied,targetOccupied};
}
