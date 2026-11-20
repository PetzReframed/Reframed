import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePlanNudged} from './native-plan-nudged.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan17/table5beb18,556f00..55728b; seven phase entries55728c.
//332 locals: savedID0, argument pointers4/8, GoalToken12..331.
export function createNativePlanCircleTogether(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native circle-together plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native circle-together plan requires synchronous ${n}.`);return r;},base=createNativePlanNudged(world),managers=createNativePlanPickUpSprite(world);
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeCircleTogetherPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCircleTogetherPlanVirtual',a,t,slot,...args));return yield* base.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function manager(actor,m,t,slot,...args){if(world.invokeNativeCircleTogetherPlanManagerVirtual!==undefined)return call('invokeNativeCircleTogetherPlanManagerVirtual',actor,m,t,slot,...args);if(slot===0x10&&t?.address===0x5bf1ec)return createNativeGoalInsertion(actor,world).addGoal(m,...args);return managers.managerVirtual(actor,m,t,slot,...args);}
 function* managerTask(actor,m,t,slot,...args){if(world.invokeNativeCircleTogetherPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCircleTogetherPlanManagerVirtual',actor,m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);return yield* managers.managerVirtualTask(actor,m,t,slot,...args);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeCircleTogetherPlanStackBytes',332);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==332)throw Error('Native circle-together plan requires shared actor and332 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),saved=views.record(0,4),s=actor.execution,links=createNativeReferenceLink(world),notifications=createNativePetGoalNotification(world),status=plan.field34;saved.field0=plan.field4;let argsRaw=null,eh=-1,goal=null;
  const m=(slot,...args)=>{const receiver=s.field3d50;return manager(actor,receiver,receiver.field0,slot,...args);},mTask=function*(slot,...args){const receiver=s.field3d50;return yield* managerTask(actor,receiver,receiver.field0,slot,...args);},jump=function*(n){return yield* mTask(0x68,plan,n);};
  function* notify(){const current=(yield* mTask(0xc)),target=current.field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeNullSprite');owner(actor,table,0x8a8,target,empty,1,0);(yield* mTask(0x54));}
  function* approachGoal(otherManager){
   const current=m(0xc),count=plan.field2c;
   argsRaw=heap.registerStackStorage(new Uint8Array(32));const av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);const second=av.record(16,16),first=av.record(0,16);
   views.pointers.add(4);views.pointers.add(8);views.record(4,4).field0=second;
   const argument=r=>{r.field8=r;r.field4=r;try{r.fieldc=null;r.field0={address:0x5b57ec};r.fieldc=actor;const base=actor.field130,offset=(base.field4+0x130)|0;links.link(r,call('resolveReferenceLinkHead',actor,offset));}catch(error){if(Number.isInteger(error?.nativeCode))retire(r);throw error;}};
   argument(second);eh=0;views.record(8,4).field0=first;argument(first);
   const priority=current.field38,token=notifications.projectGoal(views,12);eh=-1;createNativeGoalTokens(actor,world).constructParameterizedGoal(token,16,priority,first,second,0,count,0);eh=1;goal=token;heap.releaseStackStorage(argsRaw);argsRaw=null;
   (yield* managerTask(actor,otherManager,otherManager.field0,0x10,token));eh=-1;goal=null;destroyNormal(token);
  }
  function retire(ref){const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}}
  function interaction(token){token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);}
  function destroyNormal(token){token.field0={address:0x5b8830};const p=token.field40;p.field0={address:0x5b8824};retire(p.fielde4);retire(p.fieldd0);retire(p.fieldc0);interaction(p);token.field0={address:0x5b883c};interaction(token);}
  function* body(){
   if(status===0){plan.field34=1;const otherManager=plan.field24.execution.field3d50,role=plan.field28;if(role===1)(yield* approachGoal(otherManager));}
   switch(plan.field38){
    case 0:{plan.field4c=0;owner(actor,s.field0,0x740);if((randomSample(()=>call('nextRandom'))>>2)%100<40)s.field3d80=(randomSample(()=>call('nextRandom'))>>2)%2===1?8:27;
     s.field3d68=32;const target=plan.field24,ref=s.field3dd8;if(target!==ref.fieldc){if(ref.field4!==ref)links.detach(ref);ref.fieldc=target;if(target!==null&&target!==0){const base=target.field130,table=ref.field0,offset=(base.field4+0x130)|0;if(table?.address===0x5b57ec)links.link(ref,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',ref,table,target,offset);}}const size=s.field3e04;s.field3d78=-1;s.field3d5c=Math.trunc(size/2)|0;plan.field58=(plan.field58+1)|0;const table=s.field0;s.field3d80=5;(yield* ownerTask(actor,table,0x6b8,plan.field24));break;}
    case 1:if(plan.field40>=plan.field2c){(yield* jump(4));return;}break;
    case 4:{plan.field4c=4;const peer=plan.field24,table=s.field0;(yield* ownerTask(actor,table,0x6c0,peer));const second=plan.field24,first=plan.field14,root=s.field0;(yield* ownerTask(actor,root,0x6e0,471,0,first,second,1));break;}
    case 6:{const peer=plan.field24,receiver=peer.execution.field3d50;manager(actor,receiver,receiver.field0,0xc);const count=plan.field58;if(count<3&&(randomSample(()=>call('nextRandom'))>>2)%100<Math.imul((4-count)|0,20)){(yield* jump(0));return;}(yield* notify());return;}
   }
   if(saved.field0!==plan.field4)return;
   if(plan.field38%4===1){const peer=plan.field24,receiver=peer.execution.field3d50,current=manager(actor,receiver,receiver.field0,0xc),peerID=current.field44,ownID=plan.field4;if(peerID!==ownID){(yield* notify());return;}}
   const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(remainder===3)(yield* mTask(0x58));
  }
  //4d2690 exception destruction differs from inlined normal500900/51aaf0.
  function destroyException(token){
   const retire=ref=>{const next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;ref.field8=ref;ref.field4=ref;}},typed=(ref,address)=>{ref.field0={address};retire(ref);};
   token.field0={address:0x5b8830};const p=token.field40;p.field0={address:0x5b8824};typed(p.fielde4,0x5b57ec);
   const ref=p.fieldd0,next=ref.field4;ref.field0={address:0x5a76ac};if(next!==ref)links.detach(ref);
   typed(p.fieldc0,0x5b5a3c);p.field0={address:0x5b87c8};typed(p.field18,0x5b57ec);typed(p.field8,0x5b57ec);token.field0={address:0x5b87c8};retire(token.field18);retire(token.field8);
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(eh===0)retire(views.record(4,4).field0);if(argsRaw)heap.releaseStackStorage(argsRaw);if(eh===1)destroyException(goal);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
