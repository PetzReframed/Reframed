import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetEventInsertion} from './native-pet-event-insertion.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
import {createNativePetCaseZSort} from './native-pet-case-z-sort.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
// Plan77 scarePet/table5bef18 (constructor567400 reads name slot6511c4).
// Complete566c70..56736b; nineteen targets56736c and byte map5673bc for
// phases0..56. 490bc0 is rand2(lo,hi): no draw when hi<=lo. Phases0 and20
// share the screen-side approach at567079; 4/16/48/52 continue to the tail.
export function createNativePlanScarePet(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native scarePet plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native scarePet plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 function shellField(owner,offset){
  const heap=nativeRuntimeMemoryFor(owner);
  if(heap){const raw=heap.bytes(owner,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof owner.field2ac==='object')return Number(owner.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;
  return Number(owner['field'+offset.toString(16)])|0;
 }
 // Pet+3ac state aims, +3c8 (4b7590) four fudger aims, +330 Case z-sort and the
 // peer's +790 event insertion.
 function route(a,t,slot,args){if(!known(t))return null;if(slot===0x3ac)return{value:createNativePetStateVirtuals(world).invoke(a,t,slot,...args)};if(slot===0x3c8){const c=createNativeFudgerControls(a,world);for(const [offset,rate] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return{value:undefined};}if(slot===0x330)return{value:createNativePetCaseZSort(world).invoke(a,t,slot,...args)};if(slot===0x790)return{value:createNativePetEventInsertion(world).invoke(a,t,slot,...args)};return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeScarePetPlanVirtual!==undefined)return call('invokeNativeScarePetPlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeScarePetPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeScarePetPlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return yield* resolveNativeTaskResultTask(r.value);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function currentGoal(manager){if(world.invokeNativeScarePetPlanManagerVirtual!==undefined)return call('invokeNativeScarePetPlanManagerVirtual',manager,manager.field0,0xc);return manager.field0?.address===0x5bf1ec?nativePetTokenArray(manager.field14,'goal')[0]:call('invokeUnknownNativeScarePetPlanManagerVirtual',manager,manager.field0,0xc);}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeScarePetPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeScarePetPlanManagerVirtual',receiver,t,slot,...args));};
  function* release(){const goal=yield* m(0xc),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);yield* m(0x54);}
  // 566d16/567045..567099: left or right screen edge, 20 below the top.
  function* screenSide(){const x=draw()%100<50?(shellField(shell(),0x2ac)+50)|0:(shellField(shell(),0x2b4)-50)|0,table=s.field0,y=(shellField(shell(),0x2b0)+20)|0;yield* ownerTask(actor,table,0x6b4,x,y);v(0x3c8);}
  if(plan.field34===0){
   plan.field34=1;if(plan.field28===0){yield* m(0x68,plan,40);return;}
   const peer=plan.field24,table=peer.execution.field0;owner(peer,table,0x790,30,empty(),actor);
  }
  const phase=plan.field38,target=()=>plan.field24;
  switch(phase>>>0<=0x38?phase:-1){
   case 0:v(0x740);createNativeReferenceLink(world).assign(s.field3dd8,target());yield* screenSide();break;
   case 4:v(0x720,target(),1,0);break;
   case 6:{const goal=currentGoal(target().execution.field3d50);if(goal.field78>=48&&draw()%100<50){v(0x84,0,5);yield* m(0x68,plan,8);return;}yield* m(0x68,plan,4);return;}
   case 8:{let angle=v(0x374,target());if(angle<0)angle=-angle|0;if(angle>50){yield* m(0x58);return;}v(0x740);s.flag3d71=0;s.field3d5c=s.field3e04;s.field3d68=32;s.field3d84=6;yield* vTask(0x6b8,target());break;}
   case 9:{const theirs=v(0x318,{},target()),mine=v(0x318,{},actor);if(mine.field4>theirs.field4){yield* m(0x58);return;}break;}
   case 12:v(0x740);s.flag3d71=0;s.field3d5c=0;s.field3d68=32;s.field3d84=7;yield* vTask(0x6b8,target());break;
   case 13:{
    const theirs=v(0x328,{},target()),mine=v(0x328,{},actor);
    if(mine.field0<theirs.field8&&mine.field4<theirs.fieldc&&mine.field8>theirs.field0&&mine.fieldc>theirs.field4){v(0x84,0,5);yield* m(0x68,plan,16);return;}
    const theirPoint=v(0x318,{},target()),myPoint=v(0x318,{},actor);if(myPoint.field4>theirPoint.field4){yield* m(0x58);return;}break;
   }
   case 16:{const t=target();yield* vTask(0x6e0,469,0,t,t,1);break;}
   case 20:v(0x740);createNativeReferenceLink(world).assign(s.field3dd8,target());s.flag3d72=1;yield* screenSide();break;
   case 24:yield* release();return;
   case 40:{
    v(0x740);const size=s.field3e04;s.flag3d70=Number(draw()%100<25);
    const height=(shellField(shell(),0x2b8)-shellField(shell(),0x2b0))|0,y=rand2((shellField(shell(),0x2b0)+Math.trunc(height/2))|0,(shellField(shell(),0x2b8)-size)|0);
    const table=s.field0,x=rand2((shellField(shell(),0x2ac)+size)|0,(shellField(shell(),0x2b4)-size)|0);yield* ownerTask(actor,table,0x6b4,x,y);break;
   }
   case 42:{let angle=v(0x374,actor);if(angle<0)angle=-angle|0;if(angle<32){yield* m(0x68,plan,48);return;}plan.field50=rand2(-32,32);break;}
   case 44:v(0x3ac);yield* vTask(0x65c,plan.field50);break;
   case 47:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,44);return;
   case 48:{const t=target();yield* vTask(0x6e0,446,0,t,t,1);break;}
   case 50:{const goal=currentGoal(target().execution.field3d50);yield* m(0x68,plan,goal.field78>=20?52:48);return;}
   case 52:s.flag3e35=0;v(0x720,target(),1,0);v(0x3c8);break;
   case 54:if(draw()%100<50){yield* m(0x68,plan,52);return;}break;
   case 56:yield* release();return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){
   const t=target();if(low(v(0x358,t))||low(v(0x330,t))||low(t.execution.flag3e0c)){yield* m(0x58);return;}
   if(plan.field38>0&&currentGoal(t.execution.field3d50).field44!==plan.field4){yield* m(0x58);return;}
  }
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
