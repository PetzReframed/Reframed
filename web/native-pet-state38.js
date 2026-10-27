import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeLayeredActions} from './native-layered-actions.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeSpriteHolderQuery} from './native-sprite-holder-query.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetEatFood} from './native-pet-eat-food.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {nativeRoundedPointDistance} from './native-sprite-kinematics.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';

// State38 descriptor5be03c (entered by Pet+684 4f4230 from Plan103 trickPreWait):
// complete4fe5e0..4fe741. Entry resets layered action0, queues action0x209 and
// requests action1; exit runs +600. While +306c bit2 (47e660) is set, a treat
// held by the cursor within20 of model ball10 is mouthed (+394), eaten (+4d4),
// latches +4910/+3ea0/+4916, resets the input cursor (45eb20) and ends with3.
// Otherwise a completed script ends with4.
export function createNativePetState38(world){
 const fail=name=>{throw Error(`Native state38 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState38Virtual!==undefined)return call('invokeNativeState38Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0xb4)return createNativeLayeredActions(actor,world).resetLayeredAction(...args);
   if(slot===0x8c8||slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x600)return createNativePetAreaExit(world).invoke(actor,actor,table,slot,...args);
   if(slot===0x4a0)return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x340)return createNativeSpriteHolderQuery(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   //4b52c0 Pet+320: rounded distance from (x,y) to the sprite's +318 point.
   if(slot===0x320){const point=createNativePetRelativePoint(world).relativePoint(actor,{},args[2]);return nativeRoundedPointDistance({x:point.field0,y:point.field4},{x:args[0],y:args[1]});}
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x4d4)return createNativePetEatFood(world).invoke(actor,table,slot,...args);
  }
  return call('invokeUnknownNativeState38Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function* completeTask(actor,phase){
  const manager=actor.execution.field3d50,table=manager.field0;
  if(world.callNativePetManagerVirtual!==undefined||table?.address!==0x5bf1ec)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,phase)));
  manager.field14[0].field74=phase;
  (yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));
 }
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution;
  if(low(enter)){child(actor,0xb4,0);child(actor,0x8c8,0x209,1,0);child(actor,0x8b8,1);}
  if(low(exit)){child(actor,0x600);return;}
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(((s.field306c>>>2)&1)!==0){
   const cursor='global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
   const held=child(actor,0x340,cursor),ball=child(actor,0xe8,10),point=child(actor,0xf8,{},ball);
   if(!nil(held)&&Number(child(actor,0x320,point.field0,point.field4,held))<20){
    child(actor,0x394,held,child(actor,0xe8,3),0,-1,0,1,0);child(actor,0x4d4,held);
    s.flag4910=1;s.flag3ea0=1;s.flag4916=1;
    call('setNativeAlpoInputCursor',world.global663238,0);
    return yield* completeTask(actor,3);
   }
  }
  if(status.field0&1)return yield* completeTask(actor,4);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke};
}
