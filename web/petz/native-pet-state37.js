import {getNativeBreedVtableEvidence} from './native-breed-startup-values.js';
import {runNativeSynchronousTask} from './native-runtime-continuation.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {createNativePettingContact} from './native-petting-contact.js';
import {createNativePetPickupAttachment} from './native-pet-pickup-attachment.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativeFrameConstraints} from './native-frame-constraints.js';
import {createNativeStackReset} from './native-stack-reset.js';
import {createNativeTraitMapping} from './native-trait-mapping.js';
import {createNativePetPeerRelationshipUpdate} from './native-pet-peer-relationship-update.js';
import {createNativePetAlertActions} from './native-pet-alert-actions.js';
import {createNativePetSocialObjects} from './native-pet-social-objects.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {nativeFamilyRoomToyKind,isNativeFamilyRoomToyDrinkableTable} from './native-family-room-toy-construction.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {createNativeSpriteSeed} from './native-sprite-seed.js';
import {createNativeSpriteHotC,nativeSpriteHotCDrinkable} from './native-sprite-hotc.js';
import {nativeKitchenPropKind} from './native-kitchen-prop-tables.js';
import {createNativeWildWestPump,isNativeWildWestTroughDrinkableTable,nativeWildWestTroughDrinkable} from './native-wild-west-pump.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetInteractionHistory} from './native-pet-interaction-history.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {createNativePetEndFloorPlay} from './native-pet-end-floor-play.js';
import {randomSample} from './goal-selection.js';
import {createNativeCatFishFood,nativeCatFishBowl,nativeCatFishAvailable} from './native-cat-fish-food.js';

// RTTI type descriptors the eat state casts its +4b1c target to (59430c).
export const NATIVE_STATE37_CAST_TYPES=Object.freeze({drinkable:0x6462e8,bowl:0x6456f0});

