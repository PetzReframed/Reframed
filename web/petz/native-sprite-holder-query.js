import {isNativeUtilitySpriteSubclass} from './native-utility-sprite-tables.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {isNativeLairTable} from './native-family-room-lair.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {isNativeCaseTable} from './native-case-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
//4aca60..4acbcc: cursor ownership precedes the direct scene Pet snapshot.
//33c4b5f20 bypasses that allocation only for a null input. Query rows borrow pets.
export function createNativeSpriteHolderQuery(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native holder query requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native holder query requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0;
 const pet=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),toy=t=>nativeStarterToyKind(t)||nativeAdoptionBallKind(t),known=t=>pet(t)||toy(t)||([0x5b5510,0x5b7648,0x5bbe20,0x5b64c8].includes(t?.address)||isNativeUtilitySpriteSubclass(t));
 function child(actor,table,slot,...args){if(world.invokeNativeGoalCandidateOwnerVirtual!==undefined)return call('invokeNativeGoalCandidateOwnerVirtual',actor,table,slot,...args);if(slot===0x21c&&(isNativeCaseTable(table)||isNativeLairTable(table)||table===NATIVE_MOUSE_SPRITE_TABLES.root||(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))||isNativeEnchantedBoxTable(table)))return actor.execution.field3c38;/*AlpoSprite::GetGrabbing 420960, exe export 4426*/if(slot===0x21c&&(nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);if(known(table)){if(slot===0x26c||slot===0x270)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);if(slot===0x21c)return actor.execution.field3c38;if(slot===0x100)return actor.execution.field32fc;}if(world.invokeUnknownNativeSpriteHolderVirtual===undefined)throw Error(`Native holder query requires invokeUnknownNativeSpriteHolderVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)}).`);return call('invokeUnknownNativeSpriteHolderVirtual',actor,table,slot,...args);}
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0'));
 function find(target,firstOnly=false){
  const heap=nativeRuntimeMemoryFor(target),bytes=call('getNativeSpriteHolderQueryStackBytes',28);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==28)throw Error('Native holder query requires shared target and28-byte scratch.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);for(const n of[0,12,16,20])views.pointers.add(n);const vector=views.record(0,12),frames=createNativeWorldFrameOutput(world);let allocated=false,predicate=null;
  const finish=result=>{heap.releaseStackStorage(raw);return result;};
  function freeVector(){allocated=false;if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);}
  try{
   vector.field0=null;vector.field4=0;vector.field8=0;const storage=call('allocateNativePetConstruction',1);
   if(nil(storage)){const state=call('getRawMemoryErrorState');state.parameter='0';state.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native holder allocation failed.'),{nativeCode:state.code});}
   vector.field0=storage;heap.bytes(storage).fill(0);allocated=true;
   let heldByCursor=target===cursor();if(!heldByCursor){const holder=child(target,target.execution.field0,0x21c);heldByCursor=holder===cursor();}
   if(heldByCursor){const result=cursor();freeVector();return finish(result);}
   predicate=frames.constructPredicate(views.record(12,16),0);predicate.field0=NATIVE_PET_SCENE_PREDICATE;createNativeSceneCandidateQuery(world).query(world.global66a820,vector,predicate,0,null,firstOnly);
   const retired=predicate;predicate=null;frames.destroyPredicate(retired);
   if(firstOnly){freeVector();return finish(null);}
   for(let index=0;index<vector.field4;index++){const actor=heap.readPointer(vector.field0,Math.imul(index,4));if(child(actor,actor.execution.field0,0x100)===target){const result=heap.readPointer(vector.field0,Math.imul(index,4));freeVector();return finish(result);}}
   freeVector();return finish(null);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(predicate)frames.destroyPredicate(predicate);if(allocated)freeVector();heap.releaseStackStorage(raw);}throw error;}
 }
 // ScriptSprite+3404b5f40..4b5f9e: the cursor uses the global owning
 // reference; other Pet/Prop targets expose their own live held reference.
 function held(actor,target){
  if(target===cursor()){
   const direct=world.global66a094,value=direct===undefined?world.global66a088?.fieldc:direct;
   if(value===undefined)throw Error('Native holder query requires global66a094 reference.');
   return value;
  }
  if((Number(child(actor,actor.execution.field0,0x26c,target))&255)!==0)return child(target,target.execution.field0,0x100);
  if((Number(child(actor,actor.execution.field0,0x270,target))&255)!==0)return child(target,target.execution.field0,0x100);
  return null;
 }
 function invoke(actor,table,slot,...args){if(pet(table)||table?.address===0x5b7648){if(slot===0x33c)return nil(args[0])?null:find(args[0]);if(slot===0x340)return held(actor,args[0]);}return child(actor,table,slot,...args);}
 return{find,held,invoke,child};
}
