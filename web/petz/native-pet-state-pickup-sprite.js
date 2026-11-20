import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetEatFood} from './native-pet-eat-food.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeSceneMembership} from './native-scene-membership.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {isNativeEnchantedBoxTable} from './native-enchanted-box-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
import {createNativeToyUse} from './native-toy-use.js';
import {setNativeAlpoHolder} from './native-toy-update-virtuals.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';

// State24/5bdf9c, StatePickUpSprite::Execute4fcc20..4fcef1.
// Distinct from State18's approach pickup. Native owner-argument storage is
// reused for the PopPetScript mask; only live event bit2 performs attachment.
export function createNativePetStatePickupSprite(world){
 const fail=n=>{throw Error(`Native pickup-sprite state requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativePickupSpriteStateVirtual!==undefined)return call('invokeNativePickupSpriteStateVirtual',actor,table,slot,...args);
  if(known(table)){
   if([0x3ac,0x4a0].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x4d4)return createNativePetEatFood(world).invoke(actor,table,slot,...args);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if([0xf8,0x38c,0x394,0x738,0x18c].includes(slot))return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x26c)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args);
   if(slot===0x138){const info=actor.execution.field4b64,heap=nativeRuntimeMemoryFor(info);return heap?heap.bytes(info,0x5bbb2,1)[0]:info.flag5bbb2;}
  }
  if(nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||isNativeEnchantedBoxTable(table)||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table))){ //every ball, chew, disc, doll, Plush, EdibleSprite, Auto-Rolling Ball and Enchanted/Haunted Box imports +c 4b2670, +38 4a80a0 and +18c 4206c0; +274 is per class
   if(slot===0xc)return 0; //4b2670
   if([0x18c,0x274,0x38].includes(slot))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  }
  if(table===NATIVE_MOUSE_SPRITE_TABLES.root){ //MouseSprite 5b7124: +c GetIsChrz 4cfdb0, +18c GetAdjValue 4206c0, +38 SetDrawPoint 4a80a0, +274 AlpoSprite::SetUsed 4a88f0 with SetGrabbing 4a86e0 and the pets' RET 8 PlayFoleySound 519180
   if(slot===0xc)return 1;
   if(slot===0x18c)return actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`];
   if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
   if(slot===0x274)return createNativeToyUse(world,invoke).use(actor,...args);
   if(slot===0x220)return setNativeAlpoHolder(actor,world,...args);
   if(slot===0x2a8)return;
  }
  if(typeof world.invokeUnknownNativePickupSpriteStateVirtual!=='function')fail(`invokeUnknownNativePickupSpriteStateVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)})`);
  return call('invokeUnknownNativePickupSpriteStateVirtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* goalTask(actor,slot,...args){
  const manager=actor.execution.field3d50;
  if(world.callNativePetManagerVirtual!==undefined||manager.field0?.address!==0x5bf1ec)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,slot,...args)));
  if(slot===0xc)return manager.field14[0];
  manager.field14[0].field74=args[0];
  if(manager.field0?.address===0x5bf1ec)return (yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));
  return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x14)));
 }
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePickupStateStackBytes',actor,32);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==32)fail('shared actor and32 automatic bytes');
  const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw),s=actor.execution,status=v.record(20,4);
  heap.writePointer(raw,20,actor);const data=new DataView(raw.buffer,raw.byteOffset,32);data.setInt32(24,Number(enter),true);data.setInt32(28,Number(exit),true);
  try{
   if(low(enter)){
    child(actor,0x3ac);const id=s.field4900&65535;
    if(id!==65535){
     const count=world.global66a860;if(!Number.isInteger(count))fail('global actor registry count');let found=null;
     if(count>0){const registry=world.global66a85c,owner=nativeRuntimeMemoryFor(registry);if(!owner)fail('global actor registry storage');
      for(let i=0;i<count;i++){const candidate=owner.readPointer(registry,i*4);if((candidate.execution.field3694&65535)===id){found=owner.readPointer(registry,i*4);break;}}
     }
     if(s.field4b1c===found&&(yield* resolveNativeTaskResultTask(goalTask(actor,0xc))).field44!==35)s.field4b30=77;
    }
    child(actor,0x8b8,s.field4b30);
   }
   if(!low(exit)&&!low(child(actor,0x4a0,status))){
    if(s.field3068&4){
     if(low(child(actor,0x138))&&child(s.field4b1c,0x18c,8)>=30){child(s.field4b1c,0x274,actor);(yield* resolveNativeTaskResultTask(goalTask(actor,0x5c,4)));heap.releaseStackStorage(raw);return;}
     if(s.field4b2c!==null&&s.field4b2c!==0){
      createNativeSceneMembership(world).addToCurrent(world.global66a810,s.field4b1c,-1);
      child(actor,0xf8,v.record(0,8),s.field3cc0);
      child(s.field4b1c,0x38,v.record(8,8),v.record(0,8).field0,v.record(0,8).field4);
     }
     if(low(child(actor,0x38c,s.field4b1c,s.field3cc0,30))){
      if(low(child(actor,0x26c,s.field4b1c))){
       const action=child(s.field4b1c,0x18c,1)===0?36:54;
       child(actor,0x394,s.field4b1c,s.field3cc0,0,action,0,1,0);child(actor,0x738,s.field4b1c);
      }else{
       if(s.flag4b88!==0&&low(child(s.field4b1c,0xc)))s.flag4b88=0;
       if(s.flag4b88!==0){const table=s.field0;s.flag4910=1;invoke(actor,table,0x4d4,s.field4b1c);}
       else{child(actor,0x394,s.field4b1c,s.field3cc0,s.field3cbc,-1,0,1,0);child(s.field4b1c,0x274,actor);}
      }
     }
    }
    if(status.field0&1){const target=s.field4b1c;(yield* resolveNativeTaskResultTask(goalTask(actor,0x5c,s.field330c===target||s.field3ef4===target||s.flag4b88!==0?3:4)));}
   }
   heap.releaseStackStorage(raw);
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
