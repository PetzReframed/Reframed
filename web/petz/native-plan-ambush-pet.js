import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetTargetMotion} from './native-pet-target-motion.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {randomSample} from './goal-selection.js';
// Plan3/table5bebf8,552e90..553275; map553278/5532a8.16locals+4reusedargument.
export function createNativePlanAmbushPet(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native ambush plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native ambush plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,base=createNativePlanNudged(world),managers=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeAmbushPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeAmbushPlanVirtual',a,t,slot,...args));if(known(t)){
  if(slot===0x760)return yield* resolveNativeTaskResultTask(createNativePetGoalTargetInfo(world).invoke(a,t,slot,...args));
  if(slot===0x8b8)return yield* resolveNativeTaskResultTask(createNativePetActionMapping(world).invoke(a,t,slot,...args));
  if(slot===0x8b4)return yield* resolveNativeTaskResultTask(createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args));
  if(slot===0x3ac)return yield* resolveNativeTaskResultTask(createNativePetStateVirtuals(world).invoke(a,t,slot,...args));
  if(slot===0x330)return yield* resolveNativeTaskResultTask(createNativePetTargetMotion(world).invoke(a,t,slot,...args));
  if(slot===0x790)return yield* resolveNativeTaskResultTask(createNativePetEventInsertion(world).invoke(a,t,slot,...args));
  //Pet+6504f3c30..4f3ca7: target assignment precedes action and reset/state21.
  if(slot===0x650){createNativeReferenceLink(world).assign(a.execution.field4b10,args[0]===0?null:args[0]);const table=a.execution.field0;a.execution.field4b30=args[1];owner(a,table,0x84,0,5);if(world.newNativeAmbushPlanState===undefined)return yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(21));return yield* resolveNativeTaskResultTask(call('newNativeAmbushPlanState',a,21));}
 }return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeAmbushPlanStackBytes',20);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==20)throw Error('Native ambush plan requires shared actor and20 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),info=views.record(0,16),saved=views.record(16,4),s=actor.execution,status=plan.field34;saved.field0=plan.field4;
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=function*(slot,...args){const receiver=s.field3d50,table=receiver.field0;return world.invokeNativeAmbushPlanManagerVirtual===undefined?yield* managers.managerVirtualTask(actor,receiver,table,slot,...args):yield* resolveNativeTaskResultTask(call('invokeNativeAmbushPlanManagerVirtual',actor,receiver,table,slot,...args));},jump=function*(n){return yield* m(0x68,plan,n);},sample=()=>randomSample(()=>call('nextRandom'))>>2,empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
  function* action(n){const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,n,0,first,second,1));}
  function* body(){
   if(status===0){plan.field34=1;const target=plan.field24,table=s.field0;owner(actor,table,0x760,target,info,0);const pair=info.field8;plan.flag6c=Number(pair===0);v(0x84,0,5);if(plan.field28===0){yield* jump(40);return;}}
   switch(plan.field38){
    case 0:{plan.field58=0;v(0x740);const flag=Number(plan.field3c===0&&sample()%100<50),table=s.field0;s.flag3d70=flag;s.field3d68=64;s.flag3d71=0;(yield* ownerTask(actor,table,0x6b8,plan.field24));if(low(plan.flag6c))v(0x8b8,97);break;}
    case 4:{plan.field58=0;v(0x740);const table=s.field0;s.field3d68=32;s.flag3d71=0;(yield* ownerTask(actor,table,0x6b8,plan.field24));if(low(plan.flag6c))v(0x8b8,97);break;}
    case 8:{const table=s.field0,frame=s.field302c;if(frame!==owner(actor,table,0x8b4,5)){yield* jump(28);return;}v(0x744);s.field3c78=v(0xe8,20);const target=plan.field24,node=owner(target,target.execution.field0,0xe8,16),root=s.field0;s.field3c7c=node;s.field3c80=-999;owner(actor,root,0x3ac);const peer=plan.field24,last=s.field0;(yield* ownerTask(actor,last,0x650,peer,224));break;}
    case 10:{let choice=1;if(sample()%100>=80){choice=0;if(v(0x18c,1)===0){const peer=plan.field24;if(!nil(peer)&&owner(peer,peer.execution.field0,0x18c,1)===0)choice=1;}}plan.field2c=choice;if(choice===1){yield* jump(32);return;}const peer=plan.field24,table=peer.execution.field0,other=empty();owner(peer,table,0x790,39,other,actor);yield* jump(12);return;}
    case 11:yield* m(0x58);return;
    case 12:yield* action(225);break;
    case 14:yield* jump(32);return;
    case 28:yield* action(41);break;
    case 30:yield* jump(8);return;
    case 32:case 44:{const goal=yield* m(0xc),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);yield* m(0x54);return;}
    case 40:v(0x84,2,5);v(0xbc);{const target=plan.field24,table=s.field0;owner(actor,table,0x6c0,target);}yield* action(227);break;
   }
   if(saved.field0!==plan.field4)return;
   if(plan.field38%4===1){if(low(v(0x358,plan.field24))||low(v(0x330,plan.field24))||low(plan.field24.execution.flag3e0c)){yield* m(0x58);return;}}
   const phase=plan.field38%4;if(phase===2){plan.field34=5;yield* m(0x50,plan);}else if(phase===3)yield* m(0x58);
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
