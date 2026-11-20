import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetOppositeCorner} from './native-pet-opposite-corner.js';
import {createNativePetViewportReturn} from './native-pet-viewport-return.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan75/table5beef8,566130..5667a5; tables5667a8/5667ec.
//348 native locals: POINT0, savedID8, POINT12, GoalToken28..347.
export function createNativePlanRunawayFlirt(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native runaway-flirt plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native runaway-flirt plan requires synchronous ${n}.`);return r;},base=createNativePlanNudged(world),managers=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeRunawayFlirtPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeRunawayFlirtPlanVirtual',a,t,slot,...args));if(known(t)){if(slot===0x548)return createNativePetOppositeCorner(world).select(a,...args);if(slot===0x544)return createNativePetViewportReturn(world).select(a,...args);if(slot===0x3cc)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x690){owner(a,a.execution.field0,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(11);}}return yield* base.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function manager(actor,m,t,slot,...args){if(world.invokeNativeRunawayFlirtPlanManagerVirtual!==undefined)return call('invokeNativeRunawayFlirtPlanManagerVirtual',actor,m,t,slot,...args);if(slot===0x10&&t?.address===0x5bf1ec)return createNativeGoalInsertion(actor,world).addGoal(m,...args);return managers.managerVirtual(actor,m,t,slot,...args);}
 function* managerTask(actor,m,t,slot,...args){if(world.invokeNativeRunawayFlirtPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeRunawayFlirtPlanManagerVirtual',actor,m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);return yield* managers.managerVirtualTask(actor,m,t,slot,...args);}
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeRunawayFlirtPlanStackBytes',348);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==348)throw Error('Native runaway-flirt plan requires shared actor and348 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),point=views.record(0,8),saved=views.record(8,4),viewport=views.record(12,8),s=actor.execution,links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),status=plan.field34;saved.field0=plan.field4;let argsRaw=null,activeArgs=[],argumentOwned=false,goal=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50;return manager(actor,receiver,receiver.field0,slot,...args);},mTask=function*(slot,...args){const receiver=s.field3d50;return yield* managerTask(actor,receiver,receiver.field0,slot,...args);},jump=function*(n){return yield* mTask(0x68,plan,n);},sample=()=>randomSample(()=>call('nextRandom'))>>2;
  function* notify(){const current=(yield* mTask(0xc)),target=current.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* mTask(0x54));}
  function* actionTask(id){const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,id,0,first,second,1));}
  function* approachGoal(){
   const ownManager=s.field3d50,peer=plan.field24,ownTable=ownManager.field0,otherManager=peer.execution.field3d50,current=(yield* managerTask(actor,ownManager,ownTable,0xc));
   argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);const second=av.record(16,16),first=av.record(0,16);
   constructNativeSpriteReference(second);activeArgs.push(second);links.assign(second,actor);constructNativeSpriteReference(first);activeArgs.push(first);links.assign(first,actor);
   const priority=current.field38,token=notifications.projectGoal(views,28);argumentOwned=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,13,priority,first,second,0,0,0);argumentOwned=false;activeArgs=[];goal=token;heap.releaseStackStorage(argsRaw);argsRaw=null;
   (yield* managerTask(actor,otherManager,otherManager.field0,0x10,token));goal=null;notifications.destroyGoal(token);
  }
  function assignPeer(inline){const target=plan.field24,old=s.field3de4,ref=s.field3dd8;if(target===old)return;const following=ref.field4;if(following!==ref){if(inline){following.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}else links.detach(ref);}ref.fieldc=target;if(target!==null&&target!==0){const b=target.field130,t=ref.field0,adjusted=(b.field4+0x130)|0;if(t?.address===0x5b57ec)links.link(ref,call('resolveReferenceLinkHead',target,adjusted));else call('linkBallStateResource',ref,t,target,adjusted);}}
  function* fleeTask(phase){v(0x740);const target=plan.field24,table=s.field0;owner(actor,table,0x548,target,point);assignPeer(phase===32||phase===36);
   if(phase===16){s.flag3d74=1;s.field3d80=31;const y=point.field4,x=point.field0;plan.field58=0;const table=s.field0;(yield* ownerTask(actor,table,0x6b4,x,y));return;}
   const table2=s.field0;s.flag3d74=1;s.field3d80=31;
   if(phase===20){const y=point.field4,x=point.field0;(yield* ownerTask(actor,table2,0x6b4,x,y));return;}
   owner(actor,table2,0x84,0,5);if(phase===36)plan.field58=(plan.field58+1)|0;const y=point.field4,x=point.field0,table3=s.field0;(yield* ownerTask(actor,table3,0x6b4,x,y));
  }
  function* body(){
   if(status===0){const role=plan.field28;plan.field34=1;plan.field58=0;if(role===1)(yield* approachGoal());}
   const dispatchPhase=plan.field38;switch(dispatchPhase){
    case 0:v(0x3cc);(yield* actionTask(470));break;
    case 4:v(0x740);s.field3d5c=Math.imul(s.field3e04,3);links.assign(s.field3dd8,plan.field24);{const table=s.field0;s.field3d68=32;s.field3d80=5;(yield* ownerTask(actor,table,0x6b8,plan.field24));}break;
    case 5:if(plan.field40>5){(yield* jump(8));return;}break;
    case 8:(yield* vTask(0x690));break;
    case 12:(yield* vTask(0x6c0,plan.field24));(yield* actionTask(476));break;
    case 14:{const peer=plan.field24,managerObject=peer.execution.field3d50,current=manager(actor,managerObject,managerObject.field0,0xc);(yield* jump(current.field4===13?16:12));return;}
    case 16:case 20:case 32:case 36:(yield* fleeTask(dispatchPhase));break;
    case 22:case 38:{const phase=dispatchPhase;if(plan.field58<=2&&sample()%100<(phase===22?40:25)){(yield* jump(phase===22?20:32));return;}break;}
    case 24:if(!low(v(0x544,viewport))){(yield* jump(28));return;}v(0x740);{const y=viewport.field4,x=viewport.field0,table=s.field0;(yield* ownerTask(actor,table,0x6b4,x,y));}break;
    case 28:(yield* vTask(0x6c0,plan.field24));(yield* actionTask(470));break;
    case 40:(yield* actionTask(470));break;
    case 44:(yield* notify());return;
   }
   if(saved.field0!==plan.field4)return;
   if(plan.field38%4===1&&plan.field3c>10){const peer=plan.field24,receiver=peer.execution.field3d50,current=manager(actor,receiver,receiver.field0,0xc);if(current.field4!==13){(yield* notify());return;}}
   const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(remainder===3)(yield* mTask(0x58));
  }
  //4d2690 exception destruction differs from inlined normal500900/51aaf0.
  function destroyException(token){
   const retire=ref=>{const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}},typed=(ref,address)=>{ref.field0={address};retire(ref);};
   token.field0={address:0x5b8830};const p=token.field40;p.field0={address:0x5b8824};typed(p.fielde4,0x5b57ec);
   const ref=p.fieldd0,next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref)links.detach(ref);
   typed(p.fieldc0,0x5b5a3c);p.field0={address:0x5b87c8};typed(p.field18,0x5b57ec);typed(p.field8,0x5b57ec);token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(!argumentOwned)for(const ref of activeArgs.reverse())links.destroy(ref,0);if(argsRaw)heap.releaseStackStorage(argsRaw);if(goal)destroyException(goal);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
