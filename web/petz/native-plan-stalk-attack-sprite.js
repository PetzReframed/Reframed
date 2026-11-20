import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetOppositeCorner} from './native-pet-opposite-corner.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Plan92 StalkAttackSprite56ac20..56b35b, phase tables56b35c/56b3b4.
export function createNativePlanStalkAttackSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native stalk-attack plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native stalk-attack plan requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=n=>(Number(n)&255)!==0;
 const fallback=createNativePlanPickUpSprite(world),shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals');
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeStalkAttackOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeStalkAttackOwnerVirtual',a,t,slot,...args));if(known(t)){if(slot===0x66c||slot===0x6ec)return yield* stalkEntryTask(a,args[0],slot===0x6ec?30:31);if(slot===0x710){a.execution.field4b30=args[0];owner(a,t,0x84,0,5);return yield* createNativePetState(a,world).newStateTask(26);} /*ThrowSprite1 4f5650, phase56 +710(81)*/if(slot===0x548)return createNativePetOppositeCorner(world).select(a,...args);if(slot===0x8b8)return createNativePetActionMapping(world).invoke(a,t,slot,...args);if(slot===0x270)return createNativeGoalTargetTypes(world).invoke(a,t,slot,...args);}return yield* fallback.ownerVirtualTask(a,t,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 // Pet+66c4f3f70..4f3fdd and+6ec4f5160..4f51cd retain the target
 // before resetting stack/state. Their only behavioral difference is31/30.
 function* stalkEntryTask(actor,target,state){const s=actor.execution;createNativeReferenceLink(world).assign(s.field4b10,target);const table=s.field0;owner(actor,table,0x84,0,5);return yield* createNativePetState(actor,world).newStateTask(state);}
 function manager(a,m,t,slot,...args){if(world.invokeNativeStalkAttackManagerVirtual!==undefined)return call('invokeNativeStalkAttackManagerVirtual',m,t,slot,...args);return fallback.managerVirtual(a,m,t,slot,...args);}
 function* managerTask(a,m,t,slot,...args){if(world.invokeNativeStalkAttackManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeStalkAttackManagerVirtual',m,t,slot,...args));return yield* resolveNativeTaskResultTask(fallback.managerVirtualTask(a,m,t,slot,...args));}
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native stalk-attack plan requires shared actor.');
  const bytes=call('getNativeStalkAttackPlanStackBytes',12);if(!(bytes instanceof Uint8Array)||bytes.length!==12)throw Error('Native stalk-attack plan requires12-byte automatic storage.');const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,id=plan.field4;views.record(0,4).field0=id;
  const v=(slot,...a)=>owner(actor,s.field0,slot,...a),m=(slot,...a)=>{const o=s.field3d50;return manager(actor,o,o.field0,slot,...a);},mTask=function*(slot,...a){const o=s.field3d50;return yield* managerTask(actor,o,o.field0,slot,...a);},sample=fn=>randomSample(()=>{if(typeof fn!=='function')throw Error('Native stalk-attack plan requires nextRandom.');return fn.call(world);})>>2,random=()=>sample(world.nextRandom),percent=(fn=world.nextRandom)=>sample(fn)%100,range=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:(lo+random()%((span+1)|0))|0;},jump=function*(phase){return yield* mTask(0x68,plan,phase);},requestTask=function*(action){const second=plan.field24,first=plan.field14,table=s.field0;return (yield* ownerTask(actor,table,0x6e0,action,0,first,second,1));};
  function* finish(){if(plan.field4!==id)return;if(plan.field38%4===1){if(low(v(0x358,plan.field14))){(yield* mTask(0x58));return;}if(plan.field38>=16&&plan.field38<24&&!low(v(0x36c,plan.field14))){(yield* mTask(0x58));return;}}const remainder=plan.field38%4;if(remainder===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(remainder===3)(yield* mTask(0x58));}
  function* body(){
   if(plan.field34===0){v(0x84,0,5);plan.field34=1;if(low(v(0x36c,plan.field14))){const ball=s.field3310;if(ball===v(0xe8,3)){(yield* jump(44));return;}}}
   switch(plan.field38){
    case 0:{v(0x740);const randomFn=world.nextRandom;if(percent(randomFn)<50){(yield* jump(8));return;}v(0x548,plan.field14,views.record(4,8));createNativeReferenceLink(world).assign(s.field3dd8,plan.field14);s.field3d60=-96;s.field3d64=96;const choice=percent(randomFn),y=views.record(4,8).field4,table=s.field0;s.flag3d70=Number(choice<50);(yield* ownerTask(actor,table,0x6b4,views.record(4,8).field0,y));v(0x8b8,97);}
    // Native phase0 falls through the phase1 distance/visibility check.
    case 1:if(v(0x314,plan.field14)<Math.imul(s.field3e04,3)){(yield* jump(8));return;}if(low(v(0x358,plan.field14))){(yield* mTask(0x58));return;}break;
    case 4:(yield* vTask(0x6ec,plan.field14));break;
    case 8:(yield* vTask(0x66c,plan.field14));v(0x8b8,97);break;
    case 12:plan.field4c=8;v(0x744);(yield* vTask(0x6e8,plan.field14));break;
    case 15:if((yield* vTask(0x72c,actor,0))>50&&percent()<75)(yield* jump(8));else (yield* mTask(0x58));return;
    case 16:{const goalId=(yield* mTask(0xc)).field4,randomFn=world.nextRandom;if(goalId===23&&percent(randomFn)<80){(yield* jump(24));return;}if(percent(randomFn)>=20&&shell().field30)(yield* requestTask(153));else{(yield* jump(low(v(0x270,plan.field14))?36:20));return;}break;}
    case 18:if(low(v(0x270,plan.field14))){(yield* jump(36));return;}break;
    case 20:if(!shell().field30)(yield* requestTask(608));else{const second=plan.field24,first=plan.field14,table=s.field0;(yield* ownerTask(actor,table,0x6e0,[154,158,157][random()%3],0,first,second,1));}break;
    case 24:{const target=(yield* mTask(0xc)).field14,table=s.field0,empty='global66acf8'in world?world.global66acf8:call('getNativeCurrentPet');owner(actor,table,0x8a8,target,empty,1,0);(yield* mTask(0x54));return;}
    case 36:{const threshold=v(0x410,1,90,60),randomFn=world.nextRandom;if(percent(randomFn)<threshold){(yield* jump(percent(randomFn)<50?56:40));return;}(yield* requestTask(158));break;}
    case 38:if(percent()<75){(yield* jump(24));return;}break;
    case 40:v(0x748);s.field3cc0=v(0xe8,3);(yield* vTask(0x6d0,plan.field14,90,0,0));break;
    case 42:createNativeReferenceLink(world).assign(plan.field14.execution.field3d90,actor);break;
    case 44:{v(0x740);const choice=random();s.flag3d74=1;s.flag3d70=Number(choice%100<25);const a=shell(),b=shell(),c=shell(),table=s.field0,d=shell(),bottom=d.field2ac.bottom,top=a.field2ac.top,y=range(top,bottom),right=b.field2ac.right,left=c.field2ac.left,x=range(left,right);(yield* ownerTask(actor,table,0x6b4,x,y));break;}
    case 46:if(percent()<25){(yield* jump(52));return;}break;
    case 48:{const table=s.field0,cursor=world.getNativeStalkAttackCursor===undefined?world.global66a338:call('getNativeStalkAttackCursor');if(cursor===undefined)throw Error('Native stalk-attack plan requires original cursor singleton.');(yield* ownerTask(actor,table,0x720,cursor,1,0));break;}
    case 50:{const randomFn=world.nextRandom;if(percent(randomFn)<50){(yield* jump(percent(randomFn)<50?24:44));return;}break;}
    case 52:v(0x748);s.field3cc0=v(0xe8,20);(yield* vTask(0x6d0,plan.field14,92,0,0));break;
    case 56:(yield* vTask(0x710,81));break;
    case 58:(yield* jump(24));return;
   }(yield* finish());
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
