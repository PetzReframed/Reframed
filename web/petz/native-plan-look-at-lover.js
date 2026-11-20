import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan48/table5bed48,55ec20..55eed9; six handlers55eedc and map55eef4.
//328 locals: savedID0, captured table4, GoalToken8..327.
export function createNativePlanLookAtLover(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native look-at-lover plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native look-at-lover plan requires synchronous ${n}.`);return r;},base=createNativePlanNudged(world),managers=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeLookAtLoverPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeLookAtLoverPlanVirtual',a,t,slot,...args));return yield* base.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function manager(actor,m,t,slot,...args){if(world.invokeNativeLookAtLoverPlanManagerVirtual!==undefined)return call('invokeNativeLookAtLoverPlanManagerVirtual',actor,m,t,slot,...args);if(slot===0x10&&t?.address===0x5bf1ec)return createNativeGoalInsertion(actor,world).addGoal(m,...args);return managers.managerVirtual(actor,m,t,slot,...args);}
 function* managerTask(actor,m,t,slot,...args){if(world.invokeNativeLookAtLoverPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeLookAtLoverPlanManagerVirtual',actor,m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);return yield* managers.managerVirtualTask(actor,m,t,slot,...args);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeLookAtLoverPlanStackBytes',328);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==328)throw Error('Native look-at-lover plan requires shared actor and328 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),saved=views.record(0,4),s=actor.execution,links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),status=plan.field34;saved.field0=plan.field4;let argsRaw=null,activeArgs=[],argumentOwned=false,goal=null;
  const m=(slot,...args)=>{const receiver=s.field3d50;return manager(actor,receiver,receiver.field0,slot,...args);},mTask=function*(slot,...args){const receiver=s.field3d50;return yield* managerTask(actor,receiver,receiver.field0,slot,...args);},jump=function*(n){return yield* mTask(0x68,plan,n);};
  function* notify(){const current=(yield* mTask(0xc)),target=current.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* mTask(0x54));}
  function* approachGoal(){
   const ownManager=s.field3d50,peer=plan.field24,ownTable=ownManager.field0,otherManager=peer.execution.field3d50,current=(yield* managerTask(actor,ownManager,ownTable,0xc));
   argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);const second=av.record(16,16),first=av.record(0,16);
   constructNativeSpriteReference(second);activeArgs.push(second);links.assign(second,actor);constructNativeSpriteReference(first);activeArgs.push(first);links.assign(first,actor);
   const priority=current.field38,token=notifications.projectGoal(views,8);argumentOwned=true;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,52,priority,first,second,0,0,0);argumentOwned=false;activeArgs=[];goal=token;heap.releaseStackStorage(argsRaw);argsRaw=null;
   (yield* managerTask(actor,otherManager,otherManager.field0,0x10,token));goal=null;destroyNormal(token);
  }
  function retire(ref){const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}}
  function interaction(token){token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);}
  function destroyNormal(token){token.field0={address:0x5b8830};const p=token.field40;p.field0={address:0x5b8824};retire(p.fielde4);retire(p.fieldd0);retire(p.fieldc0);p.field0={address:0x5b883c};interaction(p);token.field0={address:0x5b883c};interaction(token);}
  function* body(){
   if(status===0){const role=plan.field28;plan.field34=1;if(role===1){(yield* approachGoal());(yield* jump(8));return;}}
   switch(plan.field38){
    case 0:{const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6c0,peer));const next=plan.field24,root=s.field0;(yield* ownerTask(actor,root,0x6e0,470,0,next,next,1));break;}
    case 4:case 12:(yield* notify());return;
    case 8:{plan.field4c=0;const table=s.field0,peer=plan.field24;views.pointers.add(4);views.record(4,4).field0=table;const choice=(randomSample(()=>call('nextRandom'))>>2)%2===1?1:27;(yield* ownerTask(actor,views.record(4,4).field0,0x720,peer,choice,1));break;}
    case 9:{const peer=plan.field24,receiver=peer.execution.field3d50,current=manager(actor,receiver,receiver.field0,0xc),peerID=current.field44,ownID=plan.field4;if(peerID===ownID){(yield* jump(0));return;}if(plan.field40>4){(yield* jump(12));return;}break;}
   }
   if(saved.field0!==plan.field4)return;const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(remainder===3)(yield* mTask(0x58));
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
