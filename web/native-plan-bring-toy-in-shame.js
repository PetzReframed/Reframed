import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
// Plan7 bringToyInShame/table5bebb8. Complete5541e0..55435c; byte map554374
// sends phases0..12 to four handlers (table554360). No automatic frame.
// Phase0 approaches the cursor (4ba5a0), capturing the table before the call.
export function createNativePlanBringToyInShame(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native bringToyInShame plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native bringToyInShame plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 const cursor=()=>world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const route=(a,t,slot,args)=>{if(!known(t))return null;if(slot===0x3c4)return{value:createNativePetStateVirtuals(world).invoke(a,t,slot,...args)};return null;};
 function owner(a,t,slot,...args){if(world.invokeNativeBringToyInShamePlanVirtual!==undefined)return call('invokeNativeBringToyInShamePlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeBringToyInShamePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeBringToyInShamePlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeBringToyInShamePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeBringToyInShamePlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  switch(plan.field38>>>0<=12?plan.field38:-1){
   case 0:{v(0x740);s.flag3d70=1;s.field3d5c=s.field3e04;s.field3d80=0x16;s.field3db8=0x70;const table=s.field0;yield* ownerTask(actor,table,0x6b8,cursor());v(0x3c4);break;}
   case 4:plan.field4c=8;yield* ownerTask(actor,s.field0,0x678,0x4e,0);break;
   case 8:{const target=plan.field14;yield* ownerTask(actor,s.field0,0x6e0,0x1f4,0,target,target,1);break;}
   case 12:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1&&low(v(0x358,plan.field14))){yield* m(0x58);return;}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
