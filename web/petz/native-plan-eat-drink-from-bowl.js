import {runNativeSynchronousTask,resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativePlanFollowSprite} from './native-plan-follow-sprite.js';
import {createNativePlanPickUpSprite} from './native-plan-pick-up-sprite.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetState} from './native-pet-state.js';
import {createNativePetInteractionHistory} from './native-pet-interaction-history.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeFamilyRoomToyKind,NATIVE_TOY_BASE_TABLES} from './native-family-room-toy-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {randomSample} from './goal-selection.js';
import {nativeSpriteBowlEatOffset} from './native-sprite-bowl.js';
import {nativeSpriteHotCEatOffset} from './native-sprite-hotc.js';
import {createNativeSpriteFlowers,isNativeFlowersTable} from './native-sprite-flowers.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeWildWestPump} from './native-wild-west-pump.js';
import {createNativeCatFishFood,nativeCatFishBowl} from './native-cat-fish-food.js';
// Plan24 eatDrinkFromBowl/table5beaa8. Complete558da0..55933f; fifteen targets
// 559340 and byte map55937c for phases0..72. The saved plan ID is the first
// local; the +374 heading of phase4 is cached for the -999 facing sentinel.
// Pet+680 4f41c0 retargets +4b10, resets with +84(0,5) and enters state37.
// Sprite+258 420b00 (every Pet and toy table) clears the output point;
// Sprite_Bowl tables use 4a2630 GetEatOffset instead, Sprite_HotC tables 49c940.
export function createNativePlanEatDrinkFromBowl(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native eatDrinkFromBowl plan requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native eatDrinkFromBowl plan requires synchronous ${n}.`);return r;},known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),toy=t=>nativeFamilyRoomToyKind(t)!==null||nativeStarterToyKind(t)!==null||NATIVE_TOY_BASE_TABLES.includes(t),low=x=>(Number(x)&255)!==0,nil=x=>x===null||x===0||x===undefined,base=createNativePlanFollowSprite(world),managers=createNativePlanPickUpSprite(world);
 const empty=()=>'global66acf8'in world?world.global66acf8:call('getNativeNullSprite'),cursor=()=>'global66a338'in world?world.global66a338:call('getNativeCursorSprite4ba5a0');
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 function* eatTask(a,target){const s=a.execution;createNativeReferenceLink(world).assign(s.field4b10,nil(target)?null:target);owner(a,s.field0,0x84,0,5);yield* resolveNativeTaskResultTask(createNativePetState(a,world).newStateTask(37));}
 function* routeTask(a,t,slot,args){
  if(slot===0x258&&nativeKitchenPropKind(t)==='westtrough')return{value:createNativeWildWestPump(world).invoke(a,t,slot,...args)};
  if(slot===0x258&&isNativeFlowersTable(t))return{value:createNativeSpriteFlowers(world).eatOffset(a,...args)}; //Flowers 10002c70
  if(slot===0x258&&nativeFamilyRoomToyKind(t)==='goldfish')return{value:createNativeCatFishFood(world).eatOffset(a,...args)};
  if(slot===0x258&&['bowl','seed','goldfishbowl'].includes(nativeFamilyRoomToyKind(t)))return{value:nativeSpriteBowlEatOffset(...args)}; //4a2630, also used by the replenishing Goldfish Bowl.
  if(slot===0x258&&nativeFamilyRoomToyKind(t)==='hotc')return{value:nativeSpriteHotCEatOffset(...args)};
  if(slot===0x258&&(known(t)||toy(t))){const out=args[0];out.field0=0;out.field4=0;return{value:out};}
  if(!known(t))return null;
  if(slot===0x680){yield* eatTask(a,args[0]);return{value:undefined};}
  return null;
 }
 function owner(a,t,slot,...args){if(world.invokeNativeEatDrinkFromBowlPlanVirtual!==undefined)return call('invokeNativeEatDrinkFromBowlPlanVirtual',a,t,slot,...args);const r=runNativeSynchronousTask(routeTask(a,t,slot,args));if(r)return r.value;return base.ownerVirtual(a,t,slot,...args);}
 function* ownerTask(a,t,slot,...args){if(world.invokeNativeEatDrinkFromBowlPlanVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeEatDrinkFromBowlPlanVirtual',a,t,slot,...args));const r=yield* routeTask(a,t,slot,args);if(r)return r.value;return yield* resolveNativeTaskResultTask(base.ownerVirtualTask(a,t,slot,...args));}
 function* executeTask(input,plan){
  const actor=known(input.execution.field0)?input:call('castNativeGoalCandidateOwnerToPet',input,0,0x649510,0x6477a0,1),s=actor.execution,saved=plan.field4;
  const v=(slot,...args)=>owner(actor,s.field0,slot,...args),vt=(slot,...args)=>ownerTask(actor,s.field0,slot,...args),m=(slot,...args)=>{const receiver=s.field3d50,t=receiver.field0;return resolveNativeTaskResultTask(world.invokeNativeEatDrinkFromBowlPlanManagerVirtual===undefined?managers.managerVirtualTask(actor,receiver,t,slot,...args):call('invokeNativeEatDrinkFromBowlPlanManagerVirtual',receiver,t,slot,...args));};
  const sprite=(target,slot,...args)=>owner(target,target.execution.field0,slot,...args);
  if(nativeCatFishBowl(plan.field14)){
   if(!createNativeCatFishFood(world).hold(plan.field14)){yield* m(0x58);return;}
  }
  if(plan.field34===0){plan.field34=1;plan.flag6c=0;}
  const phase=plan.field38;
  switch(phase>>>0<=72?phase:-1){
   case 0:{
    // Bug fix (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md): original 558dfc re-approaches (after a failed
    // dock, or after eating) with this plan's bowl order still set, so the pet
    // walking up in front of the bowl shoves it. Clear only that order and
    // mark the pet for re-sorting, as SetHolder 4a87c6..4a87f7 releases one.
    if(!nil(plan.field14)&&s.field3b7c.fieldc===(nativeCatFishBowl(plan.field14)??plan.field14)){s.flag3b78=1;createNativeReferenceLink(world).assign(s.field3b7c,null);s.field3b8c=-1;}
    if(low(v(0x36c,plan.field14)))v(0x3a0,-1,666);v(0x740);const roll=draw()%100;s.field3da4=1;s.field3d68=64;s.flag3d70=Number(roll<10);s.flag3d74=plan.flag6c;yield* vt(0x6b8,plan.field14);break;}
   case 1:
    // Bug fix (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md): the walk up to the bowl that phase 0 starts. The
    // scene sort (4c1ce0) keeps an overlapping pair in its old order unless one
    // of them has the one-shot re-sort byte +3b78, so a pet walking across its
    // bowl from behind stays drawn behind it and, once its bottom is more than
    // 10 pixels nearer the camera, the bowl's physics shoves the bowl. The pet
    // is marked on every update of the walk and sorted by depth instead.
    s.flag3b78=1;break;
   case 4:{
    v(0x3a0,-1,666);plan.field4c=0;v(0x744);s.field3c6c=0x49;s.field3cb0=v(0xe8,10);v(0x3ac);v(0x68c,plan.field14);
    const heading=v(0x374,actor),target=plan.field14;
    // Bug fix (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md): original 558f59..559035 orders the pet against the
    // bowl here (+3b7c bowl, +3b8c 3 or 1) before the dock walk. A pet still in
    // front of the bowl is then sorted behind it, and Alpo::DoPhysics shoves the
    // bowl as it walks to the dock point. The order is applied in phase 8 once
    // docked; this still replaces any earlier order, as the original assignment
    // did, and marks the pet for re-sorting as SetHolder 4a87c6 does.
    if(sprite(target,0x18c,7)!==6)s.field3c80=heading>64&&heading<128?50:heading>-128&&heading<-64?-50:heading;
    s.flag3b78=1;createNativeReferenceLink(world).assign(s.field3b7c,null);s.field3b8c=-1;
    const facing=s.field3c80===-999?heading:s.field3c80,point=sprite(plan.field14,0x258,{},facing);s.field3c84=point.field0;s.field3c88=point.field4;
    yield* vt(0x654,plan.field14,-1);break;
   }
   case 5:if(plan.field3c>30){yield* m(0x58);return;}break;
   case 7:plan.flag6c=1;yield* m(0x68,plan,0);return;
   case 8:{
    // Bug fix (petz/pets/bugs/original/plan-24-sorts-the-pet-behind-the-bowl.md): phase 4's original order, applied once docked.
    // A contained fish is not in the scene's direct drawing list. Order the
    // pet against its visible bowl while retaining the fish as the meal target.
    {const bowl=nativeCatFishBowl(plan.field14)??plan.field14;createNativeReferenceLink(world).assign(s.field3b7c,nil(bowl)?null:bowl);s.field3b8c=nil(bowl)?-1:sprite(bowl,0x18c,7)===6?3:1;}
    plan.field4c=0;v(0x680,plan.field14);const info=s.field4b64,value=v(0x72c,actor,2);if(world.recordNativePetInteractionHistory4ee5a0===undefined)createNativePetInteractionHistory(world).record(info.field5bb78,0x42464544,value,60);else call('recordNativePetInteractionHistory4ee5a0',info.field5bb78,0x42464544,value,60);break;}
   case 10:{const chance=v(0x410,0,25,90);if(draw()%100<chance){yield* m(0x68,plan,72);return;}break;}
   case 12:{plan.field4c=72;const target=plan.field14,pointer=cursor(),level=v(0x72c,actor,1);yield* vt(0x6e0,level<=95?414:512,1,target,pointer,1);break;}
   case 14:yield* m(0x68,plan,72);return;
   case 36:v(0x740);s.field3d68=32;yield* vt(0x6b8,plan.field14);break;
   case 37:if(!nil(v(0x33c,plan.field14)))break;v(0x84,0,5);yield* m(0x68,plan,0);return;
   case 40:{plan.field4c=36;const target=plan.field14,holder=v(0x33c,target);yield* vt(0x6e0,0x210,0,target,holder,1);break;}
   case 41:if((Number(v(0x540,plan.field14))&255)!==1){yield* m(0x68,plan,36);return;}if(!nil(v(0x33c,plan.field14)))break;v(0x84,0,5);yield* m(0x68,plan,0);return;
   case 42:if(plan.field40>10){yield* m(0x58);return;}yield* m(0x68,plan,40);return;
   case 72:{const goal=yield* m(0xc),target=goal.field14;v(0x8a8,target,empty(),1,0);yield* m(0x54);return;}
  }
  if(saved!==plan.field4)return;
  const remainder=plan.field38%4;
  if(remainder===1){
   const target=plan.field14;
   if(low(v(0x358,target))&&!low(sprite(target,0x260))&&((Math.trunc(plan.field38/4)+1)|0)!==4){yield* m(0x58);return;}
   const holder=v(0x33c,plan.field14);if(!nil(holder)&&holder!==actor&&plan.field38<12){yield* m(0x68,plan,36);return;}
   return;
  }
  if(remainder===2){plan.field34=5;yield* m(0x50,plan);}else if(remainder===3)yield* m(0x58);
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,ownerVirtual:owner,ownerVirtualTask:ownerTask};
}
