import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeDoorSelection} from './native-door-selection.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetActionViewport} from './native-pet-action-viewport.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
// Plan10 carryPet/table5beb88. Complete554f80..5557ef; byte map55583c (phases0..36)
// over the 19-entry table5557f0. No automatic frame beyond the +328 rectangle.
// 490bc0 is rand2(lo,hi); 490a00(a,b) returns a on an even shifted CRT draw.
// Door targets (4b79f0) and the Shell view centre drift by +-50..100 and keep
// 300 from each view edge before +6b4.
const MAP=[0,1,2,18,3,4,5,18,6,18,18,7,8,18,9,10,11,12,18,18,13,18,18,18,14,18,18,18,15,18,18,18,16,18,18,18,17];
export function createNativePlanCarryPet(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native carryPet plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native carryPet plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;},either=(a,b)=>draw()%2===0?a:b;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function view(offset){const value=shell(),heap=nativeRuntimeMemoryFor(value);if(heap){const raw=heap.bytes(value,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}if(typeof value.field2ac==='object')return value.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]|0;return value['field'+offset.toString(16)]|0;}
 const half=value=>Math.trunc(value/2)|0;
 // Pet+660 4f3e60: +4b10 takes the carried pet, then +84(0,5) and state22.
 function* carryTask(a,target){const s=a.execution;createNativeReferenceLink(world).assign(s.field4b10,target===0?null:target);owner(a,s.field0,0x84,0,5);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(22));}
 function* routeTask(a,t,slot,args){if(!known(t))return null;if(slot===0x330)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};if(slot===0x3b0)return{value:createNativePetStateVirtuals(world).invoke(a,t,slot,...args)};if(slot===0x47c)return{value:createNativePetGoalPause(world).child(a,t,slot,...args)};if(slot===0x4e8)return{value:createNativePetActionViewport(world).adjust(a)};if(slot===0x8b4)return{value:createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args)};if(slot===0x660){yield* carryTask(a,args[0]);return{value:undefined};}return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeCarryPetPlanVirtual!==undefined)return call('invokeNativeCarryPetPlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(routeTask(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeCarryPetPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCarryPetPlanVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* managerTask(actor,slot,...args){const m=actor.execution.field3d50,t=m.field0;if(world.invokeNativeCarryPetPlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeCarryPetPlanManagerVirtual',m,t,slot,...args));return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(actor,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4,links=createNativeReferenceLink(world);
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>managerTask(actor,slot,...args),jump=n=>m(0x68,plan,n);
  // 5551a3..5551dc: the pet stays while its +328 rectangle overlaps the Shell
  // view; otherwise +4e8 decides, stored in +6c, whether to jump to phase16.
  function* leaveView(){const rect=v(0x328,{},actor);
   if(view(0x2ac)<rect.field8&&view(0x2b0)<rect.fieldc&&view(0x2b4)>rect.field0&&view(0x2b8)>rect.field4)return false;
   const result=v(0x4e8);plan.flag6c=Number(result)&255;if(!low(result))return false;yield* jump(16);return true;}
  // 555362/5555ff: a held or holder-owned target becomes Empty in plan+8.
  function released(){const target=plan.field14;if(target===empty())return false;if(!low(v(0x358,target))&&v(0x33c,plan.field14)===empty())return false;const current=empty();if(plan.field14!==current)links.assign(plan.field8,current===0?null:current);return true;}
  function* finish(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0){plan.field34=1;s.flag4b8a=0;plan.flag6c=0;if(plan.field28===1){yield* jump(16);return;}}
  const phase=plan.field38;
  switch(MAP[phase>>>0<=36?phase:3]){
   case 0:plan.field58=0;v(0x740);s.field3da4=1;s.field3d6c=2;yield* vTask(0x6b8,plan.field24);break;
   case 1:if(yield* leaveView())return;break;
   case 2:if(plan.field2c===1){yield* jump(8);return;}break;
   case 3:v(0x720,plan.field24,1,1);break;
   case 4:{const peer=plan.field24,state=peer.execution.field302c,t=peer.execution.field0,first=owner(peer,t,0x8b4,1),second=owner(peer,t,0x8b4,2),third=owner(peer,t,0x8b4,0x17);
    if(state===first||state===second||state===third||low(owner(peer,t,0x47c))){v(0x84,0,5);yield* jump(8);return;}
    if(yield* leaveView())return;break;}
   case 5:if(plan.field40>15){yield* m(0x58);return;}yield* jump(4);return;
   case 6:v(0x744);yield* vTask(0x660,plan.field24);break;
   case 7:plan.field58=(plan.field58+1)|0;if(plan.field58>3){yield* m(0x58);return;}yield* jump(0);return;
   case 8:plan.field4c=0;v(0x748);yield* vTask(0x6d0,plan.field24,0x4c,0,0);break;
   case 9:if(plan.field2c!==1)break;yield* jump(plan.field30===1?28:36);return;
   case 10:if(plan.field3c<20){yield* jump(0);return;}yield* m(0x58);return;
   case 11:{plan.field4c=0;released();v(0x740);s.field3da4=1;s.flag3d74=1;
    const target=plan.field14;if(target!==null&&target!==0&&target!==empty()){s.field3d5c=half(s.field3e04);yield* vTask(0x6b8,plan.field14);break;}
    if(plan.field28===1){
     const door=world.selectNativeDoor4b79f0===undefined?createNativeDoorSelection(world).select():call('selectNativeDoor4b79f0');let x,y;
     if(door===null||door===0){x=half((view(0x2ac)+view(0x2b4))|0);y=half((view(0x2b0)+view(0x2b8))|0);}
     else{const d=door.execution;x=half((d.field3c70+d.field3c68)|0);y=half((d.field3c74+d.field3c6c)|0);}
     {const far=rand2(50,100),near=rand2(-100,-50);x=(x+either(near,far))|0;}
     {const far=rand2(50,100),near=rand2(-100,-50);y=(y+either(near,far))|0;}
     if(((x-view(0x2ac))|0)<=300)x=(x+300)|0;if(((view(0x2b4)-x)|0)<=300)x=(x-300)|0;
     if(((y-view(0x2b0))|0)<=300)y=(y+300)|0;if(((view(0x2b8)-y)|0)<=300)y=(y-300)|0;
     s.field3d84=9;s.field3d5c=s.field3e04;if(low(plan.flag6c))s.flag3d70=1;yield* vTask(0x6b4,x,y);break;
    }
    const y=rand2(view(0x2b0),view(0x2b8)),x=rand2(view(0x2ac),view(0x2b4));yield* vTask(0x6b4,x,y);break;}
   case 12:if(released()){yield* jump(16);return;}if(plan.field40>8&&plan.field28===1){yield* jump(20);return;}break;
   case 13:plan.field4c=0;v(0x678,0x4e,0);break;
   case 14:{const target=plan.field14;if(target!==null&&target!==0&&target!==empty()){const peer=plan.field24;owner(peer,peer.execution.field0,0x790,0x15,target,empty());}yield* finish();return;}
   case 15:if(draw()%100<50)v(0x3b0);yield* vTask(0x6e0,2,0,plan.field14,plan.field24,1);break;
   case 16:{v(0x748);v(0x3ac);s.field3cc0=v(0xe8,20);const peer=plan.field24;peer.execution.flag4b89=1;yield* vTask(0x6d0,plan.field24,0x5c,0,0);break;}
   case 17:yield* finish();return;
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===1){const peer=plan.field24;if(low(v(0x358,peer))||low(v(0x330,peer))||low(peer.execution.flag3e0c)){yield* m(0x58);return;}return;}
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
