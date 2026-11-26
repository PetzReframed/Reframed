import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeEdibleToyClicks} from './native-edible-toy-clicks.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetGoalTargetInfo} from './native-pet-goal-target-info.js';
// Plan106 tugOnSprite/table5bf080. Complete56d060..56d43f; byte map56d474
// (phases0..56) over the13-entry table56d440. Status0 clears +58 and starts at
// 44 when +26c accepts the peer. Phase44 reads the peer relationship (533170
// pair, Personality530870, lookup531440) and aims with +3c8 when it is zero.
// Phase5 compares the target's +304 result with20 (Pet+304 returns the 66b488
// sprintf buffer address, so a Pet target always passes).
const MAP=new Map([[0,0],[4,2],[5,3],[6,4],[8,5],[44,6],[48,7],[51,8],[52,9],[53,10],[54,11],[12,12],[56,12]]);
export function createNativePlanTugOnSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native tugOnSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native tugOnSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2,signed=x=>Number(x)|0;
 const shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 function shellField(s,offset){const heap=nativeRuntimeMemoryFor(s);if(heap){const b=heap.bytes(s,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}if(typeof s.field2ac==='object')return signed(s.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]]);return signed(s['field'+offset.toString(16)]);}
 // Pet+71c 4f5870: retarget +4b10, then +84(0,5) and state61.
 function* tugTask(a,target){const s=a.execution;createNativeReferenceLink(world).assign(s.field4b10,nil(target)?null:target);owner(a,s.field0,0x84,0,5);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(61));}
 function* routeTask(a,t,slot,args){
  if(slot===0x304&&['tug','stick'].includes(nativeStarterToyKind(t))){
   const clicks=createNativeEdibleToyClicks(world,createNativeToyUpdateVirtuals(world));
   return{value:clicks.distance(a,args[0])};
  }
  if(!known(t))return null;if(slot===0x71c){yield* tugTask(a,args[0]);return{value:undefined};}if(slot===0x304)return{value:0x66b488};if(slot===0x330)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};if(slot===0x6c0)return{value:createNativePetAlertActions(world).invoke(a,t,slot,...args)};if(slot===0x3c8){const c=createNativeFudgerControls(a,world);for(const [offset,rate] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return{value:undefined};}return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeTugOnSpritePlanVirtual!==undefined)return call('invokeNativeTugOnSpritePlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(routeTask(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeTugOnSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeTugOnSpritePlanVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* managerTask(actor,m,slot,...args){const t=m.field0;if(world.invokeNativeTugOnSpritePlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeTugOnSpritePlanManagerVirtual',m,t,slot,...args));return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(actor,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>managerTask(actor,s.field3d50,slot,...args),jump=n=>m(0x68,plan,n);
  if(plan.field34===0){plan.field34=1;plan.field58=0;if(low(v(0x26c,plan.field24))){yield* jump(44);return;}}
  const phase=plan.field38;
  switch(phase>>>0<=56?MAP.get(phase)??1:1){
   case 0:{v(0x740);s.field3d60=-64;s.field3d68=64;s.field3d64=64;s.flag3d70=Number(draw()%100<50);yield* vTask(0x6b8,plan.field14);break;}
   case 2:v(0x720,plan.field14,0xde,0);v(0x3c8);break;
   case 3:{
    if(!low(v(0x330,plan.field14))){yield* m(0x58);return;}
    if((Number(v(0x540,plan.field14))&255)!==1){yield* jump(0);return;}
    const target=plan.field14;if(signed(owner(target,target.execution.field0,0x304,actor))>=20)break;
    yield* jump(8);return;
   }
   case 4:yield* jump(4);return;
   case 5:plan.field4c=0;yield* vTask(0x71c,plan.field14);break;
   case 6:{
    const peer=plan.field24,out={field0:1,field4:0},heap=nativeRuntimeMemoryFor(peer.execution),guid=heap?heap.bytes(peer.execution).subarray(0x39b4,0x39c4):peer.execution.field39b4;
    createNativePetGoalTargetInfo(world).pair(v(0x2ec),guid,out);if(out.field0===0)v(0x3c8);
    v(0x740);s.flag3d71=0;s.field3d5c=(s.field3e04<<1)|0;yield* vTask(0x6b8,plan.field24);break;
   }
   case 7:{
    const rect=v(0x328,{},actor),angle=((shellField(shell(),0x2b4)-signed(rect.field8))|0)>=signed(s.field3e04)?-64:64,heading=signed(v(0x374,actor));
    if(Math.abs((angle-heading)|0)<25){yield* jump(52);return;}
    yield* vTask(0x65c,angle);if(saved!==plan.field4)return;v(0x6c0,plan.field24);s.field303c=4;break;
   }
   case 8:if(plan.field40>10){yield* m(0x58);return;}yield* jump(48);return;
   case 9:{const peer=plan.field24;yield* ownerTask(peer,peer.execution.field0,0x790,0x21,empty(),actor);v(0x720,plan.field24,0x10a,0);break;}
   case 10:if(plan.field58>5){yield* m(0x58);return;}break;
   case 11:plan.field58=(plan.field58+1)|0;yield* jump(52);return;
   case 12:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===1&&low(v(0x358,plan.field14))){yield* m(0x58);return;}
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
