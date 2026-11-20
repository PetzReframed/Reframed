import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativeAlpoPhysicsArea,NATIVE_LEDGE_REFERENCE_TABLE} from './native-alpo-physics-area.js';
import {createNativePetStartupWorldReferences} from './native-pet-startup-world-references.js';
import {createNativePlanSharpenClaws} from './native-plan-sharpen-claws.js';
import {createNativePetLedgeActions} from './native-pet-ledge-actions.js';
import {randomSample} from './goal-selection.js';
// Complete Plan5/table5bebd8 coordinator5537e0..553ed8, 1784 bytes.
// b6652296f8767bc53708a551ad9810a035859d950225e0ee8d8f21e2e000753d.
export function createNativePlanBeOnLedge(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,low=x=>(Number(x)&255)!==0;
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native be-on-ledge plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native be-on-ledge plan requires synchronous ${n}.`);return r;},fallback=createNativePlanSharpenClaws(world),links=createNativeReferenceLink(world),areaCalls=createNativeAlpoPhysicsArea(world);
 const empty=()=>('global66acf8'in world?world.global66acf8:call('getNativeNullSprite'));
 function* ownerTask(actor,table,slot,...args){if(world.invokeNativeBeOnLedgeOwnerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeBeOnLedgeOwnerVirtual',actor,table,slot,...args));if(known(table)&&[0x640,0x6a8,0x6ac,0x6f8].includes(slot))return yield* createNativePetLedgeActions(world).actionTask(actor,slot,...args);return yield* fallback.ownerVirtualTask(actor,table,slot,...args);}
 const owner=(...args)=>runNativeSynchronousTask(ownerTask(...args));
 function manager(actor,m,table,slot,...args){if(world.invokeNativeBeOnLedgeManagerVirtual!==undefined)return call('invokeNativeBeOnLedgeManagerVirtual',actor,m,table,slot,...args);return fallback.managerVirtual(actor,m,table,slot,...args);}
 function* managerTask(actor,m,table,slot,...args){if(world.invokeNativeBeOnLedgeManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeBeOnLedgeManagerVirtual',actor,m,table,slot,...args));return yield* resolveNativeTaskResultTask(fallback.managerVirtualTask(actor,m,table,slot,...args));}
 function* executeTask(input,plan){
  const vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args);
  const actor=known(input?.execution?.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native be-on-ledge plan requires shared actor.');
  const raw=heap.registerStackStorage(new Uint8Array(92)),views=createNativeHeapRecordViews(heap,raw),s=actor.execution,status=plan.field34,id=plan.field4;
  const point=views.record(8,8),angleA=views.record(88,4),angleB=views.record(0,4);heap.writePointer(raw,84,input);heap.writePointer(raw,88,plan);views.record(4,4).field0=id;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const current=s.field3d50;return manager(actor,current,current.field0,slot,...args);},mTask=function*(slot,...args){const current=s.field3d50;return yield* managerTask(actor,current,current.field0,slot,...args);},ref=offset=>{for(const n of[0,4,8,12])views.pointers.add(offset+n);return views.record(offset,16);};
  let active=null,vector=null;
  function retire(){const old=active;active=null;links.destroy(old,0);}
  function weak(target){const r=ref(36);r.field8=r;r.field4=r;r.fieldc=null;r.field0=NATIVE_LEDGE_REFERENCE_TABLE;active=r;areaCalls.assign(r,target);return r;}
  const vectorViews=new WeakMap();
  function row(i){const base=heap.owner(vector.field0);let records=vectorViews.get(base);if(!records){records=createNativeHeapRecordViews(heap,base);vectorViews.set(base,records);}const offset=i*16;for(const n of[0,4,8,12])records.pointers.add(offset+n);return heap.resolvePointer(heap.token(records.record(offset,16)));}
  function cleanupVector(){const count=vector.field4,allocation=vector.field0;for(let i=0;i<count;i++)links.destroy(row(i),0);if(!nil(allocation))call('freeNativePetConstruction',allocation);vector=null;}
  function* complete(){const goal=(yield* mTask(0xc)),target=goal.field14,table=s.field0,other=empty();owner(actor,table,0x8a8,target,other,1,0);(yield* mTask(0x54));}
  function* finish(){if(id!==plan.field4)return;if(plan.field38%4===1){const r=ref(52);createNativePetStartupWorldReferences(world).caseReference(r);active=r;const blocked=plan.field14!==r.fieldc&&low(v(0x358,plan.field14));retire();if(blocked){(yield* mTask(0x58));return;}}const phase=plan.field38%4;if(phase===2){plan.field34=5;(yield* mTask(0x50,plan));}else if(phase===3)(yield* mTask(0x58));}
  function* body(){
   if(status===0){const param=plan.field28;plan.field34=1;plan.flag6e=0;if(param===1){areaCalls.assign(plan.fieldc0,s.field4968);plan.flag6e=1;(yield* mTask(0x68,plan,8));return;}}
   switch(plan.field38){
    case 0:{const special=(yield* mTask(0xc)).field4===85,target=plan.field14;heap.bytes(raw,84,1)[0]=Number(special);
     if(target===empty()){
      const avoid=(yield* mTask(0xc)).field4===32;views.pointers.add(24);vector=views.record(24,12);vector.field0=null;vector.field4=0;vector.field8=0;
      const allocation=call('allocateNativePetConstruction',1);if(nil(allocation)){const error=call('getRawMemoryErrorState');error.parameter='0';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native be-on-ledge allocation failure.'),{nativeCode:error.code});}vector.field0=allocation;
      const filter=avoid||heap.bytes(raw,84,1)[0]!==0?0:Number(v(0x18c,1)!==1),area=world.global66a820;
      if(world.invokeNativeBeOnLedgeAreaVirtual!==undefined)call('invokeNativeBeOnLedgeAreaVirtual',area,area.field0,0xac,vector,filter,0);else areaCalls.invoke(area,area.field0,0xac,vector,filter,0);
      const count=vector.field4;if(count===0||(heap.bytes(raw,84,1)[0]!==0&&count-1<1)){(yield* mTask(0x58));cleanupVector();return;}
      const index=heap.bytes(raw,84,1)[0]!==0?1:(randomSample(()=>call('nextRandom'))>>2)%count;areaCalls.assign(plan.fieldc0,row(index).fieldc);cleanupVector();
     }else{
      if(!low(target.execution.field3678.flag29)){(yield* mTask(0x58));return;}const r=weak(target.execution.field3678);areaCalls.assign(plan.fieldc0,r.fieldc);retire();if(nil(plan.fieldcc)){(yield* mTask(0x58));return;}
     }
     v(0x740);const result=v(0x74c,8,1,point,angleA,angleB,plan.fieldc0);plan.fieldbc=result;if(result===0){(yield* mTask(0x58));return;}
     s.field3d60=angleA.field0;const second=angleB.field0,flag=heap.bytes(raw,84,1)[0];s.field3d64=second;if(flag)s.flag3d74=1;else s.flag3d70=Number((randomSample(()=>call('nextRandom'))>>2)%100<50);
     const ledge=plan.fieldcc,width=(ledge.field14-ledge.fieldc)|0,y=(ledge.field10+40)|0,utility=s.field4aec;owner(utility,utility.execution.field0,0x38,views.record(16,8),Math.trunc(width/2)|0,y);
     links.assign(s.field3dd8,s.field4aec);(yield* vTask(0x6b4,point.field0,point.field4));break;
    }
    case 1:case 5:{const target=plan.field14;if(target!==empty()){const current=target.execution.field3678;if(!nil(current)){const saved=plan.fieldcc;if(saved.fieldc!==current.fieldc||saved.field10!==current.field10||saved.field14!==current.field14||saved.field18!==current.field18){(yield* mTask(0x68,plan,0));return;}}}break;}
    case 4:{const target=plan.field14;if(target!==empty()){links.assign(s.field3b7c,target);s.field3b8c=nil(target)?-1:3;(yield* vTask(0x6ac,plan.field14,plan.fieldbc));}else (yield* vTask(0x6a8,plan.fieldc0,plan.fieldbc));plan.flag6e=1;break;}
    case 6:if(plan.field2c===0){(yield* complete());return;}break;
    case 8:{if(!low(plan.flag6e)){(yield* mTask(0x58));return;}plan.flag6e=0;const target=plan.field14;if(target!==empty())(yield* vTask(0x6f8,target));else (yield* vTask(0x640,plan.fieldc0));break;}
    case 12:(yield* complete());return;
   }
   (yield* finish());
  }
  try{yield* body();heap.releaseStackStorage(raw);}catch(error){if(Number.isInteger(error?.nativeCode)){if(active)links.destroy(active,0);if(vector)cleanupVector();heap.releaseStackStorage(raw);}throw error;}
 }
 return{execute:(...args)=>runNativeSynchronousTask(executeTask(...args)),executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask,managerVirtual:manager,managerVirtualTask:managerTask};
}
