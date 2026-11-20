import {createNativePetCandidateSelection} from './native-pet-candidate-selection.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePetTargetGate} from './native-pet-target-gate.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
//Pet+834 FindAFoodProp 5718d0..571a4b: adjective-12 candidates (+380, a caller-cleaned
//varargs search) in the area, then in the Case when the Case is on this shelf (+350),
//first with 12 == 100, then with 12 >= 50. A Case candidate the pet refuses (+35c)
//falls through to the next search; the last one returns null instead.
export function createNativePetFoodProp(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native food prop requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native food prop requires synchronous ${name}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0||x===undefined,low=x=>(Number(x)&255)!==0;
 function child(actor,slot,...args){
  const table=actor.execution.field0;
  if(world.invokeNativePetFoodPropVirtual!==undefined)return call('invokeNativePetFoodPropVirtual',actor,table,slot,...args);
  if(known(table)&&slot===0x380)return createNativePetCandidateSelection(world).select(...args);
  if(known(table)&&slot===0x350)return createNativePetStartupWorldReferences(world).shelfHere();
  if(known(table)&&slot===0x35c)return createNativePetTargetGate(world).invoke(actor,table,slot,...args);
  return call('invokeUnknownNativePetFoodPropVirtual',actor,table,slot,...args);
 }
 //4e0950 builds the Case temporary; the search reads its target, then the body unlinks
 //it inline (neighbour writes only, 571953/5719e1). The second site also resets the
 //vtable (5a76ac) and self-links it.
 function inCase(actor,op,value,reset){
  const ref=createNativePetStartupWorldReferences(world).caseReference();let found;
  try{found=child(actor,0x380,actor,0,ref.fieldc,12,op,value,-1);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceLink(world).destroy(ref,0);throw error;}
  const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}
  if(reset){ref.field0={address:0x5a76ac};ref.field8=ref;ref.field4=ref;}
  return found;
 }
 function find(actor){
  let found=child(actor,0x380,actor,0,0,12,0,100,-1);
  if(!nil(found))return found;
  if(!low(child(actor,0x350)))return found;
  found=inCase(actor,0,100,false);
  if(!low(child(actor,0x35c,found))&&!nil(found))return found;
  const area=child(actor,0x380,actor,0,0,12,1,50,-1);
  if(!nil(area))return area;
  found=inCase(actor,1,50,true);
  return low(child(actor,0x35c,found))?null:found;
 }
 function invoke(actor,table,slot,...args){if(known(table)&&slot===0x834)return find(actor);return call('invokeUnknownNativePetFoodPropVirtual',actor,table,slot,...args);}
 return{find,invoke};
}
