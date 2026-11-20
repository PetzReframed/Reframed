import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {createNativePetRestoredAdmission} from './native-pet-restored-admission.js';
import {randomSample} from './goal-selection.js';
// Plan108 watchClouds/table5bf090. Complete56d7e0..56d9a4; no phase table.
// Phase0 requires Area permission6, then walks to rand2(-200,200) from the
// Shell view centre at floor+30; phase4 performs action425; phase8 completes.
export function createNativePlanWatchClouds(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native watchClouds plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native watchClouds plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),shell=()=>world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 function shellField(owner,offset){
  const heap=nativeRuntimeMemoryFor(owner);
  if(heap){const raw=heap.bytes(owner,offset,4);return new DataView(raw.buffer,raw.byteOffset,4).getInt32(0,true);}
  if(typeof owner.field2ac==='object')return Number(owner.field2ac[['left','top','right','bottom'][(offset-0x2ac)/4]])|0;
  return Number(owner['field'+offset.toString(16)])|0;
 }
 function area(area,table,slot,...args){
  if(world.invokeNativeWatchCloudsPlanWorldVirtual!==undefined)return call('invokeNativeWatchCloudsPlanWorldVirtual',area,table,slot,...args);
  if(slot===0xb0)return createNativeAreaPermissions(world).invoke(area,table,slot,...args);
  if(slot===0xbc)return createNativePetRestoredAdmission(world).floor(area,table,...args);
  return call('invokeUnknownNativeWatchCloudsPlanWorldVirtual',area,table,slot,...args);
 }
 function owner(a,t,slot,...args){if(world.invokeNativeWatchCloudsPlanVirtual!==undefined)return call('invokeNativeWatchCloudsPlanVirtual',a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeWatchCloudsPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeWatchCloudsPlanVirtual',a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeWatchCloudsPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeWatchCloudsPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  if(phase===0){
   const scene=world.global66a820,permission=area(scene,scene.field0,0xb0,6),modifier=permission.field2c;
   let count;if(nil(modifier))count=permission.field4;else{const argument=permission.field30,captured=modifier.field0;count=world.invokeNativeWatchCloudsPlanPermissionVirtual===undefined?createNativeAreaPermissions(world).modifier(modifier,captured,8,argument):call('invokeNativeWatchCloudsPlanPermissionVirtual',modifier,captured,8,argument);}
   if(count<=0){yield* m(0x58);return;}
   v(0x740);s.field3d60=100;s.field3d64=-100;
   const first=shell(),second=shell(),offset=rand2(-200,200),left=shellField(first,0x2ac),right=shellField(first,0x2b4);
   plan.field70=((offset+Math.trunc(((right-left)|0)/2))+shellField(second,0x2ac))|0;
   const point={get field0(){return plan.field70;},set field0(x){plan.field70=x;},get field4(){return plan.field74;},set field4(y){plan.field74=y;}};
   const now=world.global66a820,floor=area(now,now.field0,0xbc,point);
   plan.field74=(floor+30)|0;const y=plan.field74,x=plan.field70,table=s.field0;
   yield* ownerTask(actor,table,0x6b4,x,y);
  }else if(phase===4){
   plan.field4c=0;v(0x3ac);const second=plan.field24,target=plan.field14,table=s.field0;
   yield* ownerTask(actor,table,0x6e0,425,0,target,second,1);
  }else if(phase===8){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
