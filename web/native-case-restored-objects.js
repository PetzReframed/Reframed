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
  const s=actor.execution;
  for(let i=0;i<2;i++){
   const target=nativeOberonSceneReferences(vector.field0)[i].fieldc;
   const ref=s[i===0?'field3d98':'field3da8'];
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
   s[i===0?'field3db8':'field3dbc']=index;
  }
 }
 function invoke(actor,table,slot,...args){
  if(isNativeCaseTable(table)&&slot===0x2e4)return restore(actor,...args);
  if(typeof world.invokeUnknownNativeCaseRestoredObjectsVirtual!=='function')throw Error('Native Case restore requires captured canonical table or explicit foreign virtual.');
  return world.invokeUnknownNativeCaseRestoredObjectsVirtual(actor,table,slot,...args);
 }
 return{restore,invoke};
}
