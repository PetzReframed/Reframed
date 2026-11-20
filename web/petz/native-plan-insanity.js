import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan41 insanity/table5becd8. Complete55d0e0..55d667; nine targets55d668 and
// byte map55d68c for phases0..32. +6c is the "settled" byte: entry draws it,
// phases16/24/28 may clear it. Each run phase walks to rand2 y then x within
// 100 of the Shell view centre (signed halves of top..bottom and left..right).
export function createNativePlanInsanity(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native insanity plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native insanity plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;},half=x=>Math.trunc(x/2)|0;
 function shellField(owner,offset){
  const heap=nativeRuntimeMemoryFor(owner);
  if(heap){const raw=heap.bytes(owner,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof owner.field2ac==='object')return Number(owner.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;
  return Number(owner['field'+offset.toString(16)])|0;
 }
 function owner(a,t,slot,...args){if(world.invokeNativeInsanityPlanVirtual!==undefined)return call('invokeNativeInsanityPlanVirtual',a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeInsanityPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeInsanityPlanVirtual',a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vt=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeInsanityPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeInsanityPlanManagerVirtual',receiver,t,slot,...args));};
  function* release(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  // 55d207/55d366/55d477: rand2 y then x around the Shell view centre.
  function* wander(){
   const view=shell(),left=shellField(view,0x2ac),top=shellField(view,0x2b0),width=(shellField(view,0x2b4)-left)|0,height=(shellField(view,0x2b8)-top)|0;
   const y=rand2((half(height)+top-100)|0,(half(height)+top+100)|0),x=rand2((half(width)+left-100)|0,(half(width)+left+100)|0);
   yield* vt(0x6b4,x,y);
  }
  if(plan.field34===0){
   const role=plan.field30;plan.flag6c=0;plan.field34=1;
   if(role===1){yield* m(0x68,plan,32);return;}
   if(draw()%100<50&&plan.flag6c===0){plan.flag6c=1;yield* m(0x68,plan,16);return;}
  }
  const phase=plan.field38;
  switch(phase>>>0<=32?phase:-1){
   case 0:yield* vt(0x6e0,0x1e6,0,plan.field14,plan.field24,1);break;
   case 4:yield* release();return;
   case 16:if(draw()%100<20)plan.flag6c=0;yield* wander();break;
   case 17:if(plan.field40>7){yield* release();return;}break;
   case 20:yield* vt(0x6e0,0x1f7,0,plan.field14,plan.field24,1);break;
   case 24:if(draw()%100<40)plan.flag6c=0;yield* wander();break;
   case 28:plan.flag6c=0;yield* wander();break;
   case 32:yield* vt(0x6e0,0x1e5,0,plan.field14,plan.field24,1);break;
  }
  if(saved!==plan.field4)return;
  const current=plan.field38,remainder=current%4;
  if(remainder===2){
   if(current>16&&plan.flag6c===0&&plan.field30===0){yield* m(0x68,plan,4);return;}
   if(current>=28){yield* release();return;}
   plan.field34=5;yield* m(0x50,plan);return;
  }
  if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
