import {hasNativeParticleChecks} from './native-weather-dormancy.js';
import {hasNativeAttachmentAlias} from './native-alpo-construction.js';
import {isNativeSceneAreaTable} from './native-scene-area-tables.js';
import {isNativePlaypenAreaTable} from './native-playpen-area-tables.js';
import {isNativeNurseryAreaTable} from './native-nursery-construction.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {isNativeFamilyRoomAreaTable} from './native-family-room-construction.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeSceneCandidateQuery,NATIVE_PET_SCENE_PREDICATE} from './native-scene-candidate-query.js';
import {createNativeWorldFrameOutput} from './native-world-frame-output.js';
import {NATIVE_GOAL_MANAGER_VTABLE} from './native-pet-managers.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {NATIVE_AREA_TABLES} from './native-area-construction.js';
import {NATIVE_DOWNLOAD_AREA_TABLES,isNativeAdoptionAreaTable} from './native-download-area-construction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeStoredActions} from './native-stored-actions.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStateGaze} from './native-pet-state-gaze.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetEmotions,NATIVE_EMOTION_MANAGER_VTABLE} from './native-pet-emotions.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {allocateNativeAutomaticBytes,canBorrowNativeSnapshot,nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,nativeHeapRecordHasDirectFields} from './native-actor-storage.js';
import {NATIVE_DOOR_TABLES} from './native-adoption-door.js';
import {NATIVE_CASE_TABLES} from './native-case-construction.js';
import {NATIVE_PET_EVENT_TABLE,nativePetEventRow,createNativePetEventInsertion} from './native-pet-event-insertion.js';
const areaTable=t=>t===NATIVE_AREA_TABLES.root||t===NATIVE_AREA_TABLES.crib||t===NATIVE_DOWNLOAD_AREA_TABLES.root||
 isNativePlaypenAreaTable(t)||isNativeAdoptionAreaTable(t)||isNativeFamilyRoomAreaTable(t)||
 isNativeNurseryAreaTable(t)||isNativeSceneAreaTable(t);
