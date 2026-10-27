import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePetOppositeCorner} from './native-pet-opposite-corner.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativePetTokenArray} from './native-pet-manager-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
// Plan76 runAwayFromSprite/table5bef08. Complete566860..566bfb; direct
// eleven-entry table566bfc. No automatic frame: the saved plan ID is a local.
// Status0 pauses +3a0(-1,666) when the target is held by this pet. Phase0 picks
// the +b8 fear action (1, or 490a30(29,28,1) when +18c(1) is zero), then flees
// at once inside twice +3e04 or on a 70% roll; otherwise it plays action476.
export function createNativePlanRunAwayFromSprite(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native runAwayFromSprite plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native runAwayFromSprite plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),draw=()=>randomSample(()=>call('nextRandom'))>>2,choose=(a,b,c)=>[a,b,c][draw()%3];
 function route(a,t,slot,args){if(!known(t))return null;if(slot===0x548)return{value:createNativePetOppositeCorner(world).select(a,...args)};if(slot===0x8b8)return{value:createNativePetActionMapping(world).invoke(a,t,slot,...args)};return null;}
 function owner(a,t,slot,...args){if(world.invokeNativeRunAwayFromSpritePlanVirtual!==undefined)return call('invokeNativeRunAwayFromSpritePlanVirtual',a,t,slot,...args);const r=route(a,t,slot,args);if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeRunAwayFromSpritePlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeRunAwayFromSpritePlanVirtual',a,t,slot,...args));const r=route(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* managerTask(actor,m,slot,...args){const t=m.field0;if(world.invokeNativeRunAwayFromSpritePlanManagerVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeRunAwayFromSpritePlanManagerVirtual',m,t,slot,...args));if(slot===0xc&&t?.address===0x5bf1ec)return nativePetTokenArray(m.field14,'goal')[0];return yield* resolveNativeTaskResultTask(managers.managerVirtualTask(actor,m,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vTask=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>managerTask(actor,s.field3d50,slot,...args),jump=n=>m(0x68,plan,n);
  const far=()=>v(0x314,plan.field14)>=((s.field3e04<<1)|0);
  function* finish(){const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);}
  if(plan.field34===0){plan.field34=1;if(v(0x33c,plan.field14)===actor)v(0x3a0,-1,666);}
  const phase=plan.field38;
  switch(phase>>>0<=10?phase:-1){
   case 0:{
    plan.fieldb8=v(0x18c,1)!==0?1:choose(0x1d,0x1c,1);
    if(!far()){yield* jump(4);return;}
    if(draw()%100<70){yield* jump(4);return;}
    yield* vTask(0x6e0,0x1dc,0,plan.field14,plan.field24,1);break;
   }
   case 1:if(far())break;v(0x84,1,5);yield* jump(4);return;
   case 4:{
    v(0x740);const corner={};v(0x548,plan.field14,corner);const target=plan.field14;createNativeReferenceLink(world).assign(s.field3dd8,nil(target)?null:target);s.field3d84=8;
    s.field3d80=plan.field28!==0&&v(0x18c,1)===1?0x21:0x16;v(0x84,0,5);yield* vTask(0x6b4,corner.field0,corner.field4);v(0x8b8,0x60);break;
   }
   case 5:if(plan.field40>1&&s.field3d80===0x21){s.field3d80=0x16;plan.field28=0;}break;
   case 8:{const action=plan.fieldb8;plan.field28=0;v(0x720,plan.field14,action,0);break;}
   case 9:if(far())break;v(0x84,0,5);yield* jump(0);return;
   case 10:yield* jump(8);return;
  }
  if(saved!==plan.field4)return;
  if(plan.field38%4===1){
   if(low(v(0x358,plan.field14))){yield* finish();return;}
   if(plan.field3c>10){
    if(!low(v(0x26c,plan.field14))){yield* finish();return;}
    const target=plan.field14,goal=yield* managerTask(actor,target.execution.field3d50,0xc);
    if(goal.field4!==14){yield* finish();return;}
   }
  }
  const remainder=plan.field38%4;if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
