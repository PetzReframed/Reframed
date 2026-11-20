import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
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
import {createNativePetState} from './native-pet-state.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePlanMaltoScript} from './native-plan-malto-script.js';
// Plan62 nurse/table5bee28. Complete561e20..5626a7; byte map562700 (phases0..48)
// over the 22-entry table5626a8. Status0 with +28==1 inserts Goal66 (both
// references to the pet, the current goal's +38, -1/-1/-1) into the peer's
// manager before ordinary dispatch. Handlers that store +4c write the 48 left
// in EAX by the dispatch bound. The peer's current goal is read through +c.
const MAP=[0,1,21,21,2,21,21,21,3,21,21,21,4,21,21,21,5,21,21,21,6,7,8,21,9,21,21,10,11,21,21,21,12,13,14,21,15,21,21,21,16,17,21,21,18,19,20,21,10];
export function createNativePlanNurse(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native nurse plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native nurse plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 // Pet+674 4f4060: +3dc8 and +4b20 take the target, then +84(0,5) and state5.
 function* faceTask(a,target){const s=a.execution,links=createNativeReferenceLink(world);links.assign(s.field3dc8,target===0?null:target);links.assign(s.field4b20,target===0?null:target);owner(a,s.field0,0x84,0,5);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(5));}
 function* routeTask(a,t,slot,args){if(!known(t))return null;if(slot===0x3b0)return{value:createNativePetStateVirtuals(world).invoke(a,t,slot,...args)};if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};if(slot===0x6e4)return{value:yield* resolveNativeTaskResultTask(createNativePlanMaltoScript(world).ownerVirtualTask(a,t,slot,...args))};if(slot===0x674){yield* faceTask(a,args[0]);return{value:undefined};}return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeNursePlanVirtual!==undefined)return call('invokeNativeNursePlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(routeTask(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeNursePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeNursePlanVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* managerTask(actor,m,slot,...args){const t=m.field0;if(world.invokeNativeNursePlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeNursePlanManagerVirtual',m,t,slot,...args));if(slot===0x10&&t?.address===0x5bf1ec)return yield* createNativeGoalInsertion(actor,world).addGoalTask(m,...args);if(slot===0xc&&t?.address===0x5bf1ec)return nativePetTokenArray(m.field14,'goal')[0];return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(actor,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4,links=createNativeReferenceLink(world);let value=0;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>managerTask(actor,s.field3d50,slot,...args),jump=n=>m(0x68,plan,n),peerGoal=function*(){const peer=plan.field24;return yield* managerTask(actor,peer.execution.field3d50,0xc);};
  const action=function*(id){const second=plan.field24,first=plan.field14;yield* vTask(0x6e0,id,0,first,second,1);};
  // 481e80/inlined ring moves on +3b7c, then +3b8c is3 for a live target and-1 otherwise.
  const hold=()=>{const target=plan.field14;links.assign(s.field3b7c,target===0?null:target);s.field3b8c=target!==null&&target!==0?3:-1;};
  if(plan.field34===0){
   plan.field34=1;
   if(plan.field28!==1){yield* jump(32);return;}
   const ownManager=s.field3d50,peer=plan.field24,peerManager=peer.execution.field3d50,current=yield* managerTask(actor,ownManager,0xc),heap=nativeRuntimeMemoryFor(actor),notifications=createNativePetGoalNotification(world);
   const argsRaw=heap.registerStackStorage(new Uint8Array(32)),av=createNativeHeapRecordViews(heap,argsRaw);for(let i=0;i<32;i+=4)av.pointers.add(i);
   const second=constructNativeSpriteReference(av.record(16,16)),first=constructNativeSpriteReference(av.record(0,16));links.assign(second,actor);links.assign(first,actor);
   const frame=heap.registerStackStorage(new Uint8Array(0x190)),token=notifications.projectGoal(createNativeHeapRecordViews(heap,frame),0x4c);
   createNativeGoalTokens(actor,world).constructParameterizedGoal(token,0x42,current.field38,first,second,-1,-1,-1);heap.releaseStackStorage(argsRaw);
   try{yield* managerTask(actor,peerManager,0x10,token);}finally{notifications.destroyGoal(token);heap.releaseStackStorage(frame);}
  }
  const phase=plan.field38;
  switch(MAP[phase>>>0<=48?phase:47]){
   case 0:{plan.field4c=48;v(0x3a0,-1,666);v(0x740);s.field3d68=32;links.assign(s.field3dd8,plan.field24);const peer=plan.field24;yield* vTask(0x6b8,peer);break;}
   case 1:if(plan.field40>15){yield* jump(27);return;}break;
   case 2:{const out={},peer=plan.field24,point=v(0x318,out,peer),x=point.field0,y=(point.field4-55)|0,helper=s.field4aec;owner(helper,helper.execution.field0,0x38,{},x,y);
    let ball;if(draw()%100<50){plan.flag6c=1;ball=v(0xe8,16);}else{plan.flag6c=0;ball=v(0xe8,10);}
    s.field3cb0=ball;s.field3da4=1;s.field3c70=0;s.field3d60=-64;s.field3d64=64;yield* vTask(0x654,s.field4aec,-1);break;}
   case 3:{plan.field4c=48;v(0x68c,plan.field24);v(0x744);const angle=v(0x374,actor),target=low(plan.flag6c)?(angle<0?rand2(-70,-50):rand2(50,70)):rand2(-20,20);
    let difference=(target-angle)|0;if(difference<0)difference=(-difference)|0;if(difference<25){yield* jump(12);return;}v(0x3ac);yield* vTask(0x65c,target);break;}
   case 4:plan.field4c=48;yield* action(434);break;
   case 5:{plan.field4c=48;const angle=v(0x374,actor);let id=value;
    if(plan.field28===1){
     if(low(plan.flag6c)){if(angle>0){s.field4b8c=-5;id=440;plan.fieldb0=358;}else{s.field4b8c=-6;id=439;plan.fieldb0=357;}}
     else if(draw()%100<50){s.field4b8c=-6;id=437;plan.fieldb0=357;}else{s.field4b8c=-5;id=438;plan.fieldb0=358;}
    }
    yield* action(id);break;}
   case 6:plan.field4c=48;if(draw()%100<25)v(0x6c0,plan.field24);else if(draw()%100<25)v(0x3b0);yield* action(plan.fieldb0===358?436:435);break;
   case 7:{const g=yield* peerGoal();if(g.field44===plan.field4&&g.field78>=44){yield* jump(24);return;}if(plan.field40>20||g.field44!==plan.field4){yield* jump(27);return;}break;}
   case 8:yield* jump(20);return;
   case 9:{plan.field4c=48;
    if(plan.field28===1)value=plan.fieldb0;
    else{const g=yield* peerGoal();if(g.field44!==plan.field4){yield* jump(27);return;}value=g.fieldf0;hold();if(value===0){yield* jump(27);return;}}
    yield* vTask(0x6e4,value,0x167,0,plan.field24);break;}
   case 10:{const peer=plan.field24;owner(peer,peer.execution.field0,0x84,0,5);yield* m(0x58);return;}
   case 11:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
   case 12:plan.field4c=48;yield* action(430);break;
   case 13:{const g=yield* peerGoal();if(g.field44===plan.field4){if(g.field78>=20){yield* jump(36);return;}break;}yield* jump(51);return;}
   case 14:yield* jump(32);return;
   case 15:plan.field4c=48;v(0x84,0,5);hold();yield* action(427);break;
   case 16:{plan.field4c=48;hold();const peer=plan.field24;s.field3db0=owner(peer,peer.execution.field0,0xe8,16);yield* vTask(0x674,plan.field24);break;}
   case 17:{const g=yield* peerGoal();if(plan.field40>20||g.field44!==plan.field4){yield* jump(51);return;}break;}
   case 18:plan.field4c=48;hold();yield* action(427);break;
   case 19:{const g=yield* peerGoal();if(g.field44===plan.field4&&g.field78>=24){yield* jump(24);return;}break;}
   case 20:yield* jump(40);return;
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===1){yield* peerGoal();return;}
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