// During forced goal removal the result of Pet +358 is discarded. For a pet
// on the room floor this checks the cursor, takes a private snapshot of the
// scene's pets and reads their held sprites. A non-Area host needs a live
// cast. Custom allocators and virtuals can observe the walk even when forced.
const attachment=Object.freeze(['field3b64']);
export function canShortenHolderQuery(world,actor){
 if(world.nativePrivateHolderScene!==true||
    !canBorrowNativeSnapshot(nativeRuntimeMemoryFor(actor),world)||!hasNativeParticleChecks(world)||
    'invokeNativePetTargetRemovalVirtual' in world||
    ('getNativeSpriteHolderQueryStackBytes' in world&&
     Object.getOwnPropertyDescriptor(world,'getNativeSpriteHolderQueryStackBytes')?.value!==allocateNativeAutomaticBytes)||
    'invokeNativeGoalCandidateOwnerVirtual' in world||'invokeNativeSceneCandidateActorVirtual' in world||
    'invokeNativePetAreaExitVirtual' in world||'invokeUnknownNativeSpriteHolderVirtual' in world)return false;
 const s=actor.execution;
 if(!hasNativeAttachmentAlias(s)&&!nativeHeapRecordHasDirectFields(s,attachment))return false;
 const host=s.field3b64;
 return host!=null&&host===world.global66a820&&areaTable(host.field0);
}
// Pet/Cat/Dog/all32 +918=57e600..57e704. No EH handler: reached failures
// retain every completed prefix. Managers and held-object release require their
// real virtual bodies through invokeNativePetAreaExitVirtual(actor,receiver,
// capturedTable,slot,...args); no synthetic successful reset is installed.
// +3a0 is CharacterSprite::DetachSprites (4b6ee0): a held sprite is dropped
// into the current scene before the pet leaves (native-script-sprite-attachment.js).
export function createNativePetAreaExit(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw new Error(`Native Pet Area exit requires ${name}.`);const value=world[name](...args);if(value?.then)throw new Error(`Native Pet Area exit requires synchronous ${name}.`);return value;};
 const nil=v=>v===null||v===0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function invoke(actor,receiver,table,slot,...args){
  if(slot===0x10&&(table===NATIVE_DOOR_TABLES.root||table===NATIVE_CASE_TABLES.root))return 0; //4b2670
  if(receiver===actor&&known(table)){
   if(slot===0x84)return createNativeStackReset(actor,world).resetStack(...args);
   if(slot===0xbc)return createNativeStoredActions(actor,world).suppressNextAutoTransition();
   if(slot===0xb4)return createNativeLayeredActions(actor,world).resetLayeredAction(...args);
   if(slot===0xdc)return createNativePetStateGaze(actor,world).setGaze(...args);
   if(slot===0x100)return actor.execution.field32fc;
   if(slot===0x21c)return actor.execution.field3c38;
   if(slot===0x10)return 1;
   if(slot===0x260)return 0;
   if(slot===0x358)return restricted(actor,args[0]);
   if(slot===0x3a0)return createNativeScriptSpriteAttachment(world).drop(actor,...args); //CharacterSprite::DetachSprites 4b6ee0
   if(slot===0x3ac){invoke(actor,actor,actor.execution.field0,0xdc,0,null,0,2500,0);const controls=createNativeFudgerControls(actor,world);for(const offset of [0x408,0x4c0,0x578])controls.setAimTarget(offset,0);return;}
   if(slot===0x600){const s=actor.execution;s.flag3ea0=0;if(!nil(s.field48cc)){const ref=s.field48c0;if(!nil(ref.fieldc)){createNativeReferenceLink(world).detach(ref);ref.fieldc=null;}if(nil(s.field3384)||s.field3384===s.field48cc){if(nil(s.field48dc))return invoke(actor,actor,s.field0,0x3ac);return invoke(actor,actor,s.field0,0xdc,1,s.field48dc,0,2500,0);}}return;}
  }
  if(table===NATIVE_GOAL_MANAGER_VTABLE){
   if(slot===0x34){const owner=receiver.field10,blocked=invoke(owner,owner,owner.execution.field0,0x358,owner);if((Number(blocked)&255)&&!(Number(args[1])&255))return;for(let index=9;index>(args[0]|0);index--)if(receiver.field14[index].field4!==-1)invoke(actor,receiver,receiver.field0,0x24,index,0);return invoke(actor,receiver,receiver.field0,0x28);}
   if(slot===0x24)return createNativePettingCleanup(actor,world).deleteGoal(receiver,...args);
   if(slot===0x28){const owner=receiver.field10;if(owner.execution.field3ce4!==null&&owner.execution.field3ce4!==0)return call('printPettingGoals',owner,receiver);return;}
  }
  if(table?.address===NATIVE_PET_EVENT_TABLE.address&&slot===0&&world.invokeNativePetAreaExitVirtual===undefined)return createNativePetEventInsertion(world).destroy(receiver); //pet event row destructor
  if(table===NATIVE_EMOTION_MANAGER_VTABLE&&slot===4)return createNativePetEmotions(actor,world).initEmotions(receiver,...args);
  if(world.invokeNativePetAreaExitVirtual===undefined&&[0x10,0x260].includes(slot))return createNativeGoalTargetTypes(world).invoke(receiver,table,slot,...args);
  return call('invokeNativePetAreaExitVirtual',actor,receiver,table,slot,...args);
 }
 function holder(actor,target,firstOnly=false){
  if(nativeRuntimeMemoryFor(target)){const services=new Proxy(world,{get(object,key){if(key==='getNativeSpriteHolderQueryStackBytes'&&object[key]===undefined)return n=>new Uint8Array(n);if(key==='invokeUnknownNativeSpriteHolderVirtual'&&object[key]===undefined&&typeof object.invokeNativePetAreaExitVirtual==='function')return (receiver,table,slot,...args)=>call('invokeNativePetAreaExitVirtual',receiver,receiver,table,slot,...args);return Reflect.get(object,key);}});return createNativeSpriteHolderQuery(services).find(target,firstOnly);}
  const raw=call('allocateNativePetConstruction',1);if(nil(raw)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(new Error('Native Pet exit holder allocation failed.'),{nativeCode:error.code,parameter:error.parameter});}nativeRuntimeMemoryFor(raw).bytes(raw).fill(0);
  const vector={field0:raw,field4:0,field8:0},frames=createNativeWorldFrameOutput(world);let filter=null,result=null;
  const free=()=>{if(!nil(vector.field0))call('freeNativePetConstruction',vector.field0);};
  try{
   if(target===world.global66a338||invoke(target,target,target.execution.field0,0x21c)===world.global66a338)result=world.global66a338;
   else{filter=frames.constructPredicate({},0);filter.field0=NATIVE_PET_SCENE_PREDICATE;createNativeSceneCandidateQuery(world).query(world.global66a820,vector,filter,0);const retiring=filter;filter=null;frames.destroyPredicate(retiring);
    for(let i=0;i<vector.field4;i++){const rows=nativeRuntimeMemoryFor(vector.field0)?.pointerWords(vector.field0)??vector.field0,child=rows[i];if(invoke(child,child,child.execution.field0,0x100)===target){const live=nativeRuntimeMemoryFor(vector.field0)?.pointerWords(vector.field0)??vector.field0;result=live[i];break;}}
   }
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(filter!==null)frames.destroyPredicate(filter);free();}throw error;}free();return result;
 }
 function restricted(actor,target){
  if(nil(target))return 0;const carrying=holder(actor,target);if(!nil(carrying)&&(Number(invoke(carrying,carrying,carrying.execution.field0,0x10))&255))return 0;
  const state=target.execution;
  function cast(host){if(nil(host))return null;const t=host.field0;if(areaTable(t))return null;const h=nativeRuntimeMemoryFor(host),owner=(t===NATIVE_DOOR_TABLES.update||t===NATIVE_CASE_TABLES.host)&&h?createNativeActorStorage(h,h.owner(host)):actor;return world.castNativePetAreaExitHostAlpo===undefined?call('castNativeHost',owner,host,'AlpoSprite'):call('castNativePetAreaExitHostAlpo',host);}
  if(!nil(state.field3b64)&&!nil(cast(state.field3b64))){const container=cast(state.field3b64);if(!(Number(invoke(container,container,container.execution.field0,0x10))&255))return 1;}
  return Number(Boolean(Number(invoke(target,target,state.field0,0x260))&255));
 }
 function exit(actor){
  const s=actor.execution,v=(slot,...args)=>invoke(actor,actor,s.field0,slot,...args);
  v(0x84,2,5);v(0xbc);v(0xb4,0);v(0xb4,1);v(0xb4,2);
  let manager=s.field3d50;invoke(actor,manager,manager.field0,0x34,-1,1);
  const ref=s.field3cd0;if(!nil(ref.fieldc)){createNativeReferenceLink(world).detach(ref);ref.fieldc=null;}
  v(0x600);v(0x3a0,-1,666);manager=s.field3d54;invoke(actor,manager,manager.field0,4,actor);v(0x3ac);
  s.flag4920=1;s.field492c=0;
  const count=s.field4b4c,vector=s.field4b48,storage=vector.field0;
  if(count){const heap=nativeRuntimeMemoryFor(storage);for(let i=0;i<(count>>>0);i++){const token=heap?nativePetEventRow(storage,i):storage[i];invoke(actor,token,token.field0,0,0);}} //rows start at the vector's own (possibly interior) storage
  s.field4b4c=0;s.flag4b54=0;s.flag32a0=0;
  return createNativeSceneMembership(world).addToCurrent(world.global66a810,actor,-1);
 }
 return {exit,invoke,holder,restricted};
}
