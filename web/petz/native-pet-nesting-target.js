import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
// Pet+8e0,57d8b0..57d916: the vector borrows its targets. Each call can change
// the vector; reload its storage before the next call and the final return.
export function createNativePetNestingTarget(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native nesting target requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native nesting target requires synchronous ${name}.`);return result;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0;
 function v(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(slot===0x21c||slot===0x33c)return createNativeSpriteHolderQuery(world).invoke(actor,table,slot,...args);if(slot===0x35c&&known(table))return createNativePetTargetGate(world).invoke(actor,table,slot,...args);return call('invokeUnknownNativeNestingTargetVirtual',actor,table,slot,...args);}
 const at=(vector,index)=>{const storage=vector.field0,heap=nativeRuntimeMemoryFor(storage);return heap?heap.readPointer(storage,Math.imul(index,4)):storage[index];};
 function select(actor,vector){
  if(vector.field4<=0)return null;
  let index=0;
  do{if(nil(v(at(vector,index),0x21c))&&!(Number(v(actor,0x35c,at(vector,index)))&255)&&nil(v(actor,0x33c,at(vector,index))))return at(vector,index);index++;}while(index<vector.field4);
  return null;
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x8e0)return select(actor,...args);return call('invokeUnknownNativeNestingTargetVirtual',actor,table,slot,...args);}
 return{select,invoke};
}
