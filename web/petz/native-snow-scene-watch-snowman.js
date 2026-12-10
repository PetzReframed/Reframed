import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeSnowSceneTables} from './native-snow-scene-construction.js';
import {nativeSnowSceneBehaviorTables,isNativeSnowSceneBehaviorTable} from './native-snow-scene-behavior-registration.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeGoalGiftFilter} from './native-goal-gift-filter.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePettingCleanup} from './native-petting-cleanup.js';
import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';

export const isNativeSnowSceneWatchSnowmanTable=t=>isNativeSnowSceneBehaviorTable(t)&&t===nativeSnowSceneBehaviorTables(t.module).watchSnowman;
// Snow Scene.env Filter4620..485a and Execute4860..4989. Preserve the original
// bug at4740..475e rejects both stable Coal46 and Carrot47. Intentionally
// accept either adjective from one captured read; original bytes remain pinned.
export function createNativeSnowSceneWatchSnowman(world){
 const nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...args)=>{if(typeof world[n]!=='function')throw Error(`Native WatchSnowman requires ${n}.`);const r=world[n](...args);if(r?.then)throw Error(`Native WatchSnowman requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),pet=a=>known(a?.execution?.field0)?a:call('castNativeGoalCandidateOwnerToPet',a,0,0x1000baf0,0x1000bb10,1);
 const child=createNativeGoalGiftFilter(world).child;
 function v(a,slot,...args){const t=a.execution.field0;if(world.invokeNativeWatchSnowmanVirtual!==undefined)return call('invokeNativeWatchSnowmanVirtual',a,t,slot,...args);if(slot===0x6c0)return createNativePetAlertActions(world).invoke(a,t,slot,...args);return child(a,t,slot,...args);}
 const check=d=>{if(!isNativeSnowSceneWatchSnowmanTable(d.field0))throw Error('Native WatchSnowman requires canonical descriptor.');};
 function captured(fn,name){if(typeof fn!=='function')throw Error(`Native WatchSnowman requires ${name}.`);const r=fn.call(world);if(r?.then)throw Error(`Native WatchSnowman requires synchronous ${name}.`);return r;}
 function filter(d,owner,context,event,priority,first,second){
  check(d);const module=d.field0.module,h=nativeRuntimeMemoryFor(owner),bytes=call('getNativeWatchSnowmanStackBytes',owner,16);if(!(bytes instanceof Uint8Array)||bytes.length!==16)throw Error('Native WatchSnowman requires16 automatic bytes.');const raw=h.registerStackStorage(bytes),views=createNativeHeapRecordViews(h,raw),links=createNativeReferenceLink(world);let active=null;
  const finish=result=>{h.releaseStackStorage(raw);return result;};
  try{const a=pet(owner),allowChild=d.flag1b,allowInfant=d.flag1a,allowAttached=d.flag19;
   if((a.execution.field4900&65535)!==65535&&!low(allowAttached))return finish(0);
   if(low(v(a,0x47c))&&!low(allowInfant))return finish(0);if(low(v(a,0x480))&&!low(allowChild))return finish(0);
   if(context!==0||!low(v(a,0x7e8)))return finish(0);
   const getShell=world.getShlGlobals,shell=()=>captured(getShell,'getShlGlobals');if(!nil(shell())&&low(shell().flag2b))return finish(0);if(nil(shell().field30))return finish(0);
   if(nil(first.fieldc)||event!==13)return finish(0);
   const getEmpty=world.getEmptySprite??world.getNativeNullSprite??(()=>world.global66acf8),empty=()=>captured(getEmpty,'getEmptySprite');
   const initial=first.fieldc;if(initial===empty()||!low(v(initial,0x20)))return finish(0);
   const target=first.fieldc;if(nil(target))return finish(0);const adjective=v(target,0x18c,2);if(adjective!==46&&adjective!==47)return finish(0);
   const liveTarget=first.fieldc;if(low(v(a,0x358,liveTarget)))return finish(0);
   const e=empty();for(const offset of[0,4,8,12])views.pointers.add(offset);const ref=views.record(0,16);ref.field8=ref;ref.field4=ref;ref.fieldc=null;ref.field0=nativeSnowSceneTables(module).hostLink;active=ref;links.assign(ref,e);links.assign(second,ref.fieldc);
   // Original normal tail only unlinks neighbouring nodes; it neither resets
   // this automatic node's pointers nor installs a base table before returning.
   const next=ref.field4;if(next!==ref){next.field8=ref.field8;ref.field8.field4=ref.field4;}active=null;
   priority.field0=99;return finish(50);
  }catch(e){if(Number.isInteger(e?.nativeCode)){if(active)links.destroy(active,0);h.releaseStackStorage(raw);}throw e;}
 }
 function* updateGoals(a){const m=a.execution.field3d50,t=m.field0;if(world.invokeNativeWatchSnowmanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeWatchSnowmanManagerVirtual',a,m,t,0x14));if(t?.address===0x5bf1ec)return yield* createNativePettingCleanup(a,world).updateGoalsTask(m);return yield* resolveNativeTaskResultTask(call('callNativePetManagerVirtual',m,0x14));}
 // Port correction (docs petz/world/bugs/original/watchsnowman-waits-without-a-plan.md): on a failed phase 1 draw
 // the original returns at 4983 with no plan and no status. UpdateGoals 51b520 then keeps the priority 99 goal on
 // plan -1, which DispatchPlan 50c160 ignores, and nothing finishes it. The port finishes the goal there (status 5).
 // The gaze, the draw and Plan 53 are unchanged.
 function* executeGoalTask(d,owner,token){check(d);const a=pet(owner),state=token.field34|0;
  const fail=()=>{token.field34=5;};
  if(state===4){fail();return;}if(state!==0&&state!==3)return;
  const phase=token.field3c|0;
  if(state===3||(phase!==0&&phase!==1)){if(phase!==0){fail();return;}token.field3c=1;const m=a.execution.field3d50;m.field14[0].field34=0;yield* updateGoals(a);return;}
  if(phase===1){token.flag138=1;yield* resolveNativeTaskResultTask(v(a,0x6c0,token.field14));if((call('nextRandom')>>2)%100<50){token.field44=53;token.field68=461;token.field6c=1;token.field70=0;}else fail();return;}
  token.field44=34;createNativeReferenceLink(world).assign(token.field40?.field8??token.field48,token.field14);token.field68=-4;token.field6c=a.execution.field3e04;token.field70=1;
 }
 return{filter,executeGoalTask,executeGoal:(...args)=>runNativeSynchronousTask(executeGoalTask(...args))};
}
