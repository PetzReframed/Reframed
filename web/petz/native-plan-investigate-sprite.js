import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePersonalityStartup} from './native-personality-startup.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePlanGoToSprite} from './native-plan-go-to-sprite.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativeReferenceLink,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
//Plan42 investigateSprite55d6f0..55de8f,35 phase entries. The common tail
//uses the live plan identity and signed remainder; references own real links.
export function createNativePlanInvestigateSprite(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0,known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native investigate plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native investigate plan requires synchronous ${n}.`);return r;},fallback=createNativePlanGoToSprite(world);
 const cursor=()=>('global66a338'in world?world.global66a338:call('getNativeCursorSprite')),empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* ownerTask(a,t,slot,...args){
  if(world.invokeNativeInvestigatePlanOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeInvestigatePlanOwnerVirtual',a,t,slot,...args));
  if(slot===0x260||slot===0x270)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);
  if(known(t)){if(slot===0x68c)return owner(a,a.execution.field0,0xdc,1,args[0],0,2500,1);if(slot===0xdc)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x540)return createNativePetLocomotionVirtuals(world).invoke(a,t,slot,...args);if(slot===0x3ac)return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);if(slot===0x2ec)return a.execution.field3d44;}
  return yield* fallback.ownerVirtualTask(a,t,slot,...args);
 }
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 const manager=(a,m,t,slot,...args)=>world.invokeNativeInvestigatePlanManagerVirtual===undefined?fallback.managerVirtual(a,m,t,slot,...args):call('invokeNativeInvestigatePlanManagerVirtual',a,m,t,slot,...args);
 function* managerTask(a,m,t,slot,...args){return yield* resolveNativeTaskResultTask(world.invokeNativeInvestigatePlanManagerVirtual===undefined?fallback.managerVirtualTask(a,m,t,slot,...args):call('invokeNativeInvestigatePlanManagerVirtual',a,m,t,slot,...args));}
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);
  const bytes=call('getNativeInvestigatePlanStackBytes',44);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==44)throw Error('Native investigate plan requires shared actor and44 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),local=views.record(0,4),links=createNativeReferenceLink(world),s=actor.execution,state=plan.field34;local.field0=plan.field4;let retained=null;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),peer=(a,slot,...args)=>owner(a,a.execution.field0,slot,...args),m=(slot,...args)=>{const object=s.field3d50;return manager(actor,object,object.field0,slot,...args);},mTask=function*(slot,...args){const object=s.field3d50;return yield* resolveNativeTaskResultTask(managerTask(actor,object,object.field0,slot,...args));};
  const sample=fn=>randomSample(fn===undefined?()=>call('nextRandom'):()=>fn.call(world))>>2;
  const jump=function*(phase){return yield* mTask(0x68,plan,phase);};
  function* finish(){if(local.field0!==plan.field4)return;
   if(plan.field38%4===1){const target=plan.field14,current=cursor();if(target!==current&&low(v(0x358,target))&&!low(peer(plan.field14,0x260))){(yield* mTask(0x58));return;}
    if(plan.field3c>=30){const currentPhase=plan.field38;if(currentPhase===0||currentPhase===24){(yield* mTask(0x58));return;}}}
   const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(phase===3)(yield* mTask(0x58));
  }
  function* body(){
   if(state===0){plan.field34=1;const target=plan.field14;if(nil(target)){(yield* mTask(0x58));return;}if(peer(target,0x18c,2)===18||peer(plan.field14,0x18c,2)===35||peer(plan.field14,0x18c,2)===11){(yield* jump(20));return;}plan.field58=0;}
   switch(plan.field38){
    case 0:{v(0x740);const distance=s.field3e04;s.field3d68=32;s.flag3d70=1;s.field3d5c=(distance<<1)|0;s.flag3d7d=1;(yield* vTask(0x6b8,plan.field14));break;}
    case 1:case 9:if(plan.field40>15&&low(v(0x270,plan.field14))){(yield* jump(20));return;}break;
    case 2:{const current=cursor();if(plan.field14===current){(yield* jump(24));return;}break;}
    case 4:{const threshold=v(0x410,3,0,50),random=world.nextRandom;if(typeof random!=='function')throw Error('Native investigate plan requires nextRandom.');
     if(sample(random)%100<threshold&&peer(plan.field14,0x18c,8)<100&&!low(peer(plan.field14,0x260))&&nil(v(0x33c,plan.field14))){(yield* jump(8));return;}
     plan.field4c=0;const chance=v(0x410,3,75,25),table=s.field0,target=plan.field14,action=477+Number(sample(random)%100<chance);(yield* ownerTask(actor,table,0x720,target,action,1));break;}
    case 5:if((Number(v(0x540,plan.field14))&255)!==1){v(0x84,0,5);(yield* jump(0));return;}break;
    case 6:if(sample()%100<50||!nil(v(0x33c,plan.field14))||low(peer(plan.field14,0x260))){(yield* jump(20));return;}break;
    case 8:v(0x740);s.field3da4=1;s.field3d68=32;s.flag3d71=0;(yield* vTask(0x6b8,plan.field14));break;
    case 10:if(!low(v(0x398))||peer(plan.field14,0x18c,8)===100){(yield* jump(20));return;}break;
    case 12:plan.field4c=0;if(!nil(v(0x33c,plan.field14))){(yield* jump(0));return;}v(0x744);(yield* vTask(0x6e8,plan.field14));break;
    case 15:(yield* jump(8));return;
    case 16:{plan.field4c=0;const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,154,0,first,second,1));break;}
    case 17:if(!low(v(0x36c,plan.field14))){(yield* jump(20));return;}break;
    case 20:{for(const n of[28,32,36,40])views.pointers.add(n);const refArgument=views.record(28,16);refArgument.field8=refArgument;refArgument.field4=refArgument;const sourceTarget=plan.field14;retained=refArgument;retained.fieldc=null;retained.field0=NATIVE_SPRITE_REFERENCE_LINK_VTABLE;links.assign(retained,sourceTarget);
     const personality=v(0x2ec);if(world.learnNativeInvestigatedSprite530170===undefined)createNativePersonalityStartup(world).learn(personality,retained);else call('learnNativeInvestigatedSprite530170',personality,retained);
     const ref=retained;retained=null;links.destroy(ref,0);
     const target=plan.field14,table=s.field0,other=empty();owner(actor,table,0x790,21,target,other);
     const goal=(yield* mTask(0xc)),first=goal.field14,captured=s.field0,last=empty();owner(actor,captured,0x8a8,first,last,1,0);(yield* mTask(0x54));return;}
    case 24:{const current=cursor();links.assign(plan.field8,current);v(0x740);const table=s.field0;s.field3d68=64;(yield* ownerTask(actor,table,0x6b8,plan.field14));break;}
    case 26:{const point=v(0x318,views.record(4,8),plan.field14);plan.field70=point.field0;plan.field74=point.field4;break;}
    case 28:{plan.field4c=24;v(0x3ac);(yield* vTask(0x68c,plan.field14));v(0x744);const ball=v(0xe8,10),table=s.field0;s.field3cb0=ball;const angle=owner(actor,table,0x374,actor);s.field3c80=angle;if(angle< -64)s.field3c80=-64;if(s.field3c80>64)s.field3c80=64;(yield* vTask(0x654,plan.field14,-1));break;}
    case 29:{const point=v(0x318,views.record(12,8),plan.field14);if(plan.field70!==point.field0||plan.field74!==point.field4){(yield* jump(20));return;}break;}
    case 31:{const counter=plan.field40,object=s.field3d50;yield* managerTask(actor,object,object.field0,counter>10?0x58:0x68,...(counter>10?[]:[plan,28]));return;}
    case 32:{const count=(plan.field58+1)|0;plan.field58=count;if(count>1){(yield* jump(20));return;}v(0x3ac);(yield* vTask(0x68c,plan.field14));const target=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,386,0,target,target,1));break;}
    case 33:{const point=v(0x318,views.record(20,8),plan.field14);if(plan.field70!==point.field0||plan.field74!==point.field4){v(0x84,0,5);(yield* jump(24));return;}break;}
    case 34:(yield* jump(plan.field40>=10&&sample()%100>=50?20:32));return;
   }(yield* finish());
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode)){if(retained)links.destroy(retained,0);heap.releaseStackStorage(raw);}throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
