import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {setNativeBallShown} from './native-ballz-omission.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeScriptQueue} from './native-script-queue.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativeFudgerSetup} from './native-fudger-setup.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {createNativePetState} from './native-pet-state.js';
import {randomSample} from './goal-selection.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyClicks} from './native-edible-toy-clicks.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativePetEatFood} from './native-pet-eat-food.js';

// State67 suckle, descriptor5bf6b4: complete578240..57870a. Entered through
// Pet+708 (Plan94 suckleSprite). The infant links the mother through +4a80
// (+4a8c) and her +3b7c/+3ca0/+3ca4/+3b8c, hiding its ball19 and her ball3
// (Ballz456ff0). The suckle filter (54ebc0) accepts only a target whose
// adjective 2 is 18, the Milk Bottle, so the "mother" is that bottle. Each
// update asks its +308, EdibleSprite GetHandDistFromPetMouth (4ed620): the
// mouse's distance from the pet's drink ball (19). Over 75 (or a 1-in-201
// roll) starts the nursing action; over 100 ends with4. A Pet's own +308
// (535400) would be sprintf("%d") into 66b360 and return that address.
const SPRINTF_BUFFER=0x66b360;
export function createNativePetState67(world){
 const fail=name=>{throw Error(`Native state67 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 const cursor=()=>world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');
 // Ballz456ff0: the omission byte content+0x35cc+ball becomes (flag==0).
 const setBallShown=setNativeBallShown;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState67Virtual!==undefined)return call('invokeNativeState67Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0x6c0)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
   if(slot===0x47c)return createNativePetGoalPause(world).child(actor,table,slot,...args);
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetScriptStack(...args);
   if(slot===0x2a8)return; //519180: RET8
   if(slot===0x308)return SPRINTF_BUFFER; //535400 sprintf(66b360,"%d",arg)
   if(slot===0x90)return createNativeScriptQueue(actor,world).queueStackWords(args[0]);
   if([0x4a0,0x3b8,0x3bc,0x3ac,0x3a0].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x18c||slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0x330)return createNativePetCaseZSort(world).invoke(actor,table,slot,...args);
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x414)return createNativeTraitMapping(actor,world).value(args[1],args[0]);
   if(slot===0x4d8)return createNativePetEatFood(world).invoke(actor,table,slot,...args);
  }
  if(nativeStarterToyKind(table)==='milk'){
   if(slot===0x308)return createNativeEdibleToyClicks(world,createNativeToyUpdateVirtuals(world)).handDistance(actor,...args);
   if(slot===0x2a8)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //module 10001250
  }
  return call('invokeUnknownNativeState67Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function* completeTask(actor,phase){
  const manager=actor.execution.field3d50,table=manager.field0;
  if(world.callNativePetManagerVirtual!==undefined||table?.address!==0x5bf1ec)return (yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',manager,0x5c,phase)));
  manager.field14[0].field74=phase;
  (yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(manager)));
 }
 const suckleAction=actor=>low(child(actor,0x47c))?0x1af:0x118;
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution,links=createNativeReferenceLink(world);
  if(low(enter)){
   links.assign(s.field4a80,nil(s.field4b1c)?null:s.field4b1c);
   s.field4a8c.execution.field3ca0=actor;s.field4a8c.execution.field3ca4=3;
   const own=s.field3080;setBallShown(own,child(actor,0xe8,0x13),0);
   setBallShown(s.field4a8c.execution.field3080,3,0);
   const mother=s.field4a8c.execution;links.assign(mother.field3b7c,actor);mother.field3b8c=nil(actor)?-1:2;
   child(actor,0x6c0,cursor());s.field4b68=0;
   const action=suckleAction(actor);s.field4b30=action;child(actor,0x8b8,action);
  }
  if(low(exit)){
   if(!nil(s.field4a8c)){const mother=s.field4a8c.execution;mother.field3ca0=0;mother.field3ca4=0;links.assign(mother.field3b7c,null);mother.field3b8c=-1;}
   if(actor.stateMachine.field8!==68){
    const mother=s.field4a8c;if(!nil(mother)){child(mother,0x2a8,5,-1);setBallShown(mother.execution.field3080,3,1);}
    const own=s.field3080;setBallShown(own,child(actor,0xe8,0x13),1);
   }
   const reset=createNativeFudgerSetup(actor,world);for(const offset of[0x578,0x630,0x6e8])reset.resetStackFudger(offset);
   if(low(child(actor,0x47c)))child(actor,0x3bc);
   return;
  }
  const mother=s.field4a8c,amount=Number(child(mother,0x308,actor))|0;
  if(!low(child(actor,0x47c))&&s.field4b30!==0x119&&(amount>75||rand2(0,200)===1)){
   child(actor,0x84,1,5);createNativeFudgerControls(actor,world).setAimRate(0x1e0,100);
   const id=(cursor().execution.field3694<<16)>>16;
   child(actor,0x90,[0x40000061,id,s.field3e04,s.field3e08,3,0x40000063]);
   s.field4b30=0x119;child(actor,0x8b8,0x119);
   child(actor,0x90,[0x40000061,0,0,0,0,0x40000063]);
   child(s.field4a8c,0x2a8,0,-1);
  }
  if(amount>100)return yield* completeTask(actor,4);
  if(child(actor,0x18c,1)===1||nil(shell().field30)||low(child(actor,0x47c))){
   if(!low(child(actor,0x330,s.field4a8c)))return yield* completeTask(actor,4);
  }
  if(!low(child(actor,0x330,s.field4a8c))&&child(actor,0x18c,1)===0&&!nil(shell().field30)&&!low(child(actor,0x47c))){
   const held=s.field4a8c,ball=child(actor,0xe8,0x13);child(actor,0x394,held,ball,0,-1,0,1,0);
   child(actor,0x84,1,5);return yield* createNativePetState(actor,world).newStateTask(68);
  }
  // PopPetScript's output reuses the caller's owner argument slot.
  const status={field0:0};if(low(child(actor,0x4a0,status))||!(status.field0&1))return;
  if(s.field4b68%10===0)child(actor,0x4d8,s.field4a8c);
  let weaned=false;
  if(child(actor,0x72c,actor,1)>95){const limit=child(actor,0x414,actor,0)>=30?20:5;weaned=draw()%100<limit;}
  s.field4b68=(s.field4b68+1)|0;
  if(weaned&&s.field4b68>10)return yield* completeTask(actor,3);
  if(draw()%100>=20&&!low(child(actor,0x47c)))child(actor,0x3b8);else child(actor,0x3bc);
  const action=suckleAction(actor);s.field4b30=action;child(actor,0x8b8,action);
  child(actor,0x4a0,status);
 }
 // State68 (descriptor5bf6c4, complete5787b0..578a26): a cat that kept
 // suckling when the player let go of the bottle (State67's +394 put it in
 // her mouth) goes on drinking with action 0x11a. The cursor taking the bottle
 // back (+330) ends the goal with4; the completed-script loop is State67's
 // without the infant test. Exit drops the bottle (+3a0(-1,666)).
 function* execute68Task(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution;
  if(low(enter)){
   s.field4b68=0;s.field4a8c.execution.field3ca0=actor;s.field4a8c.execution.field3ca4=3;child(actor,0x3ac);
   const own=s.field3080;setBallShown(own,child(actor,0xe8,0x13),0);setBallShown(s.field4a8c.execution.field3080,3,0);
   child(s.field4a8c,0x2a8,0,-1);child(actor,0x8b8,0x11a);
  }
  if(low(exit)){
   child(actor,0x3a0,-1,0x29a);const own=s.field3080;setBallShown(own,child(actor,0xe8,0x13),1);
   const mother=s.field4a8c;if(nil(mother))return;
   mother.execution.field3ca0=0;mother.execution.field3ca4=0;child(mother,0x2a8,5,-1);setBallShown(mother.execution.field3080,3,1);return;
  }
  if(low(child(actor,0x330,s.field4a8c))){child(actor,0x84,1,5);return yield* completeTask(actor,4);}
  const status={field0:0};if(low(child(actor,0x4a0,status))||!(status.field0&1))return;
  if(s.field4b68%10===0)child(actor,0x4d8,s.field4a8c);
  let weaned=false;
  if(child(actor,0x72c,actor,1)>95){const limit=child(actor,0x414,actor,0)>=30?20:5;weaned=draw()%100<limit;}
  s.field4b68=(s.field4b68+1)|0;
  if(weaned&&s.field4b68>10)return yield* completeTask(actor,3);
  if(draw()%100<20)child(actor,0x3bc);else child(actor,0x3b8);
  child(actor,0x8b8,0x11a);child(actor,0x4a0,status);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 const execute68=(...args)=>runNativeSynchronousTask(execute68Task(...args));
 return{execute,executeTask,execute68,execute68Task,invoke,setBallShown};
}
