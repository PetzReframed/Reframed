import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetInteractionHistory} from './native-pet-interaction-history.js';
import {createNativePersonalityTraitDescriptor} from './native-personality-trait-descriptor.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {randomSample} from './goal-selection.js';

// PetSprite::HandleCatnipped, Pet+510 51f0d0..51f768 (jump table 51f768). The
// Catnip Plant (State 37 exit, biorhythm 4 above 10) and the Flute's charm set
// +3ed4; RunUpdate 4d2f50 clears it and calls +510(0). StatePerformLocomote
// 525efd calls +510(1). Every breed module imports these EXE bodies.
// - Records CATN with +72c(4) (biorhythm 4, catnip effect) at interval 60, then
//   the remembered catnip (+3f28 target +3f34) gets foley +2a8(5,-1).
// - Attitude 38 (5303e0, a 4be090 DataValue) picks the reaction (4bdc90):
//   1 blink byte +3e35; 2 GoalManager +34(-1,0), biorhythm 0 = 0, goal 86;
//   3 +34(-1,0), biorhythm 3 = 100, biorhythm 0 = 25, +3a0(-1,0x29a), goal 24
//   +28 0x198; 4 +418(4,100) (4b8d20 RET 0xC, inert), goal 61; 5 biorhythm 5 =
//   100; 6 goal 46. Reactions 3, 4 and 6 return. The others (and any other
//   state, -1 included) add goal 24 with +28 0x12e, 0, -1 unless the argument
//   is set. Every goal is at 99 with two empty targets; reaction 2 passes
//   1, 1, 0 and reactions 4 and 6 -1, -1, -1.
const CATN=0x4341544e;
export function createNativePetHandleCatnipped(world){
 const fail=name=>{throw Error(`Native pet HandleCatnipped requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=value=>value===null||value===0||value===undefined;
 const empty=()=>('global66acf8' in world)?world.global66acf8:call('getNativeNullSprite');
 const links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
 function child(actor,slot,...args){
  const table=actor.execution.field0;
  if(world.invokeNativePetHandleCatnippedVirtual!==undefined)return call('invokeNativePetHandleCatnippedVirtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x72c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args); //GetPetBiorhythm2 4f5c70
   if(slot===0x730)return createNativePetPeerRelationshipUpdate(world).child(actor,table,slot,...args); //SetPetBiorhythm3 4f5cb0
   if(slot===0x2ec)return actor.execution.field3d44; //GetPersonality 4cfde0
   if(slot===0x3a0)return createNativePetGoalPause(world).child(actor,table,slot,...args); //DetachSprites 4b6ee0
   if(slot===0x418)return; //DecrementTraitValue3 4b8d20 RET 0xC
  }
  return call('invokeUnknownNativePetHandleCatnippedVirtual',actor,table,slot,...args);
 }
 function* managerTask(actor,slot,...args){
  const m=actor.execution.field3d50,t=m.field0;
  if(world.invokeNativePetHandleCatnippedManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePetHandleCatnippedManagerVirtual',actor,m,t,slot,...args));
  if(t?.address===0x5bf1ec&&slot===0x10)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args); //AddGoal 51b7c0
  if(t?.address===0x5bf1ec&&slot===0x34)return createNativePetAreaExit(world).invoke(actor,m,t,slot,...args); //DeleteAllGoalsBeyondIndex 51bfe0
  return call('invokeUnknownNativePetHandleCatnippedManagerVirtual',actor,m,t,slot,...args);
 }
 // GoalToken 51a460(id, 99, Empty, Empty, +28, +2c, +30) through GoalManager +10;
 // the second reference is built first, as the arguments are pushed.
 function* addGoalTask(actor,id,a28,a2c,a30){
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x180)),views=createNativeHeapRecordViews(heap,raw);
  for(let n=0x140;n<0x160;n+=4)views.pointers.add(n);
  const token=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x150,16)),first=constructNativeSpriteReference(views.record(0x140,16));
  let argumentsLive=true,goal=null;
  try{
   links.assign(second,empty());links.assign(first,empty());
   argumentsLive=false;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,id,99,first,second,a28,a2c,a30);goal=token; //GoalToken51a460 RET0x34 owns both arguments once entered
   yield* managerTask(actor,0x10,token);
   notifications.destroyGoal(token);goal=null;
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(goal)notifications.destroyGoal(goal);if(argumentsLive){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
 }
 // 4bdc90 Allele::PickState: -1 stays -1, otherwise the lowest set bit.
 function pickState(bits){if(bits===-1)return -1;if((bits|0)===0)fail('nonzero 4bdc90 bitset');let state=0;while(!(bits&(1<<state)))state++;return state;}
 function* handleTask(actor,quiet){
  const s=actor.execution,info=s.field4b64,value=child(actor,0x72c,actor,4),history=nativeRuntimeMemoryFor(info)?.readPointer(info,0x5bb78)??info.field5bb78;
  if(world.recordNativePetInteractionHistory4ee5a0===undefined)createNativePetInteractionHistory(world).record(history,CATN,value,60);else call('recordNativePetInteractionHistory4ee5a0',history,CATN,value,60);
  const catnip=s.field3f34;
  if(!nil(catnip))createNativeToyUpdateVirtuals(world)(catnip,catnip.execution.field0,0x2a8,5,-1);
  const attitude={field0:0x5b68a0,field4:-1,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0}; //4be090
  try{
   const personality=child(actor,0x2ec);
   if(world.readNativeCatnipAttitude5303e0===undefined)createNativePersonalityTraitDescriptor(world).read(personality,38,attitude);else call('readNativeCatnipAttitude5303e0',personality,38,attitude);
   const state=pickState(attitude.field4);
   if(state===1)s.flag3e35=1;
   else if(state===2){yield* managerTask(actor,0x34,-1,0);child(actor,0x730,actor,0,0);yield* addGoalTask(actor,86,1,1,0);}
   else if(state===3){yield* managerTask(actor,0x34,-1,0);child(actor,0x730,actor,3,100);child(actor,0x730,actor,0,25);child(actor,0x3a0,-1,0x29a);yield* addGoalTask(actor,24,0x198,0,0);return;}
   else if(state===4){child(actor,0x418,actor,4,100);yield* addGoalTask(actor,61,-1,-1,-1);return;}
   else if(state===5)child(actor,0x730,actor,5,100);
   else if(state===6){yield* addGoalTask(actor,46,-1,-1,-1);return;}
   if((Number(quiet)&255)===0)yield* addGoalTask(actor,24,0x12e,0,-1);
  }finally{attitude.field0=0x5b6888;} //4be1e0
 }
 function* invokeTask(actor,table,slot,...args){if(known(table)&&slot===0x510)return yield* handleTask(actor,...args);return call('invokeUnknownNativePetHandleCatnippedVirtual',actor,table,slot,...args);}
 // StatePerformLocomote 525eac..525f3d, after its biorhythm-4 roll: a nonzero
 // attitude-38 state and a 50% roll call +510(1); otherwise action +3dc0 =
 // 0x12f and the remembered catnip's foley. The caller then skips to 52665f.
 function* locomoteTask(actor){
  const s=actor.execution,attitude={field0:0x5b68a0,field4:-1,field8:0,fieldc:100,flag10:1,flag11:0,flag12:0,field14:0,field18:60,field1c:0};
  try{
   const personality=child(actor,0x2ec);
   if(world.readNativeCatnipAttitude5303e0===undefined)createNativePersonalityTraitDescriptor(world).read(personality,38,attitude);else call('readNativeCatnipAttitude5303e0',personality,38,attitude);
   if(pickState(attitude.field4)!==0&&(randomSample(()=>call('nextRandom'))>>2)%100<50){yield* invokeTask(actor,s.field0,0x510,1);return;}
   s.field3dc0=0x12f;const catnip=s.field3f34;
   if(!nil(catnip))createNativeToyUpdateVirtuals(world)(catnip,catnip.execution.field0,0x2a8,5,-1);
  }finally{attitude.field0=0x5b6888;}
 }
 return{handleTask,invokeTask,locomoteTask};
}
