import {isNativeCaseTable} from './native-case-construction.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeOberonSceneReferences} from './native-oberon-construction.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
// Case+2e4,4e3e20..4e3efa. A nonempty saved vector supplies exactly two
// retained slots. Count is only the initial gate; backing reloads per slot.
// Missing registry IDs deliberately yield captured registry count, not -1.
export function createNativeCaseRestoredObjects(world){
 const links=createNativeReferenceLink(world);
 function restore(actor,vector){
  if(vector.field4===0)return;
  const s=actor.execution,slots=world.nativeCaseSlots; //port addition: every logical slot (PETZ_MAX_PETS, native-case-slots.js)
  const before=slots?Array.from({length:slots.max},(_,k)=>slots.target(s,k)).filter(p=>p!==null):null;
  for(let i=0;i<(slots?slots.max:2);i++){
   if(i>=2&&i>=vector.field4){links.assign(slots.ref(s,i),null);slots.setIndex(s,i,-1);continue;} //a slot the saved vector has no row for is empty
   const target=nativeOberonSceneReferences(vector.field0)[i].fieldc;
   const ref=i>=2?slots.ref(s,i):s[i===0?'field3d98':'field3da8'];
   links.assign(ref,target);
   const live=ref.fieldc;let index=-1;
   if(live!==null){
    const count=world.global66aa04;
    if(!Number.isInteger(count))throw Error('Native Case restore requires global66aa04.');
    index=0;
    if(count>0){
     const id=live.execution.field3694&0xffff;
     const rows=nativeLoadInfoRows(world.global66aa00);
     while(index<count&&(rows[index].field0&0xffff)!==id)index++;
    }
   }
   if(i>=2)slots.setIndex(s,i,index);else s[i===0?'field3db8':'field3dbc']=index;
  }
  // Port addition (owner choice, 2026-11-03; PETZ_MAX_PETS): a pet that held a slot before this
  // restore and lost it (the Adoption Center's two-row vector after Adopt Now, or its empty rows)
  // is still out, so it takes the first free slot, in its old order. At 2 slots nothing changes.
  if(slots)for(const pet of before){
   let held=false;for(let k=0;k<slots.max&&!held;k++)held=slots.target(s,k)===pet;if(held)continue;
   const k=slots.firstEmpty(s);if(k<0)break;links.assign(slots.ref(s,k),pet);
   const count=world.global66aa04,id=pet.execution.field3694&0xffff,rows=count>0?nativeLoadInfoRows(world.global66aa00):[];let index=0;
   while(index<count&&(rows[index].field0&0xffff)!==id)index++;slots.setIndex(s,k,index);
  }
 }
 function invoke(actor,table,slot,...args){
  if(isNativeCaseTable(table)&&slot===0x2e4)return restore(actor,...args);
  if(typeof world.invokeUnknownNativeCaseRestoredObjectsVirtual!=='function')throw Error('Native Case restore requires captured canonical table or explicit foreign virtual.');
  return world.invokeUnknownNativeCaseRestoredObjectsVirtual(actor,table,slot,...args);
 }
 return{restore,invoke};
}
