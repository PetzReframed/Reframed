import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeGoalInsertion} from './native-goal-insertion.js';
import {createNativePetGoalNotification} from './native-pet-goal-notification.js';
import {createNativeGoalTokens} from './native-petting-cleanup.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from './native-reference-link.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePlanMaltoScript} from './native-plan-malto-script.js';
// Plan70 putToBed/table5beea8. Complete5650c0..5655af; byte map5655e4 (phases
// 0..26) over the13-entry table5655b0. Status0 with +28==1 inserts Goal74 (both
// references to the pet, the current goal's +38, then 0/0/0) into the peer's
// manager before ordinary dispatch; any other role jumps to24. The remainder-1
// tail requires the peer's current goal to be74; remainder3 stands the PEER up.
const MAP=[0,1,7,7,2,3,7,4,5,7,7,7,6,7,7,7,8,7,7,7,9,7,7,7,10,11,12];
export function createNativePlanPutToBed(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native putToBed plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native putToBed plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 function* routeTask(a,t,slot,args){if(!known(t))return null;if(slot===0x47c)return{value:createNativePetGoalPause(world).child(a,t,slot,...args)};if(slot===0x73c)return{value:a.execution.field3ef4};if(slot===0x6e4)return{value:yield* resolveNativeTaskResultTask(createNativePlanMaltoScript(world).ownerVirtualTask(a,t,slot,...args))};return null;}
 function owner(a,t,slot,...args){if(world.invokeNativePutToBedPlanVirtual!==undefined)return call('invokeNativePutToBedPlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(routeTask(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativePutToBedPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePutToBedPlanVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* managerTask(actor,m,slot,...args){const t=m.field0;if(world.invokeNativePutToBedPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativePutToBedPlanManagerVirtual',m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);if(slot===0xc&&t?.address===0x5bf1ec)return nativePetTokenArray(m.field14,'goal')[0];return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(actor,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4,links=createNativeReferenceLink(world);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>managerTask(actor,s.field3d50,slot,...args),jump=n=>m(0x68,plan,n),peerGoal=function*(){const peer=plan.field24;return yield* managerTask(actor,peer.execution.field3d50,0xc);};
  function* finish(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0){
   plan.field34=1;
   if(plan.field28!==1){yield* jump(24);return;}
   const ownManager=s.field3d50,peer=plan.field24,peerManager=peer.execution.field3d50,current=yield* managerTask(actor,ownManager,0xc),heap=nativeRuntimeMemoryFor(actor),notifications=createNativePetGoalNotification(world);
   const argsRaw=heap.registerStackStorage(new Uint8Array(32)),av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);
   const second=constructNativeSpriteReference(av.record(16,16)),first=constructNativeSpriteReference(av.record(0,16));links.assign(second,actor);links.assign(first,actor);
   const frame=heap.registerStackStorage(new Uint8Array(0x190)),token=notifications.projectGoal(createNativeHeapRecordViews(heap,frame),0x4c);
   createNativeGoalTokens(actor,world).constructParameterizedGoal(token,0x4a,current.field38,first,second,0,0,0);heap.releaseStackStorage(argsRaw);
   try{yield* managerTask(actor,peerManager,0x10,token);}finally{notifications.destroyGoal(token);heap.releaseStackStorage(frame);}
  }
  const phase=plan.field38;
  switch(MAP[phase>>>0<=26?phase:2]){
   case 0:{v(0x740);s.field3d68=32;s.field3d5c=Math.trunc(s.field3e04/2)|0;yield* vTask(0x6b8,plan.field14);break;}
   case 1:if(plan.field40>=20){yield* jump(8);return;}break;
   case 2:{plan.field4c=0;v(0x744);createNativeFudgerControls(actor,world).setFudgerNow(0x20c8,100);const ball=v(0xe8,0x1c);s.field3cb0=ball;s.field3c80=rand2(0x20,0x40);s.field3c70=20;v(0x654,plan.field14,-1);break;}
   case 3:if(plan.field40>=15){yield* jump(8);return;}break;
   case 4:yield* jump(0);return;
   case 5:{const peer=plan.field24,target=plan.field14;links.assign(peer.execution.field3b7c,nil(target)?null:target);peer.execution.field3b8c=nil(target)?-1:3;v(0x678,0x4e,0);break;}
   case 6:{
    const peer=plan.field24,early=draw()%100>=1||low(owner(peer,peer.execution.field0,0x47c))||low(v(0x47c));
    if(early)yield* vTask(0x6e4,0x163,0x164,0,plan.field24);else yield* vTask(0x6e4,0x161,0x162,0,plan.field24);break;
   }
   case 8:if(plan.field28===0){yield* vTask(0x6e0,0x1c7,0,plan.field14,plan.field24,1);break;}yield* jump(20);return;
   case 9:yield* finish();return;
   case 10:plan.field4c=0;v(0x720,plan.field24,0x1b,1);break;
   case 11:{const goal=yield* peerGoal();if(goal.field78>=12){yield* jump(12);return;}if(plan.field40>10){yield* m(0x58);return;}yield* jump(24);return;}
   case 12:yield* jump(24);return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){
   const goal=yield* peerGoal();if(goal.field4!==0x4a){yield* m(0x58);return;}
   if(plan.field28===1){
    if(plan.field38<8&&v(0x73c)!==plan.field24){yield* m(0x58);return;}
    if(low(v(0x358,plan.field14))||!nil(v(0x33c,plan.field14))){yield* m(0x58);return;}
   }
  }
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}
  else if(remainder===3){const peer=plan.field24;owner(peer,peer.execution.field0,0x84,0,5);yield* m(0x58);}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
