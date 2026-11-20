import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeAreaPermissions} from './native-area-permissions.js';
import {randomSample} from './goal-selection.js';
// Plan73 rollOnGround/table5beed8. Complete565ad0..565ca4; no phase table.
// Phase0 copies a random Area permission8 rectangle into +4b78..+4b84 and walks
// to rand2 points inside it; phase4 performs action426; phase8 completes.
export function createNativePlanRollOnGround(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native rollOnGround plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native rollOnGround plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2,rand2=(lo,hi)=>{const span=(hi-lo)|0;return span<=0?lo:((draw()%((span+1)|0))+lo)|0;};
 function area(scene,table,slot,...args){if(world.invokeNativeRollOnGroundPlanWorldVirtual!==undefined)return call('invokeNativeRollOnGroundPlanWorldVirtual',scene,table,slot,...args);return createNativeAreaPermissions(world).invoke(scene,table,slot,...args);}
 function modifier(receiver,slot,...args){const captured=receiver.field0;if(world.invokeNativeRollOnGroundPlanPermissionVirtual!==undefined)return call('invokeNativeRollOnGroundPlanPermissionVirtual',receiver,captured,slot,...args);return createNativeAreaPermissions(world).modifier(receiver,captured,slot,...args);}
 const count=permission=>nil(permission.field2c)?permission.field4:modifier(permission.field2c,8,permission.field30);
 // Rectangles are signed {left,top,right,bottom} DWORDs.
 function rect(pointer,offset){const heap=nativeRuntimeMemoryFor(pointer);if(heap){const b=heap.bytes(pointer,offset,16),d=new DataView(b.buffer,b.byteOffset,16);return[0,4,8,12].map(n=>d.getInt32(n,true));}const r=offset===0?pointer:pointer[offset>>>4];return[r.field0,r.field4,r.field8,r.fieldc].map(x=>x|0);}
 function owner(a,t,slot,...args){if(world.invokeNativeRollOnGroundPlanVirtual!==undefined)return call('invokeNativeRollOnGroundPlanVirtual',a,t,slot,...args);return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeRollOnGroundPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeRollOnGroundPlanVirtual',a,t,slot,...args));return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeRollOnGroundPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeRollOnGroundPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  if(phase===0){
   const scene=world.global66a820,permission=area(scene,scene.field0,0xb0,8);
   if(count(permission)<=0){yield* m(0x58);return;}
   const size=count(permission),index=draw()%size;
   // With a modifier, +10 supplies the rectangle and the random index is unused.
   const [left,top,right,bottom]=nil(permission.field2c)?rect(permission.field0,Math.imul(index,16)):rect(modifier(permission.field2c,0x10,permission.field30),0);
   s.field4b78=left;s.field4b80=right;s.field4b7c=top;s.field4b84=bottom;
   plan.field70=rand2(s.field4b78,s.field4b80);plan.field74=rand2(s.field4b7c,s.field4b84);
   v(0x740);const y=plan.field74,x=plan.field70,table=s.field0;yield* ownerTask(actor,table,0x6b4,x,y);
  }else if(phase===4){
   plan.field4c=0;const second=plan.field24,target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,426,0,target,second,1);
  }else if(phase===8){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
