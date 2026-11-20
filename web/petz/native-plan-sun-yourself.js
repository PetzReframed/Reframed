import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {randomSample} from './goal-selection.js';
// Plan95 sunYourself/table5bf038. Complete56bbe0..56bdf0; byte map56be08 routes
// phases0..12 into the five-entry table56bdf4. Phase0 picks a random rectangle
// of Area+b0(7). With a Region modifier, the original passes only +30 to its
// +10 (the remainder register is overwritten); 490bc0 is rand2(lo,hi).
export function createNativePlanSunYourself(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native sunYourself plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native sunYourself plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 function owner(a,t,slot,...args){if(world.invokeNativeSunYourselfPlanVirtual!==undefined)return call('invokeNativeSunYourselfPlanVirtual',a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSunYourselfPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSunYourselfPlanVirtual',a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 // Area+b0 region: signed count +4 (or modifier+8(+30)); rectangles at +0, 16 bytes each.
 function region(index){const area=world.global66a820,table=area.field0;return world.invokeNativeSunYourselfWorldVirtual===undefined?createNativeAreaPermissions(world).invoke(area,table,0xb0,index):call('invokeNativeSunYourselfWorldVirtual',area,table,0xb0,index);}
 function count(r){const modifier=r.field2c;return nil(modifier)?r.field4:createNativeAreaPermissions(world).modifier(modifier,modifier.field0,8,r.field30);}
 function rectangle(r,index){
  const modifier=r.field2c;if(!nil(modifier))return createNativeAreaPermissions(world).modifier(modifier,modifier.field0,0x10,r.field30);
  const storage=r.field0,heap=nativeRuntimeMemoryFor(storage);if(!heap)throw Error('Native sunYourself plan requires actual Region rectangle backing.');
  const b=heap.bytes(storage,Math.imul(index,16),16),d=new DataView(b.buffer,b.byteOffset,16);return{field0:d.getInt32(0,true),field4:d.getInt32(4,true),field8:d.getInt32(8,true),fieldc:d.getInt32(12,true)};
 }
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeSunYourselfPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeSunYourselfPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  switch(phase>>>0<=12?phase:-1){
   case 0:{const r=region(7);if(count(r)<=0){yield* m(0x58);return;}
    const n=count(r),index=draw()%n,rect=rectangle(r,index);s.field4b78=rect.field0;s.field4b80=rect.field8;s.field4b7c=rect.field4;s.field4b84=rect.fieldc;
    plan.field70=rand2(s.field4b78,s.field4b80);plan.field74=rand2(s.field4b7c,s.field4b84);
    v(0x740);s.field3d60=-64;s.field3d64=64;const table=s.field0;yield* ownerTask(actor,table,0x6b4,plan.field70,plan.field74);break;}
   case 4:{plan.field4c=0;const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,1,0,first,second,1);break;}
   case 8:{plan.field4c=0;const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,424,0,first,second,1);break;}
   case 12:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
