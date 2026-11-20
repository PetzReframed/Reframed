import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeGoalChaseFilter} from './native-goal-chase-filter.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePlanCatMoment} from './native-plan-cat-moment.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {randomSample} from './goal-selection.js';
// Goal88 sleepwalk5be8bc,54bb50..54bf1b/table54bf1c.
// Incoming actor DWORD reused for the second Shell RECT address.
export function createNativeGoalSleepwalk(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sleepwalk goal requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sleepwalk goal requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,children=createNativeGoalChaseFilter(world),managers=createNativePlanCatMoment(world);
 function child(a,t,slot,...args){if(world.invokeNativeSleepwalkGoalVirtual!==undefined)return call('invokeNativeSleepwalkGoalVirtual',a,t,slot,...args);if(known(t)&&(slot===0x3bc||slot===0x3ac))return createNativePetStateVirtuals(world).invoke(a,t,slot,...args);return children.child(a,t,slot,...args);}
 function* executeTask(input,goal){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativeSleepwalkGoalStackBytes',4);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==4)throw Error('Native sleepwalk goal requires shared actor and4 argument bytes.');
  const raw=heap.registerStackStorage(bytes),views=createNativeHeapRecordViews(heap,raw);views.pointers.add(0);const saved=views.record(0,4);saved.field0=input;const s=actor.execution,links=createNativeReferenceLink(world),status=goal.field34;
  const v=(slot,...args)=>child(actor,s.field0,slot,...args),m=(slot,...args)=>{const r=s.field3d50,t=r.field0;return world.invokeNativeSleepwalkGoalManagerVirtual===undefined?managers.managerVirtual(actor,r,t,slot,...args):call('invokeNativeSleepwalkGoalManagerVirtual',actor,r,t,slot,...args);},mTask=function*(slot,...args){const r=s.field3d50,t=r.field0;return yield* resolveNativeTaskResultTask(world.invokeNativeSleepwalkGoalManagerVirtual===undefined?managers.managerVirtualTask(actor,r,t,slot,...args):call('invokeNativeSleepwalkGoalManagerVirtual',actor,r,t,slot,...args));},sample=()=>randomSample(()=>call('nextRandom'))>>2,shell=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals');
  function rect(sh){const h=nativeRuntimeMemoryFor(sh);if(h)return createNativeHeapRecordViews(h,sh).record(0x2ac,16);const r=sh.field2ac;if(r&&typeof r==='object')return Object.defineProperties({},Object.fromEntries([0,4,8,12].map((off,i)=>['field'+off.toString(16),{get:()=>r['field'+off.toString(16)]??r[['left','top','right','bottom'][i]]}])));return Object.defineProperties({},Object.fromEntries([0,4,8,12].map(off=>['field'+off.toString(16),{get:()=>sh['field'+(0x2ac+off).toString(16)]}])));}
  function assign(target,old,r,indirect=false){if(target===old)return;const next=r.field4;if(next!==r){if(indirect)links.detach(r);else{next.field8=r.field8;r.field8.field4=r.field4;r.field8=r;r.field4=r;}}r.fieldc=target;if(!nil(target)){const base=target.field130,table=r.field0,offset=(base.field4+0x130)|0;if(table?.address===0x5b57ec)links.link(r,call('resolveReferenceLinkHead',target,offset));else call('linkBallStateResource',r,table,target,offset);}}
  function fallback(){goal.field44=53;goal.field68=450;goal.field28=1;}
  function* body(){goal.flag139=0;
   if(status===4){(yield* mTask(0xc)).field34=5;return;}
   if(status===3){if(goal.field28===1){goal.field28=0;goal.field3c=4;}else{const phase=goal.field3c;if(phase===4){if(sample()%100>=10){(yield* mTask(0xc)).field34=5;return;}goal.field3c=3;}else if(phase===2)goal.field3c=sample()%100>=50?4:3;else goal.field3c=(phase+1)|0;}(yield* mTask(0xc)).field34=0;(yield* mTask(0x14));return;}
   if(status!==0)return;if(v(0x18c,1)!==1){goal.field34=5;return;}v(0x3bc);v(0x3ac);goal.flag138=1;goal.field68=0;goal.field6c=0;goal.field70=0;const phase=goal.field3c;goal.field44=-1;
   switch(phase){
    case 0:goal.field44=53;goal.field68=451;return;
    case 1:{let target=null;while(true){const count=(goal.field134+1)|0;goal.field134=count;if(count>=10)break;target=v(0x958,0);if(!nil(target))break;}if(nil(target)||sample()%100<60){fallback();return;}
     const old=s.field4bac,r=s.field4ba0;assign(target,old,r);const horizontal=rect(shell());saved.field0=rect(shell());const jitterX=(sample()%61)-30,left=horizontal.field0,width=(horizontal.field8-left)|0,origin=saved.field0.field0;s.field4b70=((jitterX+Math.trunc(width/2)|0)+origin)|0;
     const vertical=rect(shell());saved.field0=rect(shell());const jitterY=(sample()%61)-30,top=vertical.field4,height=(vertical.fieldc-top)|0,originY=saved.field0.field4;s.field4b74=((jitterY+Math.trunc(height/2)|0)+originY)|0;
     const oldPlan=goal.field54,planRef=goal.field40.field8;assign(target,oldPlan,planRef);const oldGoal=goal.field14,goalRef=goal.field8;assign(target,oldGoal,goalRef);goal.field44=64;goal.field6c=0;return;}
    case 2:{const target=s.field4bac,old=goal.field54,r=goal.field40.field8;assign(target,old,r,true);const previous=goal.field14,next=goal.field8;assign(target,previous,next);goal.field68=0;goal.field44=22;return;}
    case 3:fallback();return;
    case 4:goal.field44=53;goal.field68=452;return;
   }
  }
  try{yield* body();}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,child};
}
