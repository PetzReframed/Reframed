import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetSocialPair} from './native-pet-social-pair.js';
import {createNativeGoalGroomOther} from './native-goal-groom-other.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativePetVocalizationSelection} from './native-pet-vocalization-selection.js';
import {createNativeScriptSpriteAttachment} from './native-script-sprite-attachment.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {randomSample} from './goal-selection.js';
import {nativeAffinityAfterGoal} from './native-affinity-rules.js';
// GoalTugOnSprite53f1d0..53f2fd and Pet+804551640..5516e7.
export function createNativeGoalTugExecution(world){
 const call=(n,...a)=>{if(typeof world[n]!== 'function')throw Error(`Native tug goal requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native tug goal requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 function child(a,t,s,...args){
  if(world.invokeNativeTugGoalVirtual!==undefined)return call('invokeNativeTugGoalVirtual',a,t,s,...args);
  if(known(t)){
   if([0x760,0x920,0x924].includes(s))return createNativePetVocalizationSelection(world).child(a,t,s,...args);
   if(s===0x790)return createNativePetEventInsertion(world).invoke(a,t,s,...args);
   if(s===0x764)return createNativePetSocialPair(world).initialize(a,...args);
   if(s===0x80c)return createNativeGoalGroomOther(world).coordinatePair(a,...args);
   if(s===0x804)return coordinate(a,...args);
   if(s===0x808)return approach(a,...args);
   if(s===0x3a0)return createNativeScriptSpriteAttachment(world).invoke(a,t,s,...args);
  }
  return call('invokeUnknownNativeTugGoalVirtual',a,t,s,...args);
 }
 const v=(a,s,...args)=>child(a,a.execution.field0,s,...args);
 function manager(actor,slot){const m=actor.execution.field3d50;if(world.invokeNativeTugGoalManagerVirtual!==undefined)return call('invokeNativeTugGoalManagerVirtual',m,m.field0,slot);if(m.field0?.address===0x5bf1ec){if(slot===0xc)return m.field14[0];if(slot===0x14)return createNativePettingCleanup(actor,world).updateGoals(m);}return call('invokeUnknownNativeTugGoalManagerVirtual',m,m.field0,slot);}
 function* managerTask(actor,slot){const m=actor.execution.field3d50;if(world.invokeNativeTugGoalManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeTugGoalManagerVirtual',m,m.field0,slot));if(m.field0?.address===0x5bf1ec){if(slot===0xc)return yield* resolveNativeTaskResultTask(m.field14[0]);if(slot===0x14)return yield* resolveNativeTaskResultTask(createNativePettingCleanup(actor,world).updateGoalsTask(m));}return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeTugGoalManagerVirtual',m,m.field0,slot));}
 function* coordinateTask(actor,token,first,second,chance){
  const status=token.field34;
  if(status===4){token.field34=5;return;}
  if(status===3){if(token.field3c!==0){if(world.nativeAffinityRules)nativeAffinityAfterGoal(world,actor,token);token.field34=5;return;}manager(actor,0xc).field34=0;token.field3c=1;return yield* managerTask(actor,0x14);} //the paired script is done (Affinity Goals' enemiesBecomeFriends, native-affinity-rules.js)
  if(status!==0)return;
  const phase=token.field3c;
  if(phase===1)return v(actor,0x80c,token,first,second);
  if(phase===0){v(actor,0x3a0,-1,666);return v(actor,0x808,token,chance,26,50);}
 }
 const coordinate=(...args)=>runNativeSynchronousTask(coordinateTask(...args));
 function* childTask(a,t,slot,...args){
  if(world.invokeNativeTugGoalVirtual===undefined&&known(t)&&slot===0x804)return yield* coordinateTask(a,...args);
  return yield* resolveNativeTaskResultTask(child(a,t,slot,...args));
 }
 const vTask=(a,slot,...args)=>childTask(a,a.execution.field0,slot,...args);
 function approach(actor,token,chance,event,distance){
  token.field44=30;const other=manager(token.field24,0xc);
  if(other.field4===token.field4&&other.field28!==0){token.field28=0;token.field30=-1;}
  const initiator=token.field28;token.field68=initiator;token.field6c=distance;
  if(initiator!==0){token.field70=chance;const peer=token.field24,table=peer.execution.field0,empty=('global66acf8'in world)?world.global66acf8:call('getNativeNullSprite');child(peer,table,0x790,event,actor,empty);}
 }
 function* executeTask(input,token){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor)??nativeRuntimeMemoryFor(actor.execution);
  if(!heap)throw Error('Native tug goal requires shared actor.');
  const bytes=call('getNativeTugGoalStackBytes',16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native tug goal requires exact16-byte automatic storage.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),out=views.record(0,16);
  try{const peer=token.field24;token.flag139=1;v(actor,0x760,peer,out,0);const neutral=out.field8===0;
   if(low(v(actor,0x920,peer)))yield* vTask(actor,0x804,token,349,350,50);
   else if(low(v(actor,0x924,peer)))yield* vTask(actor,0x804,token,350,349,50);
   else if(neutral){const sample=(randomSample(()=>call('nextRandom'))>>2)%100;yield* vTask(actor,0x804,token,...(sample<50?[315,316]:[317,318]),50);}
   else yield* vTask(actor,0x804,token,307,308,50);
   heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return {execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,child,childTask,coordinate,coordinateTask,approach};
}