// State37 eat, descriptor5be02c: complete4fe020..4fe535, entered through
// Pet+680 (Plan24 eatDrinkFromBowl). A SpriteDrinkable target (or one whose
// +18c(7) is 14) drinks with action0x19d; anything else eats with0x19c. Entry
// mouths the target with ball3 when it is within 64 and not type6, and
// snapshots its +318 point. Each update ends with4 once that point drifts 3 or
// more, or once the mouth ball (3) reaches the target's +328 bottom. Bit 17 of
// +3068 applies one bite: Pet+4d8 food effects, +254 and a reset when the
// target is empty (eating), or the drinkable's own handlers (drinking). Each
// completed script counts; a full pet (trait1 == 100) or an empty target ends
// eating with3, drinking may stop with3 after three sips (10%).
// Pet+4d8 4fe890 food effects: +18c(17) nutrition raises trait6 for a mature
// pet below +72c(6) 50 and always alerts; type6 food raises trait4 by10 and is
// remembered at +3f28; any other food raises trait1 by +410(15,3,6), trait2 by
// trunc(+18c(13) / +410(15,50,20)) (at least 1 on a 25% roll) and stamps
// PetzInfo +38 with time(0). The IDIV faults natively on a zero divisor.
// Pets derive from neither SpriteDrinkable nor Sprite_Bowl (RTTI hierarchy of
// 5b88c0/5b92d8), so those casts yield null for pet targets. The drinkable
// cast returns the mug's SpriteDrinkable subobject (3c68), whose [0] is DoDrink
// (49c900) and [4] IsMoreToDrink (49c930).
export function createNativePetState37(world){
 const fail=name=>{throw Error(`Native state37 requires ${name}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name](...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const known=table=>isNativeBreedVtable(table)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(table?.address),low=value=>(Number(value)&255)!==0,nil=value=>value===null||value===0;
 const draw=()=>randomSample(()=>call('nextRandom'))>>2;
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeState37Virtual!==undefined)return call('invokeNativeState37Virtual',actor,table,slot,...args);
  if(known(table)){
   if(slot===0x8b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);
   if([0x374,0x72c,0x68c].includes(slot))return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
   if([0x3a0,0x3ac,0x4a0].includes(slot))return createNativePetStateVirtuals(world).invoke(actor,table,slot,...args);
   if(slot===0xe8)return createNativePettingContact(actor,world).getModelBall(...args);
   if(slot===0xf8){const point=createNativeFrameConstraints(world).invoke(actor,table,slot,args[1]);args[0].field0=point.x;args[0].field4=point.y;return args[0];}
   if(slot===0x394)return createNativePetPickupAttachment(world).invoke(actor,table,slot,...args);
   if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);
   if(slot===0x328)return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);
   if(slot===0x84)return createNativeStackReset(actor,world).resetStack(...args);
   if(slot===0x410)return createNativeTraitMapping(actor,world).map(...args);
   if(slot===0x48c||slot===0x730)return createNativePetPeerRelationshipUpdate(world).child(actor,table,slot,...args);
   if(slot===0x820)return createNativePetAlertActions(world).invoke(actor,table,slot,...args);
   if(slot===0x2b8)return Number(draw()%100<args[0]);
   if(slot===0x4d8){foodEffects(actor,...args);if(getNativeBreedVtableEvidence(table)?.name==='Pig.dog'&&invoke(args[0],args[0].execution.field0,0x18c,13)===0)addTrait(actor,2,1);return;} //Pig.dog +4d8 10002910 tail
   if(slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  }
  if(slot===0x18c&&nativeFamilyRoomToyKind(table))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
  // Sprite_Bowl amount left (+250), bite (+254), bite size (+25c) and the
  // medicated byte (+2f4/+2f8), and a mug's SpriteDrinkable [0]/[4]. Other
  // food sprites stay explicit.
  if(nativeFamilyRoomToyKind(table)==='bowl'&&[0x250,0x254,0x25c,0x2f4,0x2f8].includes(slot))return createNativeSpriteBowl(world).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='seed'&&[0x250,0x254,0x25c].includes(slot))return createNativeSpriteSeed(world).invoke(actor,table,slot,...args); //49e3b0, 4a2540, 4a1e30
  if(nativeFamilyRoomToyKind(table)==='goldfish'){
   const fishFood=createNativeCatFishFood(world);
   if(slot===0x250)return fishFood.amount(actor);
   if(slot===0x254)return fishFood.consume(actor);
   if(slot===0x25c)return 1;
  }
  if(nativeKitchenPropKind(table)==='westtrough'&&slot===0x18c)return createNativePetSocialObjects(world).actorVirtual(actor,table,slot,...args);
  if(isNativeWildWestTroughDrinkableTable(table))return createNativeWildWestPump(world).drinkable(actor,table,slot,...args);
  if(isNativeFamilyRoomToyDrinkableTable(table))return createNativeSpriteHotC(world).invoke(actor,table,slot,...args);
  if(world.invokeNativeState37TargetVirtual!==undefined)return call('invokeNativeState37TargetVirtual',actor,table,slot,...args);
  return call('invokeUnknownNativeState37Virtual',actor,table,slot,...args);
 }
 const child=(actor,slot,...args)=>invoke(actor,actor.execution.field0,slot,...args);
 function cast(target,type){
  if(nil(target))return null;
  if(known(target.execution?.field0))return null;
  // Constructed Family Room toys: only Sprite_Bowl is a bowl and only
  // Sprite_HotC (the mugs) is drinkable, through its subobject at 3c68.
  if(nativeKitchenPropKind(target.execution?.field0)==='westtrough')return type===NATIVE_STATE37_CAST_TYPES.drinkable?nativeWildWestTroughDrinkable(target):null; //Original RTTI: SpriteDrinkable+3c60; no Sprite_Bowl base.
  const kind=nativeFamilyRoomToyKind(target.execution?.field0);
  if(kind==='hotc')return type===NATIVE_STATE37_CAST_TYPES.drinkable?nativeSpriteHotCDrinkable(target):null;
  if(kind)return kind==='bowl'&&type===NATIVE_STATE37_CAST_TYPES.bowl?target:null;
  if(world.castNativeState37Target!==undefined)return call('castNativeState37Target',target,type);
  return call('castUnknownNativeState37Target',target,type);
 }
 const trait=(actor,index)=>nativePetzInfoTraits(actor.execution.field4b64.field9b0.field0)[index];
 const traits=createNativePetBiorhythmUpdate(world);
 const addTrait=(actor,index,value)=>{const t=trait(actor,index);return traits.traitVirtual(t,t.field0,0x14,value);};
 const traitValue=(actor,index)=>{const t=trait(actor,index);return traits.traitVirtual(t,t.field0,0xc);};
 function foodEffects(actor,food){
  const s=actor.execution,nutrition=invoke(food,food.execution.field0,0x18c,17);
  if(low(child(actor,0x48c))&&nutrition>0){
   if(child(actor,0x72c,actor,6)<50)addTrait(actor,6,nutrition);
   child(actor,0x820,1);
  }
  if(invoke(food,food.execution.field0,0x18c,7)===6){
   addTrait(actor,4,10);
   createNativeReferenceLink(world).assign(s.field3f28,food);
   return;
  }
  addTrait(actor,1,child(actor,0x410,15,3,6));
  const amount=invoke(food,food.execution.field0,0x18c,13),divisor=child(actor,0x410,15,50,20);
  if(divisor===0||(amount===-2147483648&&divisor===-1))fail('nonfaulting IDIV at 4fe9c0');
  let bites=Math.trunc(amount/divisor)|0;
  if(amount>0&&bites===0&&low(child(actor,0x2b8,25)))bites=1;
  addTrait(actor,2,bites);
  s.field4b64.field38=call('nextUnixTime',null);
 }
 const bit=(s,n)=>((s.field3068>>>n)&1)!==0; //47e620
 const end=(actor,phase)=>{const manager=actor.execution.field3d50;return createNativePetEndFloorPlay(world).managerVirtualTask(actor,manager,manager.field0,0x5c,phase);};
 function record(actor,value){
  const info=actor.execution.field4b64;
  if(world.recordNativePetInteractionHistory4ee5a0!==undefined)return call('recordNativePetInteractionHistory4ee5a0',info.field5bb78,0x4d53434b,value,0x3c);
  return createNativePetInteractionHistory(world).record(info.field5bb78,0x4d53434b,value,0x3c);
 }
 function* executeTask(actor,enter,exit){
  if(!known(actor?.execution?.field0))fail('verified Pet receiver');
  const s=actor.execution;
  const fishBowl=nativeCatFishBowl(s.field4b1c),fishFood=createNativeCatFishFood(world);
  if(fishBowl&&!low(exit)){
   // Another cat may have eaten this fish since this meal was scheduled.
   // End before the food-effects callback can grant a second meal.
   if(!nativeCatFishAvailable(s.field4b1c)||(low(enter)&&!fishFood.begin(actor,s.field4b1c))){yield* end(actor,3);return;}
   fishFood.hold(s.field4b1c);
  }
  if(low(enter)){
   const target=s.field4b1c;
   s.field4b30=cast(target,NATIVE_STATE37_CAST_TYPES.drinkable)===null&&invoke(target,target.execution.field0,0x18c,7)!==14?0x19c:0x19d;
   child(actor,0x8b8,s.field4b30);s.field4b68=0;
   const angle=child(actor,0x374,actor);
   if(Math.abs(angle)<=64&&invoke(s.field4b1c,s.field4b1c.execution.field0,0x18c,7)!==6){
    // +e8(3) cleans one argument; +394 receives the pre-pushed (0,-1,0,0,1).
    const mouthTarget=s.field4b1c,ball=child(actor,0xe8,3);child(actor,0x394,mouthTarget,ball,0,-1,0,0,1);
   }
   const point=child(actor,0x318,{},s.field4b1c);s.field4b70=point.field0;s.field4b74=point.field4;
  }
  if(low(exit)){
   if(child(actor,0x72c,actor,4)>10)s.flag3ed4=1;
   child(actor,0x3a0,-1,0x29a);return;
  }
  const status={field0:0};if(low(child(actor,0x4a0,status)))return;
  if(bit(s,4)){child(actor,0x3ac);child(actor,0x68c,s.field4b1c);}
  if(bit(s,0x11)){
   const target=s.field4b1c;
   if(invoke(target,target.execution.field0,0x18c,2)===5){
    const bowl=cast(target,NATIVE_STATE37_CAST_TYPES.bowl);
    if(bowl!==null&&low(invoke(bowl,bowl.execution?.field0,0x2f4))){
     invoke(bowl,bowl.execution?.field0,0x2f8,0);
     // +72c(pet,3) cleans two arguments; 4ee5a0 receives the pre-pushed interval60.
     record(actor,child(actor,0x72c,actor,3));child(actor,0x730,actor,3,0);
    }
   }
   if(s.field4b30!==0x19d){
    // A whole fish disappears on this one bite, so it always gives food
    // effects. Preserve the native random draw and other foods' 75% rule.
    if(draw()%100<75||fishBowl!==null||invoke(s.field4b1c,s.field4b1c.execution.field0,0x18c,7)===6)child(actor,0x4d8,s.field4b1c);
    const food=s.field4b1c;invoke(food,food.execution.field0,0x254);
    const left=invoke(food,food.execution.field0,0x250),full=invoke(food,food.execution.field0,0x25c);
    if(left<=full)child(actor,0x84,0,5);
   }else{
    const drinkable=cast(s.field4b1c,NATIVE_STATE37_CAST_TYPES.drinkable);
    // 4fe308..4fe321: the subobject's own [0] DoDrink(pet) and [4] IsMoreToDrink.
    if(drinkable!==null){invoke(drinkable,drinkable.field0,0,actor);if(!low(invoke(drinkable,drinkable.field0,4)))child(actor,0x84,0,5);}
    s.flag3e35=0;
   }
  }
  const point=child(actor,0x318,{},s.field4b1c);
  if(point.field0!==s.field4b70||point.field4!==s.field4b74){
   if(Math.abs((s.field4b70-point.field0)|0)>=3||Math.abs((s.field4b74-point.field4)|0)>=3){yield* end(actor,4);return;}
   s.field4b70=point.field0;s.field4b74=point.field4;
  }
  const mouth=child(actor,0xf8,{},child(actor,0xe8,3)),rect=child(actor,0x328,{},fishBowl??s.field4b1c);
  if(((mouth.field4-rect.fieldc)|0)>=0){yield* end(actor,4);return;} //4098f0 diagnostic is a RET
  if(!(status.field0&1))return;
  s.field4b68=(s.field4b68+1)|0;
  if(s.field4b30===0x19d&&s.field4b68>3&&draw()%100<10){yield* end(actor,3);return;}
  if(s.field4b30===0x19c){
   if(traitValue(actor,1)===100){
    const chance=child(actor,0x410,0,0,100);
    if(draw()%100<chance){yield* end(actor,3);return;}
   }else{
    const target=s.field4b1c,left=invoke(target,target.execution.field0,0x250),full=invoke(target,target.execution.field0,0x25c);
    if(left<=full){yield* end(actor,3);return;}
   }
  }
  child(actor,0x8b8,s.field4b30);
  if(low(child(actor,0x4a0,status)))return;
  if(bit(s,4)){child(actor,0x3ac);child(actor,0x68c,s.field4b1c);}
 }
 const execute=(...args)=>runNativeSynchronousTask(executeTask(...args));
 return{execute,executeTask,invoke,foodEffects};
}
