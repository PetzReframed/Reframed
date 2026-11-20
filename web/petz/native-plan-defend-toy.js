import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
// Plan20 defendToy/table5beae8. Complete557e20..557f09, no jump table or
// automatic frame. Phase0 defends against +24 while it holds a sprite (+330c).
export function createNativePlanDefendToy(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native defendToy plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native defendToy plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 function sprite(held,slot,...args){const t=held.execution.field0;if(nativeFamilyRoomToyKind(t)&&slot===0x18c)return createNativeToyUpdateVirtuals(world)(held,t,slot,...args);if(t===NATIVE_MOUSE_SPRITE_TABLES.root&&slot===0x18c)return held.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]; /*a stolen Mouse: MouseSprite 5b7124 GetAdjValue 4206c0*/return call('invokeUnknownNativeDefendToySpriteVirtual',held,t,slot,...args);}
 const alias=(s,field)=>({get field0(){return s[field];},set field0(value){s[field]=value;}});
 // Pet+718 4f57b0: stand down, retarget +4b10, align a held 100-kind sprite, state59.
 function* defendTask(a,peer){
  const s=a.execution;base.ownerVirtual(a,s.field0,0x84,0,5);createNativeReferenceLink(world).assign(s.field4b10,nil(peer)?null:peer);
  const cursor=world.getNativeCursorSprite4ba5a0===undefined?world.global66a338:call('getNativeCursorSprite4ba5a0');
  if(s.field4b1c!==cursor){const held=peer.execution.field330c;if(!nil(held)&&sprite(held,0x18c,5)===100)sprite(held,0x2b0,1,s.field4b1c.execution.field3cb4,alias(s,'field3cb4'),alias(s,'field3cb8'));}
  yield* createNativePetState(a,world).newStateTask(59);
 }
 function owner(a,t,slot,...args){if(world.invokeNativeDefendToyPlanVirtual!==undefined)return call('invokeNativeDefendToyPlanVirtual',a,t,slot,...args);if(known(t)&&slot===0x718)return runNativeSynchronousTask(defendTask(a,...args));return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeDefendToyPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeDefendToyPlanVirtual',a,t,slot,...args));if(known(t)&&slot===0x718)return yield* defendTask(a,...args);return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeDefendToyPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeDefendToyPlanManagerVirtual',receiver,t,slot,...args));};
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  if(phase===0){const peer=plan.field24;if(nil(peer.execution.field330c)){yield* m(0x68,plan,4);return;}yield* ownerTask(actor,s.field0,0x718,peer);}
  else if(phase===4){const goal=yield* m(0xc),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
