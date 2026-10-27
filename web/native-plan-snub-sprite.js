import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeFudgerControls} from './native-fudger-controls.js';
import {createNativePetFoodPreference} from './native-pet-food-preference.js';
import {createNativePetOppositeCorner} from './native-pet-opposite-corner.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan86 snubSprite/table5befa8 (constructor5694e0). Complete569520..5698ab;
// ten targets5698ac/byte map5698d4 for phases0..20. The eight locals hold the
// +548 corner; the incoming owner argument is reused for the saved plan ID.
export function createNativePlanSnubSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native snubSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native snubSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite');
 // Pet+3c8 4b7590 aims, +4dc 4fea20 food preference and +548 528960 corner.
 function route(a,t,slot,args){
  if(slot===0x3c8){const c=createNativeFudgerControls(a,world);for(const [offset,rate] of [[0x6e8,30],[0x630,30],[0x858,-40],[0x7a0,-40]])c.setAimTarget(offset,rate);return{value:undefined};}
  if(slot===0x4dc)return{value:createNativePetFoodPreference(world).invoke(a,t,slot,...args)};
  if(slot===0x548)return{value:createNativePetOppositeCorner(world).select(a,...args)};
  return null;
 }
 function owner(a,t,slot,...args){if(world.invokeNativeSnubSpritePlanVirtual!==undefined)return call('invokeNativeSnubSpritePlanVirtual',a,t,slot,...args);const r=known(t)?route(a,t,slot,args):null;if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeSnubSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeSnubSpritePlanVirtual',a,t,slot,...args));const r=known(t)?route(a,t,slot,args):null;if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 const phases=new Map([[0,0],[4,1],[6,2],[8,3],[10,4],[12,5],[14,6],[16,7],[20,8]]);
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const links=createNativeReferenceLink(world),v=(slot,...args)=>owner(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeSnubSpritePlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeSnubSpritePlanManagerVirtual',receiver,t,slot,...args));};
  // 569642/5696bd/5697c4: the current goal is Goal23 and +4dc accepts the target.
  function* goal23Accepts(){const goal=yield* m(0xc);if(goal.field4!==23)return false;const target=plan.field14,table=s.field0;return low(owner(actor,table,0x4dc,target));}
  if(plan.field34===0)plan.field34=1;
  const phase=plan.field38;
  switch(phase>>>0<=20?phases.get(phase):undefined){
   case 0:{v(0x3c8);v(0x740);const width=s.field3e04;s.field3d68=32;s.field3d5c=(width-(width>>31))>>1;const target=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6b8,target);break;}
   case 1:case 3:{const second=plan.field24,first=plan.field14,table=s.field0;yield* ownerTask(actor,table,0x6e0,phase===4?0x130:0x132,0,first,second,1);const target=plan.field14,root=s.field0;owner(actor,root,0xdc,1,target,1,2500,0);break;}
   case 2:if(yield* goal23Accepts()){yield* m(0x68,plan,20);return;}break;
   case 4:{if(yield* goal23Accepts()){yield* m(0x68,plan,20);return;}const draw=randomSample(()=>call('nextRandom'))>>2;if(draw%100<50){yield* m(0x68,plan,16);return;}break;}
   case 5:{v(0x740);const corner={},target=plan.field14,table=s.field0;owner(actor,table,0x548,target,corner);plan.field70=corner.field0;plan.field74=corner.field4;s.flag3d72=1;s.field3d80=7;const next=plan.field14;links.assign(s.field3dd8,nil(next)?null:next);const root=s.field0;yield* ownerTask(actor,root,0x6b4,corner.field0,corner.field4);break;}
   case 6:{if(yield* goal23Accepts()){yield* m(0x68,plan,20);return;}const corner={},target=plan.field14,table=s.field0;owner(actor,table,0x548,target,corner);if(plan.field70!==corner.field0||plan.field74!==corner.field4){yield* m(0x68,plan,12);return;}break;}
   case 8:{const target=plan.field14,table=s.field0;owner(actor,table,0x790,0x15,target,empty());}
   // fallthrough: 569842 continues into the phase-16 completion.
   case 7:{const goal=yield* m(0xc),target=goal.field14,table=s.field0;owner(actor,table,0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){const target=plan.field14,table=s.field0;if(low(owner(actor,table,0x358,target))){const sprite=plan.field14;if(!low(owner(sprite,sprite.execution.field0,0x260))){yield* m(0x58);return;}}}
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
