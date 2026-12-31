import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetAreaExit} from './native-pet-area-exit.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
// PetSprite::ILoveYouMom 581840..581dc5 (1413 bytes, Pet +988 in 5b7e28/5b88c0/5b92d8),
// sha256 dc923002d6f710c78dcc4fad59b2dd288dc5594d63dcb3b30734d1b4f9c5955e. HandlePetting
// 51ef24 calls it with goal 0x22 when the petted pet is a newborn (+47c). It scans the
// registry 66a85c/66a860 for the pet whose WORD +3694 equals this pet's +4902 (its mother);
// a missing mother leaves esi 0 and the original's next read [0+3d50] faults (581895). The
// port returns instead so an edited newborn-aged pet without a mother in the room can be
// petted (petz/pets/bugs/original/petting-a-newborn-without-a-mother-crashes.md). On the
// mother: GoalManager +34(-1, 0), Pet +3a0(-1, 666), then the jump table 581ddc/581dc8
// (cases 0xa, 0x19, 0x1c, 0x44; every other goal, 0x22 included, takes 581c7a): GoalToken
// 51a460(goal, 99, Empty, this pet, -1, -1, -1) (the second reference is built first),
// GoalManager +10, the token destroyed, and last mother +6c0 LookAtSprite1(this pet). Only
// the 0x22 caller is reached.
export function createNativePetILoveYouMom(world){
 const fail=name=>{throw Error(`Native ILoveYouMom requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const nil=v=>v===null||v===0;
 const links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world);
 function mother(actor){
  const count=world.global66a860;if(!Number.isInteger(count))fail('pet registry count66a860');
  const id=actor.execution.field4902&65535,storage=world.global66a85c,rows=nativeRuntimeMemoryFor(storage)?.pointerWords(storage)??storage;
  for(let i=0;i<count;i++)if((rows[i].execution.field3694&65535)===id)return rows[i];
  return null;
 }
 function* managerTask(mom,slot,...args){
  const m=mom.execution.field3d50,t=m.field0;
  if(t?.address===0x5bf1ec&&slot===0x10)return yield* createNativeGoalInsertion(mom,world).addGoalTask(m,...args); //AddGoal 51b7c0
  if(t?.address===0x5bf1ec&&slot===0x34)return createNativePetAreaExit(world).invoke(mom,m,t,slot,...args); //DeleteAllGoalsBeyondIndex 51bfe0
  return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeILoveYouMomManagerVirtual',mom,m,t,slot,...args));
 }
 function* executeTask(actor,goal){
  const mom=mother(actor);
  if(mom===null)return; //581895 mov ecx,[esi+3d50] faults in the original when no active pet matches +4902
  const table=mom.execution.field0;
  yield* managerTask(mom,0x34,-1,0);
  createNativeScriptSpriteAttachment(world).invoke(mom,table,0x3a0,-1,666);
  if([0xa,0x19,0x1c,0x44].includes(goal))fail(`unreached ILoveYouMom goal ${goal}`);
  const heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(0x680)),views=createNativeHeapRecordViews(heap,raw);
  for(let n=0x648;n<0x668;n+=4)views.pointers.add(n);
  const token=notifications.projectGoal(views,0),second=constructNativeSpriteReference(views.record(0x658,16)),first=constructNativeSpriteReference(views.record(0x648,16));
  let argumentsLive=true,live=null;
  try{
   links.assign(second,actor);
   const empty='global66acf8' in world?world.global66acf8:call('getNativeNullSprite'); //Get_EmptySprite 4eace0
   links.assign(first,nil(empty)?null:empty);
   argumentsLive=false;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,goal,99,first,second,-1,-1,-1);live=token; //GoalToken 51a460 RET0x34 owns both arguments once entered
   yield* managerTask(mom,0x10,token);
   notifications.destroyGoal(token);live=null;
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(live)notifications.destroyGoal(live);if(argumentsLive){links.destroy(first,0);links.destroy(second,0);}heap.releaseStackStorage(raw);}throw error;}
  createNativePetAlertActions(world).invoke(mom,mom.execution.field0,0x6c0,actor); //581da4 +6c0 LookAtSprite1 4f4a30
 }
 return{executeTask};
}
