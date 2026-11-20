import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativePetStateEnterDoor} from './native-pet-state-enter-door.js';
import {createNativePetBasketHelpers} from './native-pet-basket-helpers.js';
import {randomSample} from './goal-selection.js';
// StateDropSprite25/table5bdfac, complete4fcfa0..4fd125.
// Twenty sound-result bytes plus the reused incoming actor argument DWORD.
export function createNativePetStateDropSprite(world){
 const low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native drop-sprite state requires ${name}.`);const value=world[name](...args);if(value?.then)throw Error(`Native drop-sprite state requires synchronous ${name}.`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeDropSpriteStateVirtual!==undefined)return call('invokeNativeDropSpriteStateVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x73c)return actor.execution.field3ef4;
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x100)return createNativeSpriteHolderQuery(world).child(actor,table,slot,...args);
   if(slot===0x738||slot===0x18c)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x3a0)return createNativeScriptSpriteAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args); //4a8c90 AlpoSprite::PlaySoundIndex
  }
  return call('invokeUnknownNativeDropSpriteStateVirtual',actor,table,slot,...args);
 }
 function* executeTask(input,enter,exit){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeDropSpriteStateStackBytes',24);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==24)throw Error('Native drop-sprite state requires shared actor and24 scratch bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),sound=views.record(0,20),result=views.record(20,4),s=actor.execution;
  heap.writePointer(raw,20,input);
  const v=(slot,...args)=>invoke(actor,s.field0,slot,...args);
  function* body(){
   if(low(enter)){
    const id=(s.field4900<<16)>>16;
    if(id!==-1){
     const count=world.global66a860;let peer=null;
     if(!Number.isInteger(count))throw Error('Native drop-sprite state requires global66a860.');
     if(count>0){const storage=world.global66a85c,memory=nativeRuntimeMemoryFor(storage);if(!memory)throw Error('Native drop-sprite state requires shared global66a85c.');
      for(let i=0;i<count;i++){const candidate=memory.readPointer(storage,i*4);if(((candidate.execution.field3694<<16)>>16)===id){peer=memory.readPointer(storage,i*4);break;}}
     }
     if(v(0x73c)===peer)s.field4b30=79;
    }
    v(0x8b8,s.field4b30);
   }
   if(low(exit)||low(v(0x4a0,result)))return;
   if(s.field3068&(1<<3)){
    const held=v(0x100);
    if(!nil(s.field3ef4)){
     v(0x738,0);const species=v(0x18c,1),table=s.field0,code=(randomSample(()=>call('nextRandom'))>>2)%7+(species===0?306:357);
     invoke(actor,table,0x2a4,sound,code,0,90,0,0);
    }
    v(0x3a0,-1,666);
    const target=s.field4b2c;
    if(!nil(target)&&!nil(held)){const host=target.execution.field3430,table=host.field0;if(world.invokeNativeDropSpriteHostVirtual!==undefined)call('invokeNativeDropSpriteHostVirtual',host,table,0x14,held,0);else createNativePetBasketHelpers(world).host(host,table,0x14,held,0);}
   }
   if(result.flag0&1){const manager=s.field3d50;if(world.invokeNativeDropSpriteManagerVirtual!==undefined)yield* resolveNativeTaskResultTask(call('invokeNativeDropSpriteManagerVirtual',manager,manager.field0,0x5c,3));else yield* createNativePetStateEnterDoor(world).managerVirtualTask(manager,0x5c,3);}
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
