import {createNativeBallzTextures} from './native-ballz-textures.js';
import {savePetPaint} from './pet-paint-storage.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeLoadInfoRows} from './native-breed-load-info.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE,NATIVE_SCENE_KIND_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativePetLnzLoading} from './native-pet-lnz-loading.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';

// DoRestorePetColor40ce00..40d1af and Ballz::RestoreColor4576b0..45770f.
// The three vectors borrow actors. The fallback deliberately restores EVERY
// SceneKind candidate once one matches the requested ID; it takes no portraits.
export function createNativePetColorRestore(world){
 const fail=n=>{throw Error(`Native pet color restore requires ${n}.`);},nil=x=>x===null||x===0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 function allocate(n){const p=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(!nil(p)){call('getNativeRuntimeMemory').bytes(p).fill(0);return p;}const e=call('getRawMemoryErrorState');e.parameter=String(n|0);e.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native pet color restore allocation failed.'),{nativeCode:e.code});}
 function resetBallz(node,actor){
  if(actor&&world.nativePetPaint?.size)savePetPaint(world,actor,{});
  // Paint can clear a fur texture or substitute the first remappable one.
  // Restore the painted slots from the coat before clearing the mask and taking the portrait.
  const textures=createNativeBallzTextures(actor,world);
  for(let i=0;i<512;i++){
   if(node.field78e9[i]&&i<node.field10e0)textures.loadSlot(node,i);
   node.field78e9[i]=0;
  }
  for(let i=14;i>=0;i--)node.field7aec[i]=-1;
  const own=node.field184,destination=own.fieldd7d4,source=own.fielddfd4;
  for(let i=0;i<512;i++)destination[i]=source[i];
  const live=node.field184;live.field35c0=live.field35c4;
 }
 function invoke(actor,slot,...args){const table=actor.execution.field0;
  if(world.invokeNativePetColorRestoreVirtual!==undefined)return call('invokeNativePetColorRestoreVirtual',actor,table,slot,...args);
  if(!isNativeBreedVtable(table)&&![0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address))fail('canonical PetSprite virtual');
  if(slot===0x474)return createNativePetPicture(world).capture(actor);
  if(slot===0x8fc)return createNativePetLnzLoading(actor,world).getBreedIndex();
  fail(`virtual ${slot.toString(16)}`);
 }
 function restore(index){
  const heap=call('getNativeRuntimeMemory'),supplied=call('getNativePetColorRestoreStackBytes',0x34);if(!(supplied instanceof Uint8Array)||supplied.length!==0x34)fail('52 automatic bytes');
  const raw=heap.registerStackStorage(supplied),views=createNativeHeapRecordViews(heap,raw);for(const at of[0,12,24,36,40,44])views.pointers.add(at);
  const vectors=[0,12,24].map(at=>views.record(at,12)),filter=views.record(36,16),frames=createNativeWorldFrameOutput(world),query=createNativeSceneCandidateQuery(world);let stage=-1,predicate=false;
  const at=(v,i)=>heap.readPointer(v.field0,i*4),release=(v,clear=true)=>{if(!nil(v.field0)){call('freeNativePetConstruction',v.field0);if(clear)v.field0=null;}};
  // Only the unmatched fallback tail inlines free(vector0) without clearing it.
  const cleanup=(preserveFirst=false)=>{while(stage>=0){const i=stage--;release(vectors[i],!preserveFirst||i!==0);}};
  const collect=(v,table,flags)=>{frames.constructPredicate(filter,0);filter.field0=table;filter.fieldc=0;predicate=true;const n=query.query(world.global66a820,v,filter,flags);predicate=false;frames.destroyPredicate(filter);return n;};
  try{
   for(let i=0;i<2;i++){const v=vectors[i];v.field0=null;v.field4=0;v.field8=0;v.field0=allocate(0);stage=i;}
   const id=nativeLoadInfoRows(world.global66aa00)[index].field0&65535,v=vectors[2];v.field0=null;v.field4=0;v.field8=8;v.field0=allocate(32);stage=2;
   const count=collect(v,NATIVE_PET_SCENE_PREDICATE,2),captured=v.field0;let found=0;
   for(;found<count;found++){const actor=heap.readPointer(captured,found*4);if(!nil(actor)&&(actor.execution.field3694&65535)===id)break;}
   if(found===count){cleanup();heap.releaseStackStorage(raw);return;}
   const direct=vectors[0],directResult=collect(direct,NATIVE_PET_SCENE_PREDICATE,0);let selected=-1;
   if(directResult!==0){const n=direct.field4,storage=direct.field0;for(let i=0;i<n;i++){const actor=heap.readPointer(storage,i*4);if(!nil(actor)&&(actor.execution.field3694&65535)===id){selected=i;break;}}}
   let preserveFirst=false;
   if(selected>=0){
    const target=at(direct,selected);
    resetBallz(target.execution.field3080,target);
    invoke(at(direct,selected),0x474,243);
    const row=invoke(at(direct,selected),0x8fc,1),storage=world.global66aa10,actor=at(direct,selected),info=actor.execution.field4b64,registry=call('getNativePetRegistry');
    registry.assignInfo(registry.referenceRows(storage)[row],info);
   }else{
    preserveFirst=true;const fallback=vectors[1],result=collect(fallback,NATIVE_SCENE_KIND_PREDICATE,0);
    if(result!==0){const n=fallback.field4,storage=fallback.field0;let match=false;for(let i=0;i<n;i++){const actor=heap.readPointer(storage,i*4);if(!nil(actor)&&(actor.execution.field3694&65535)===id){match=true;break;}}
     if(match){preserveFirst=false;let i=0;do{const target=at(fallback,i);resetBallz(target.execution.field3080,target);i++;}while(i<fallback.field4);}}
   }
   cleanup(preserveFirst);heap.releaseStackStorage(raw);
   return selected>=0; // Only a direct restore took a new portrait.
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicate)frames.destroyPredicate(filter);cleanup();heap.releaseStackStorage(raw);}throw error;}
 }
 return{restore,resetBallz};
}
