import {isNativeFrameActorTable} from './native-world-frame-actor-drawing.js';
import {createNativeAlpoPhysics} from './native-alpo-physics.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePaintCan} from './native-paint-can.js';
import {nativePaintActorView} from './native-paint-lifecycle.js';
import {createNativePaintModule,NATIVE_PAINT_SLOTS} from './native-paint-module.js';
import {createNativeLegacySnowGlobe,isNativeLegacySnowGlobeTable,NATIVE_LEGACY_SNOW_GLOBE_SLOTS} from './native-legacy-snow-globe.js';
import {createNativeLegacyVacuum,NATIVE_LEGACY_VACUUM_SLOTS} from './native-legacy-vacuum.js';
import {createNativeJackOLantern,NATIVE_JACK_O_LANTERN_SLOTS,nativeJackOLanternView} from './native-jack-o-lantern.js';
import {createNativeFleaCircus} from './native-flea-circus.js';
import {createNativeFishFood,NATIVE_FISH_FOOD_SLOTS} from './native-fish-food.js';
import {createNativeGoldfishBowl,NATIVE_GOLDFISH_BOWL_SLOTS} from './native-goldfish-bowl.js';
import {createNativeGoldfish,NATIVE_GOLDFISH_SLOTS} from './native-goldfish.js';
import {createNativeMarbleVase,NATIVE_MARBLE_VASE_SLOTS} from './native-marble-vase.js';
import {createNativeLegacyFeeder,isNativeLegacyFeederTable,isNativeLegacyFeederHostTable,NATIVE_LEGACY_FEEDER_SLOTS} from './native-legacy-feeder.js';
import {createNativeCatnipPlant,isNativeCatnipPlantTable,NATIVE_CATNIP_PLANT_SLOTS} from './native-catnip-plant.js';
import {createNativeMedicineBottle,NATIVE_MEDICINE_BOTTLE_SLOTS} from './native-medicine-bottle.js';
import {createNativeXmasTree,NATIVE_XMAS_TREE_SLOTS} from './native-xmas-tree.js';
import {createNativeXmasBox,NATIVE_XMAS_BOX_SLOTS} from './native-xmas-box.js';
import {createNativeXmasDecoration,NATIVE_XMAS_DECORATION_SLOTS} from './native-xmas-decoration.js';
import {createNativeLegacyDogbed,NATIVE_DOGBED_SLOTS} from './native-legacy-dogbed.js';
import {createNativeLegacySkateboard,NATIVE_SKATEBOARD_SLOTS} from './native-legacy-skateboard.js';
import {createNativeSpriteCarpet} from './native-sprite-carpet.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {createNativeLegacyEasterEgg} from './native-legacy-easter-egg.js';
import {createNativeGoalTargetTypes} from './native-goal-target-types.js';
import {createNativeSimpleClock,isNativeSimpleClockTable,NATIVE_SIMPLE_CLOCK_SLOTS} from './native-simple-clock.js';
import {createNativePropellerPlane} from './native-propeller-plane.js';
import {createNativeRedToyCarUpdate,NATIVE_RED_TOY_CAR_SLOTS} from './native-red-toy-car-update.js';
import {createNativeLegacyMenorah} from './native-legacy-menorah.js';
import {createNativePictureFrameInteractions} from './native-picture-frame-interactions.js';
import {createNativeWildWestFinds} from './native-wild-west-finds.js';
import {createNativeTumbleweed} from './native-tumbleweed.js';
import {createNativeDesertTortoise} from './native-desert-tortoise.js';
import {createNativeBirdFeeder,isNativeBirdFeederTable,NATIVE_BIRD_FEEDER_SLOTS} from './native-bird-feeder.js';
import {createNativeBalloon,NATIVE_BALLOON_SLOTS} from './native-balloon.js';
import {createNativeCircusCannon,NATIVE_CIRCUS_CANNON_SLOTS} from './native-circus-cannon.js';
import {createNativeConfettiBall,NATIVE_CONFETTI_BALL_SLOTS} from './native-confetti-ball.js';
import {createNativeSpriteStool,NATIVE_STOOL_SLOTS} from './native-sprite-stool.js';
import {createNativeActorRemoval} from './native-actor-removal.js';
import {isNativeFrameRectangleTable,createNativeFramePointVirtuals} from './native-frame-point-virtuals.js';
import {createNativeCoal,isNativeCoalTable} from './native-coal.js';
import {createNativeCoalBag,isNativeCoalBagTable,NATIVE_COAL_BAG_SLOTS} from './native-coal-bag.js';
import {createNativeSled,NATIVE_SLED_SLOTS} from './native-sled.js';
import {createNativeTreasureChest,NATIVE_TREASURE_CHEST_SLOTS} from './native-treasure-chest.js';
import {nativeKitchenPropKind,nativeScenePropModule} from './native-kitchen-prop-tables.js';
import {createNativeGarmentSprite,isNativeGarmentSlot} from './native-garment-sprite.js';
import {createNativeAlpoGrabbed} from './native-alpo-grabbed.js';
import {isNativeEnchantedBoxTable,isNativeHauntedBoxTable} from './native-enchanted-box-construction.js';
import {createNativeHauntedBox,NATIVE_HAUNTED_BOX_SLOTS} from './native-haunted-box.js';
import {createNativeEnchantedBoxDrawing} from './native-enchanted-box-drawing.js';
import {createNativeLightFrameHost} from './native-light-frame-host.js';
import {createNativeToyUse} from './native-toy-use.js';
import {createNativeAlpoDropTargets} from './native-alpo-drop-targets.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeFamilyRoomBackgroundPhases} from './native-family-room-background-phases.js';
import {createNativeToyModuleEventSound,isNativeToyModuleEventSoundTable} from './native-toy-module-event-sound.js';
import {createNativeToyPickup} from './native-toy-pickup.js';
import {createNativeReferenceLink} from './native-reference-link.js';
import {nativeFamilyRoomToyKind,nativeFamilyRoomToyHostKind} from './native-family-room-toy-construction.js';
import {isNativePictureFrameTable} from './native-family-room-picture-frame.js';
import {nativeNurseryPropKind} from './native-nursery-prop-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {nativeStarterToyKind} from './native-adoption-starter-toy-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeEdibleToyClicks} from './native-edible-toy-clicks.js';
import {createNativeAutoRollingBall,isNativeAutoRollingBallTable} from './native-auto-rolling-ball.js';
import {createNativeAlpoDrawPoint} from './native-alpo-draw-point.js';
import {createNativeToySceneMembership} from './native-toy-scene-membership.js';
import {createNativeToyCasePlacement} from './native-toy-case-placement.js';
import {createNativeSpriteBowl,NATIVE_SPRITE_BOWL_SLOTS} from './native-sprite-bowl.js';
import {createNativeSpriteTreatBox,NATIVE_SPRITE_TREAT_BOX_SLOTS,isNativeTreatBoxModuleSlot} from './native-sprite-treat-box.js';
import {createNativeSpriteFood,NATIVE_SPRITE_FOOD_SLOTS} from './native-sprite-food.js';
import {createNativeSpriteHotC,NATIVE_SPRITE_HOTC_SLOTS} from './native-sprite-hotc.js';
import {createNativeSpriteSpray,NATIVE_SPRITE_SPRAY_SLOTS} from './native-sprite-spray.js';
import {createNativeYellowCatDancer,NATIVE_YELLOW_CAT_DANCER_SLOTS,NATIVE_POM_POM_SLOTS} from './native-yellow-cat-dancer.js';
import {createNativeToyRagdoll,NATIVE_TOY_RAGDOLL_SLOTS} from './native-toy-ragdoll.js';
import {createNativeToyPlush,NATIVE_TOY_PLUSH_SLOTS} from './native-toy-plush.js';
import {NATIVE_TOY_BOOMERANG_SLOTS} from './native-toy-boomerang.js';
import {NATIVE_FLYING_BUG_SLOTS} from './native-sprite-flying-bug.js';
import {NATIVE_SPRITE_CRAB_SLOTS} from './native-sprite-crab.js';
import {NATIVE_SPRITE_BTTL_SLOTS} from './native-sprite-bttl.js';
import {createNativeMusicBox,NATIVE_MUSIC_BOX_SLOTS} from './native-music-box.js';
import {createNativeToyClassOverrides} from './native-toy-class-overrides.js';
import {createNativeKitchenCabinet,isNativeKitchenCabinetTable} from './native-kitchen-cabinet.js';
import {createNativeToySnakeBasket} from './native-toy-snake-basket.js';
import {createNativeSurprise,nativeSurpriseKind,NATIVE_SURPRISE_SLOTS} from './native-surprise.js';
import {createNativeFlute} from './native-flute.js';
import {createNativeToyGenieLamp} from './native-toy-genie-lamp.js';
import {createNativeSpriteBask,NATIVE_SPRITE_BASK_SLOTS} from './native-sprite-bask.js';
import {createNativeSpriteShel,nativeSpriteShelDrops} from './native-sprite-shel.js';
import {createNativeSpriteSeed,NATIVE_SPRITE_SEED_SLOTS} from './native-sprite-seed.js';
import {createNativeSnowball,NATIVE_SNOWBALL_SLOTS} from './native-snowball.js';
import {createNativeCarrotSeed,isNativeCarrotSeedTable} from './native-carrot-seed.js';
import {createNativeSpriteWateringCan,NATIVE_SPRITE_WATERING_CAN_SLOTS} from './native-sprite-watering-can.js';
import {createNativeSpriteFlowers,NATIVE_FLOWERS_SLOTS,NATIVE_BUTTERFLY_SLOTS,isNativeFlowersTable} from './native-sprite-flowers.js';
import {createNativeToyNightLight,isNativeNightLightTable,NATIVE_NIGHT_LIGHT_SLOTS} from './native-toy-night-light.js';
import {NATIVE_MOUSE_SPRITE_TABLES} from './native-mouse-sprite-construction.js';
const nil=value=>value===null||value===0;
// AlpoSprite byte getters a drop test asks of the dropped sprite: +140 GetBaskable 4205a0, +144 GetCaseable 4205b0,
// +14c 4205d0 (Hole), +150 4205e0 (Paint Can), +154 4205f0 (Surprise), +158 GetSBoxable 420600, +15c GetTBoxable 420610, +178 420680.
const DROP_TEST_FLAGS={0x140:'flag365c',0x144:'flag365d',0x14c:'flag365e',0x150:'flag365f',0x154:'flag3660',0x158:'flag3661',0x15c:'flag3662',0x178:'flag366a'};
const midpoint=(a,b)=>{const value=(a+b)|0;return ((value-(value>>31))|0)>>1;};
// The four original starter toys share these inherited Alpo methods.
// Only constructor-owned table identities enter these bodies.
export function createNativeToyUpdateVirtuals(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native toy update requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native toy update requires synchronous ${name}.`);return result;};
 //AttachedToGrabbing 4a88b0: SetHolder 4a86e0 (+220 of every class) with the cursor (4ba5a0), then the class's
 //+40 with a local POINT and the mouse point (the light frame host routes each class's own +40).
 function attachedToGrabbing(actor){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(8)),out=createNativeHeapRecordViews(heap,raw).record(0,8);
  try{setNativeAlpoHolder(actor,world,world.global66a338,0);const table=s.field0,shell=call('getShlGlobals'),y=shell.field2fc,x=shell.field2f8;createNativeLightFrameHost(world).invoke(actor,table,0x40,out,x,y);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
  heap.releaseStackStorage(raw);
 }
 function virtual(actor,table,slot,...args){
  if(nativeKitchenPropKind(table)?.startsWith('oc'))return nativeScenePropModule(nativeKitchenPropKind(table)).factory(world).invoke(actor,table,slot,...args); //obstacle course children answer their inherited AlpoSprite virtuals
  //AttachedToGrabbing 4a88b0 is +224 of every AlpoSprite class (tests/petz/test_native_held_sprite_drawing.py).
  if(slot===0x224&&isNativeFrameActorTable(table)&&!isNativeBreedVtable(table)&&![0x5b7e28,0x5b88c0,0x5b92d8].includes(table.address))return attachedToGrabbing(actor);
  if(slot===0x14&&nativeFamilyRoomToyHostKind(table)==='paintcan')return createNativePaintCan(world,virtual).moveInside(nativePaintActorView(nativeRuntimeMemoryFor(actor).owner(actor),'can'),...args);
  if(slot===0x14&&nativeFamilyRoomToyHostKind(table)==='xmasbox')return createNativeXmasBox(world,virtual).moveInside(actor,...args);
  const xmasKind=nativeFamilyRoomToyKind(table);
  if(xmasKind==='xmastree'&&NATIVE_XMAS_TREE_SLOTS.includes(slot))return createNativeXmasTree(world,virtual).invoke(actor,table,slot,...args);
  if(xmasKind==='xmasbox'&&NATIVE_XMAS_BOX_SLOTS.includes(slot))return createNativeXmasBox(world,virtual).invoke(actor,table,slot,...args);
  if((xmasKind==='xmasornament'||xmasKind==='xmaslight')&&NATIVE_XMAS_DECORATION_SLOTS.includes(slot))return createNativeXmasDecoration(world,virtual).invoke(actor,table,slot,...args);
  if(['xmastree','xmasbox','xmasornament','xmaslight'].includes(xmasKind)){
   if(slot===0x2c0)return createNativeAlpoPhysics(world).run(actor,...args);
   const s=actor.execution;
   if(slot===0x274)return createNativeToyUse(world,virtual).use(actor,...args); //All five Christmas roots inherit Toy SetUsed 4a88f0, including pet bump reactions.
   if([0x3c,0x40].includes(slot))return createNativeLightFrameHost(world).invoke(actor,table,slot,...args);
   if([0x190,0x2d8,0x2e0,0x2e4,0x2e8,0x1ac].includes(slot))return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);
   if(slot===0x6c)return createNativeActorRemoval(world).invoke(actor,table,slot,...args);
   if(slot===0x68)return s.flag1c8;
   if(slot===0x178)return s.flag366a;if(slot===0x170)return s.flag3669;
   const flag={0x174:'flag3669',0x17c:'flag366a',0x23c:'flag3bcc'}[slot];if(flag)return s[flag]=Number(args[0])&255;
   if(slot===0x238)return s.flag3bcc;
   if(slot===0x22c){const r=args[0],out=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x3bb0,16);out.field0=r.field0;out.field8=r.field8;out.field4=r.field4;out.fieldc=r.fieldc;return out;}
   if(slot===0x2b8){const n=call('nextRandom');return((n>>2)%100)<args[0]?1:0;}
   if(slot===0x280||slot===0x288){const b=nativeRuntimeMemoryFor(actor).bytes(actor);new DataView(b.buffer,b.byteOffset,b.length).setFloat64(slot===0x280?0x3bd0:0x3bd8,args[0],true);return;}
   if(slot===0x198)return createNativeToyPickup(world,virtual).pickup(actor,...args);
   if(slot===0x19c)return createNativeToyPickup(world,virtual).release(actor,...args);
   if(slot===0x2a8)return createNativeAlpoEventSound(world,virtual).handle(actor,...args);
   if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);
  }
  if(slot===0x20)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args); //Carpet4987f0 tests each borrowed actor through its verified IsToy body.
  if(slot===0x214)return createNativeGoalTargetTypes(world).invoke(actor,table,slot,...args); //495f40 queries canonical scene candidates through GetGrabbable420940.
  if(isNativeSimpleClockTable(table)){if(slot===0x170)return actor.execution.flag3669;if(slot===0x174)return actor.execution.flag3669=Number(args[0])&255;if(slot===0x3c||slot===0x40)return createNativeLightFrameHost(world).invoke(actor,table,slot,...args);if(NATIVE_SIMPLE_CLOCK_SLOTS.includes(slot))return createNativeSimpleClock(world,virtual).invoke(actor,table,slot,...args);if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args);}
  if(nativeFamilyRoomToyKind(table)==='clock'&&table.module?.container==='Toyz/Cuckoo Clock.toy'){ //imports GetPhysical420660/SetPhysical420670; own +19c 10001550: Sprite_Cloc::RunClicksDropped495f40, then word +3c7c=0
   if(slot===0x170)return actor.execution.flag3669;if(slot===0x174)return actor.execution.flag3669=Number(args[0])&255;
   if(slot===0x19c){createNativeSimpleClock(world).dropped(actor,...args);const b=nativeRuntimeMemoryFor(actor).bytes(actor);new DataView(b.buffer,b.byteOffset,b.length).setInt16(0x3c7c,0,true);return;} //its +2a8 10001580 is the phases clock sound
  }
   if(isNativeBirdFeederTable(table)&&NATIVE_BIRD_FEEDER_SLOTS.includes(slot))return createNativeBirdFeeder(world,virtual).invokeFeeder(actor,table,slot,...args);
  if(slot===0x1ac&&nativeKitchenPropKind(table)==='circuswagon')return nativeScenePropModule('circuswagon').factory(world).invoke(actor,table,slot,...args); //Circus10001e30, including nested Host callbacks
  if(slot>=0x140&&slot<=0x178&&DROP_TEST_FLAGS[slot]!==undefined&&(nativeFamilyRoomToyKind(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativePictureFrameTable(table)||isNativeEnchantedBoxTable(table)||isNativeFrameActorTable(table)))return actor.execution[DROP_TEST_FLAGS[slot]]; //every toy class keeps AlpoSprite 4205e0 (byte +365f, set on the Paint Brush; tests/petz/test_native_kitchen_cabinet_children.py); a Paint Can's GetDropTest asks the dropped toy. Likewise every class keeps the other drop-test bytes (tests/petz/test_native_drop_test_item_slots.py): the Coal Bag asks a dropped Sled +15c (soak-2), and any drawn frame actor (pets, the Mouse) may be the dropped sprite
  if(slot===0x2d0&&(nativeFamilyRoomToyKind(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||isNativePictureFrameTable(table)||isNativeEnchantedBoxTable(table)))return createNativeToyCasePlacement(world).place(actor,...args); //every toy class keeps ToySprite MoreAwayFrameTo 4ebc20 (tests/petz/test_native_kitchen_cabinet_children.py); Sprite_PCan 49eee0 reaches it virtually
  if(slot===0x28&&isNativeFrameRectangleTable(table))return createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor).record(0x140,16); //canonical shared GetDrawRect420c10, including heterogeneous placement candidates

  if(isNativeGarmentSlot(table,slot))return createNativeGarmentSprite(world).invoke(actor,table,slot,...args); //Sprite_Clot_Flat and its module
  if(isNativeHauntedBoxTable(table)){
   // The Haunted Box's own bodies and the AlpoSprite ones its pickup and carrying reach.
   if(NATIVE_HAUNTED_BOX_SLOTS.includes(slot))return createNativeHauntedBox(world,virtual).invoke(actor,table,slot,...args);
   if(slot===0x3c||slot===0x40)return createNativeLightFrameHost(world).invoke(actor,table,slot,...args); //GetHoldPoint 4a8180, SetHoldPoint 4a82b0
   if(slot===0x2a8)return createNativeAlpoEventSound(world,virtual).handle(actor,...args); //PlayFoleySound 4a8ce0
   if(slot===0x2ac)return createNativeAlpoEventSound(world,virtual).surface(actor); //4a9320
   if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args); //PlaySoundIndex 4a8c90
   if(slot===0x2b8){const n=call('nextRandom');return ((n>>2)%100)<args[0]?1:0;} //percentChance 420b90
  }
  if(isNativeEnchantedBoxTable(table)){
   if(slot===0x6c)return createNativeActorRemoval(world).removeAlpo(actor,...args); // Both box modules import AlpoSprite::SetDeleted 4a85e0.
   if(slot===0x274)return; //both boxes' own +274 (10002300/10002860) is ret 4
   if(slot===0x2a8)return createNativeAlpoEventSound(world,virtual).handle(actor,...args); //Enchanted Box imports PlayFoleySound 4a8ce0 (ordinal 5666)
   if(slot===0x2ac)return createNativeAlpoEventSound(world,virtual).surface(actor); //and PlaySurfaceContactSound 4a9320 (ordinal 5678)
   if(slot===0x2a4)return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args); //PlaySoundIndex 4a8c90
   // Enchanted Box +198 10002090: +2a4 PlaySoundIndex(local, 2, 0, 100, 0, 0), then ToySprite::RunClicksGrabbed("GrabbedA").
   // +19c 100020d0: ToySprite::RunClicksDropped(open ? SpinA : DropA, open ? SpinA : RestA), then +38 at the draw point 5 lower.
   // (The Haunted Box's own 10002620/10002630 are routed above, in native-haunted-box.js.)
   if(slot===0x198||slot===0x19c){const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),raw=heap.registerStackStorage(new Uint8Array(slot===0x198?0x14:0x10)),views=createNativeHeapRecordViews(heap,raw);
    try{if(slot===0x198){virtual(actor,s.field0,0x2a4,views.record(0,0x14),2,0,100,0,0);heap.releaseStackStorage(raw);return createNativeToyPickup(world,virtual).pickup(actor,'GrabbedA');}
     const open=s.flag3c91!==0;createNativeToyPickup(world,virtual).release(actor,open?'SpinA':'DropA',open?'SpinA':'RestA');
     const point=virtual(actor,s.field0,0x34,views.record(8,8)),y=(point.field4+5)|0;point.field4=y;virtual(actor,s.field0,0x38,views.record(0,8),point.field0,y);heap.releaseStackStorage(raw);return;
    }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}}
  }
  if(isNativePictureFrameTable(table)&&(slot===0x194||slot===0x19c)){const api=createNativePictureFrameInteractions(world);return slot===0x194?api.clicked(actor):api.dropped(actor,...args);}
  if(isNativePictureFrameTable(table)&&(slot===0x3c||slot===0x40))return createNativeLightFrameHost(world).invoke(actor,table,slot,...args); //all five modules import Alpo hold4a8180/4a82b0
  if(['legacyglobe','vacuum'].includes(nativeFamilyRoomToyKind(table))&&slot===0x1a0)return createNativeAlpoGrabbed(world,virtual).invoke(actor,table,slot); //Original P4 +1a4 named Alpo grabbed, P5 4a7780.
  if(isNativeEnchantedBoxTable(table)&&slot===0x1a0)return createNativeAlpoGrabbed(world,virtual).run(actor);
  if(isNativeEnchantedBoxTable(table)&&slot===0x40)return createNativeEnchantedBoxDrawing(world).setDrawPoint(actor,...args);
  if(slot===0x6c&&(nativeFamilyRoomToyKind(table)||nativeAdoptionBallKind(table)||nativeStarterToyKind(table)||isNativePictureFrameTable(table)))return createNativeActorRemoval(world).invoke(actor,table,slot,...args); //every toy, ball, starter and frame table holds AlpoSprite4a85e0 (ordinal 6251; P3 modules at +68), Sprite_Spra/Sprite_Danc 499cc0; the Vacuum reaches seeds, crumbs, feathers, snowballs, dirt, butterflies and the 74 gems
  if(slot===0x2d8&&nativeFamilyRoomToyKind(table)==='balloon')return createNativeAdoptionStarterToyInitialization(world).initialize(actor,...args); //all three original color tables inherit InitToy4eb890
  if(nativeFamilyRoomToyKind(table)==='balloon'&&NATIVE_BALLOON_SLOTS.includes(slot))return createNativeBalloon(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='cannon'&&NATIVE_CIRCUS_CANNON_SLOTS.includes(slot))return createNativeCircusCannon(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='confetti'&&NATIVE_CONFETTI_BALL_SLOTS.includes(slot))return createNativeConfettiBall(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='jackolantern'&&NATIVE_JACK_O_LANTERN_SLOTS.includes(slot))return createNativeJackOLantern(world).invoke(actor,table,slot,...args); //no dispatch: the Jack's own virtual routes pet candidates' +10/+18/+47c/+3a0/+410/+414 to their class bodies and its other calls back through this router
  if(nativeFamilyRoomToyKind(table)==='fleacircus'&&slot===0x2e4)return createNativeFleaCircus(world,virtual).properties(actor,...args);
  if(slot===0x68&&nativeFamilyRoomToyKind(table)==='bask')return actor.execution.flag1c8; //Wicker Basket/Nest Bed and Sprite_Bask inherit IsDeleted420c90; Brush Added tests the container before its paint-color adjective.
  if([0x68,0x178].includes(slot)&&['paintcan','paintbrush'].includes(nativeFamilyRoomToyKind(table)))return actor.execution[slot===0x68?'flag1c8':'flag366a']; //original EXE/module GetSaveable420680, including destructor base publication
  if(['paintcan','paintbrush'].includes(nativeFamilyRoomToyKind(table))&&NATIVE_PAINT_SLOTS[nativeFamilyRoomToyKind(table)==='paintcan'?'can':'brush'].includes(slot))return createNativePaintModule(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='fishfood'&&NATIVE_FISH_FOOD_SLOTS.includes(slot))return createNativeFishFood(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='goldfishbowl'&&NATIVE_GOLDFISH_BOWL_SLOTS.includes(slot))return createNativeGoldfishBowl(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='goldfish'&&NATIVE_GOLDFISH_SLOTS.includes(slot))return createNativeGoldfish(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='medicine'&&NATIVE_MEDICINE_BOTTLE_SLOTS.includes(slot))return createNativeMedicineBottle(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='vacuum'&&NATIVE_LEGACY_VACUUM_SLOTS.includes(slot))return createNativeLegacyVacuum(world,virtual).invoke(actor,table,slot,...args); //Vacuum's own P4 bodies at P5 slots; other slots are named ToySprite imports
  if(nativeFamilyRoomToyKind(table)==='dogbed'&&NATIVE_DOGBED_SLOTS.includes(slot))return createNativeLegacyDogbed(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='dogbed'&&(slot===0x164||slot===0x218))return actor.execution[slot===0x164?'flag3665':'flag3667']=Number(args[0])&255;
  if(nativeFamilyRoomToyKind(table)==='skateboard'&&NATIVE_SKATEBOARD_SLOTS.includes(slot))return createNativeLegacySkateboard(world,virtual).invoke(actor,table,slot,...args); //Skateboard's own P4 bodies at P5 slots; other slots are named ToySprite imports
  if(nativeFamilyRoomToyKind(table)==='skateboard'&&(slot===0x164||slot===0x218))return actor.execution[slot===0x164?'flag3665':'flag3667']=Number(args[0])&255;
  if(nativeFamilyRoomToyKind(table)==='carpet'){const api=createNativeSpriteCarpet(world,virtual);if(slot===0x19c)return api.dropped(actor,...args);if(slot===0x1fc)return api.added(actor,...args);if(slot===0x200)return api.removed(actor,...args);if(slot===0x204)return api.holdPoint(actor,...args);}
  if(nativeFamilyRoomToyKind(table)==='easterbasket'&&slot===0x1a4)return createNativeLegacyEasterBasket(world,virtual).accepts(actor,...args);
  if(nativeFamilyRoomToyKind(table)==='easteregg'&&slot===0x1e0)return nativeRuntimeMemoryFor(actor).bytes(actor)[0x3b9e]; //GetIsFalling420790
  if(nativeFamilyRoomToyKind(table)==='easteregg'&&slot===0x19c)return createNativeLegacyEasterEgg(world,virtual).dropped(actor,...args);
  if(nativeFamilyRoomToyKind(table)==='easteregg'&&slot===0x2a8)return createNativeLegacyEasterEgg(world,virtual).foley(actor,...args);
  if(['legacyglobe','jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','bugbarn','legacyroach','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','vacuum'].includes(nativeFamilyRoomToyKind(table))){const kind=nativeFamilyRoomToyKind(table),s=actor.execution;if([0x190,0x2d8,0x2e0,0x2e4,0x1ac].includes(slot))return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);if(kind==='redcar'&&NATIVE_RED_TOY_CAR_SLOTS.includes(slot))return createNativeRedToyCarUpdate(world,virtual).invoke(actor,table,slot,...args);if(kind==='plane'){const plane=createNativePropellerPlane(world,virtual);if(slot===0x2a8)return plane.foley(actor,...args);if(slot===0x198)return plane.grabbed(actor,...args);if(slot===0x19c)return plane.dropped(actor,...args);if(slot===0x164)return s.flag3665=Number(args[0])&255;}if(slot===0x2a8&&kind==='menorah')return createNativeLegacyMenorah(world,virtual).foley(actor,...args);if(slot===0x2a8&&kind==='wwfind')return createNativeWildWestFinds(world,virtual).foley(actor,...args);if(slot===0x198&&kind==='flute')return createNativeFlute(world,virtual).grabbed(actor,...args); /*Flute RunClicksGrabbed 10001370*/if(slot===0x2a8&&kind==='tumbleweed')return createNativeTumbleweed(world,virtual).foley(actor,...args);if(kind==='tortoise'&&slot===0x198)return createNativeDesertTortoise(world,virtual).grabbed(actor,...args);if(kind==='tortoise'&&slot===0x19c)return createNativeDesertTortoise(world,virtual).dropped(actor,...args);if(kind==='tortoise'&&slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args); /* inherited SetDrawRect4a8040, directional film reconciliation */if(kind==='tortoise'&&slot===0x264)return 1;if(slot===0x170)return s.flag3669;if(slot===0x174)return s.flag3669=Number(args[0])&255;if(slot===0x2b8){const n=call('nextRandom');return((n>>2)%100)<args[0]?1:0;}if(slot===0x2c8)return createNativeToyClassOverrides(world).smoothPolarOffset(actor,...args);if(slot===0x280||slot===0x288){const b=nativeRuntimeMemoryFor(actor).bytes(actor);new DataView(b.buffer,b.byteOffset,b.length).setFloat64(slot===0x280?0x3bd0:0x3bd8,args[0],true);return;}if(slot===0x27c){const b=nativeRuntimeMemoryFor(actor).bytes(actor);return new DataView(b.buffer,b.byteOffset,b.length).getFloat64(0x3bd0,true);}}
  if(nativeFamilyRoomToyKind(table)==='stol'&&NATIVE_STOOL_SLOTS.includes(slot))return createNativeSpriteStool(world,virtual).invoke(actor,table,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='sled'){if(NATIVE_SLED_SLOTS.includes(slot))return createNativeSled(world,virtual).invoke(actor,table,slot,...args);if(slot===0x170)return actor.execution.flag3669;const flag={0x164:'flag3665',0x174:'flag3669',0x218:'flag3667'}[slot];if(flag)return actor.execution[flag]=Number(args[0])&255;if(slot===0x2c8)return createNativeToyClassOverrides(world).smoothPolarOffset(actor,...args);}
  if(nativeFamilyRoomToyKind(table)==='chest'&&slot===0x238)return actor.execution.flag3bcc; //inherited physical-geometry flag getter420aa0
  if(['paintcan','paintbrush','goldfishbowl','goldfish'].includes(nativeFamilyRoomToyKind(table))){if(slot===0x238)return actor.execution.flag3bcc;if(slot===0x23c){actor.execution.flag3bcc=Number(args[0])&255;return;}if(slot===0x44)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);}
  if(nativeFamilyRoomToyKind(table)==='vase'){if(slot===0x238)return actor.execution.flag3bcc;if(slot===0x23c){actor.execution.flag3bcc=Number(args[0])&255;return;}if(slot===0x44)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);}
  if(nativeFamilyRoomToyKind(table)==='vase'&&NATIVE_MARBLE_VASE_SLOTS.includes(slot))return createNativeMarbleVase(world,virtual).invoke(actor,slot,...args);
  if(nativeFamilyRoomToyKind(table)==='chest'&&NATIVE_TREASURE_CHEST_SLOTS.includes(slot))return createNativeTreasureChest(world,virtual).invoke(actor,table,slot,...args);
  if(slot===0x1a4&&isNativeCoalBagTable(table))return createNativeCoalBag(world,virtual).accepts(actor,args[0]); //Coal Bag1d20 overrides generic Alpo drop response
  if(slot===0x1a4&&nativeFamilyRoomToyKind(table)==='bask')return createNativeSpriteBask(world,virtual).dropTest(actor,...args); //Sprite_Bask GetDropTest 493450
  if(nativeSurpriseKind(table)&&NATIVE_SURPRISE_SLOTS[nativeSurpriseKind(table)].includes(slot))return createNativeSurprise(world,virtual).invoke(actor,table,slot,...args); //Sprite_Pres engine and Surprise module bodies
  if(slot===0x1bc||slot===0x1a4)return createNativeAlpoDropTargets(world,virtual).invoke(actor,table,slot,...args);
  if(isNativeKitchenCabinetTable(table)&&slot===0x2a8)return createNativeKitchenCabinet(world).invoke(actor,table,slot,...args); //Sprite_Cabn PlayFoleySound 4e0530
  if(isNativeKitchenCabinetTable(table)&&slot===0x1ac)return createNativeKitchenCabinet(world).fixRects(actor,...args); //Sprite_Cabn FixRects 4e0140: the parent call (4a7e00) of a container stored in a cabinet, as the Coal Bag's Host +2c makes
  if((isNativeEnchantedBoxTable(table)&&[0x28,0x34,0x38,0x48,0x4c,0x21c,0x228,0x1d0,0x1d4,0x1d8,0x1f8,0x18c,0x208,0x220,0x298,0x180,0x194].includes(slot))||nativeAdoptionBallKind(table)||nativeStarterToyKind(table)||nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||((nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))&&[0x220,0x2a8,0x274].includes(slot))){
   const s=actor.execution,views=createNativeHeapRecordViews(nativeRuntimeMemoryFor(actor),actor);
   if(nativeFamilyRoomToyKind(table)||isNativePictureFrameTable(table)||(isNativeEnchantedBoxTable(table)&&[0x18c,0x208,0x220,0x298,0x180,0x194].includes(slot))||(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table))){
    if(nativeFamilyRoomToyKind(table)==='musicbox'&&NATIVE_MUSIC_BOX_SLOTS.includes(slot))return createNativeMusicBox(world,virtual).invoke(actor,table,slot,...args); //Music Box module bodies
    if(isNativeNightLightTable(table)&&NATIVE_NIGHT_LIGHT_SLOTS.includes(slot))return createNativeToyNightLight(world,virtual).invoke(actor,table,slot,...args); //Cat/Paw Night Light module bodies
    if((isNativeCoalTable(table)||isNativeCoalBagTable(table)||['paintcan','paintbrush','easterbasket','easteregg'].includes(nativeFamilyRoomToyKind(table)))&&slot===0x22c){const out=views.record(0x3bb0,16),r=args[0];out.field0=r.field0;out.field8=r.field8;out.field4=r.field4;out.fieldc=r.fieldc;return out;} //SetGrabRect4209a0
    if(isNativeCoalBagTable(table)||nativeFamilyRoomToyKind(table)==='easterbasket'){if(slot===0x238)return s.flag3bcc;if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}if(slot===0x190||slot===0x2d8)return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);}
    if(isNativeCoalBagTable(table)&&NATIVE_COAL_BAG_SLOTS.includes(slot))return createNativeCoalBag(world,virtual).invoke(actor,table,slot,...args);
    if(isNativeCoalTable(table)){if(slot===0x15c)return s.flag3662;if(slot===0x6c)return createNativeActorRemoval(world).invoke(actor,table,slot,...args);const api=createNativeCoal(world,virtual);if(slot===0x198)return api.grabbed(actor);if(slot===0x19c)return api.dropped(actor);if(slot===0x200)return api.removed(actor,args[0],args[1]);if([0x190,0x2d8,0x2e0,0x2e4,0x1ac].includes(slot))return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);}
    if(isNativeCarrotSeedTable(table)||isNativeCoalTable(table)){if(slot===0x170)return s.flag3669;if(slot===0x178)return s.flag366a;const flag={0x148:'flag365d',0x174:'flag3669',0x17c:'flag366a'}[slot];if(flag){s[flag]=Number(args[0])&255;return;}} //EXE4205c0/420660..420690
    if(isNativeCarrotSeedTable(table)&&[0x19c,0x200,0x2fc].includes(slot)){const api=createNativeCarrotSeed(world,virtual);return slot===0x19c?api.dropped(actor,...args):slot===0x200?api.removed(actor,args[0]):api.restored(actor);}
    if(nativeFamilyRoomToyKind(table)==='seed'){if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x22c){const out=views.record(0x3bb0,16),r=args[0];out.field0=r.field0;out.field8=r.field8;out.field4=r.field4;out.fieldc=r.fieldc;return out;}if(slot===0x218||slot===0x17c){s[slot===0x218?'flag3667':'flag366a']=Number(args[0])&255;return;}} //inherited Seed placement4a8040/4209a0/420950/420690
    if(isNativeFlowersTable(table)){if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x22c){const out=views.record(0x3bb0,16),r=args[0];out.field0=r.field0;out.field8=r.field8;out.field4=r.field4;out.fieldc=r.fieldc;return out;}if(slot===0x218||slot===0x17c){s[slot===0x218?'flag3667':'flag366a']=Number(args[0])&255;return;}} //Sprite_Bowl_F1 inherits the same placement bodies; reached only by the Marble Vase owner deviation
    if(nativeFamilyRoomToyKind(table)==='seed'&&slot===0x190)return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args); //all seed modules inherit SetAdjective4206d0
    if(nativeFamilyRoomToyKind(table)==='seed'&&NATIVE_SPRITE_SEED_SLOTS.includes(slot))return createNativeSpriteSeed(world,virtual).invoke(actor,table,slot,...args); //Sprite_Seed 4a1cd0..4a26f9
    if(nativeFamilyRoomToyKind(table)==='wcan'&&NATIVE_SPRITE_WATERING_CAN_SLOTS.includes(slot))return createNativeSpriteWateringCan(world,virtual).invoke(actor,table,slot,...args); //4a64f0, module 100011c0 and 10001110
    if((nativeFamilyRoomToyKind(table)==='bfly'&&NATIVE_BUTTERFLY_SLOTS.includes(slot))||(isNativeFlowersTable(table)&&NATIVE_FLOWERS_SLOTS.includes(slot)))return createNativeSpriteFlowers(world,virtual).invoke(actor,table,slot,...args); //Flowers module bodies
    if(isNativeLegacySnowGlobeTable(table)&&NATIVE_LEGACY_SNOW_GLOBE_SLOTS.includes(slot))return createNativeLegacySnowGlobe(world,virtual).invoke(actor,table,slot,...args);
   if(isNativeLegacyFeederTable(table)&&NATIVE_LEGACY_FEEDER_SLOTS.includes(slot))return createNativeLegacyFeeder(world,virtual).invoke(actor,table,slot,...args);
    if(isNativeLegacyFeederTable(table)&&slot===0x2b8){const n=call('nextRandom');return((n>>2)%100)<args[0]?1:0;}
    if(isNativeCatnipPlantTable(table)&&NATIVE_CATNIP_PLANT_SLOTS.includes(slot))return createNativeCatnipPlant(world,virtual).invoke(actor,slot,...args);
    if(isNativeCatnipPlantTable(table)&&slot===0x27c){const raw=nativeRuntimeMemoryFor(actor).bytes(actor,0x3bd0,8);return new DataView(raw.buffer,raw.byteOffset,8).getFloat64(0,true);} //GetSpeed 420b50, asked by the Foley 1220 when a drop lands off area type 3 (outdoors)
    if(nativeFamilyRoomToyKind(table)==='bowl'&&NATIVE_SPRITE_BOWL_SLOTS.includes(slot))return createNativeSpriteBowl(world,virtual).invoke(actor,table,slot,...args);
    if(nativeFamilyRoomToyKind(table)==='hotc'&&NATIVE_SPRITE_HOTC_SLOTS.includes(slot))return createNativeSpriteHotC(world,virtual).invoke(actor,table,slot,...args); //49c860, 49c880, 49c940, 49c8a0, module 10001220 and 10001110
    if(isNativeTreatBoxModuleSlot(table,slot))return createNativeSpriteTreatBox(world,virtual).invoke(actor,table,slot,...args); //Bacon and Spider Snacks module overrides
    if(nativeFamilyRoomToyKind(table)==='tbox'&&NATIVE_SPRITE_TREAT_BOX_SLOTS.includes(slot))return createNativeSpriteTreatBox(world,virtual).invoke(actor,table,slot,...args);
    if((nativeFamilyRoomToyKind(table)==='food'&&NATIVE_SPRITE_FOOD_SLOTS.includes(slot))||(nativeFamilyRoomToyKind(table)==='crumb'&&(slot===0x198||slot===0x19c)))return createNativeSpriteFood(world,virtual).invoke(actor,table,slot,...args); //49b330, module 10001650, 49b160, 49b180
    if(nativeFamilyRoomToyKind(table)==='spra'&&NATIVE_SPRITE_SPRAY_SLOTS.includes(slot))return createNativeSpriteSpray(world,virtual).invoke(actor,table,slot,...args); //499cc0, 4a3a80, module 100015e0
    if((nativeFamilyRoomToyKind(table)==='danc'&&NATIVE_YELLOW_CAT_DANCER_SLOTS.includes(slot))||(nativeFamilyRoomToyKind(table)==='ppom'&&NATIVE_POM_POM_SLOTS.includes(slot)))return createNativeYellowCatDancer(world,virtual).invoke(actor,table,slot,...args); //Sprite_Danc 499cc0..499b60, Sprite_PPom 4990a0..4990c0 and module bodies
    if(nativeFamilyRoomToyKind(table)==='shel'&&table.module.container==='Toyz/Pirate Skull.toy'){if(slot===0x2c)return createNativeAlpoDrawPoint(actor,world).setDrawRect(...args);if(slot===0x1ac)return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args);} //inherited geometry, used by port rolling art
    if(nativeFamilyRoomToyKind(table)==='shel'&&slot===0x2a8)return createNativeSpriteShel(world,virtual).foley(actor,...args); //gem module PlayFoleySound
    if(nativeFamilyRoomToyKind(table)==='shel'&&slot===0x2b8)return createNativeSpriteShel(world,virtual).chance(...args); //420b90
    if(nativeFamilyRoomToyKind(table)==='bask'&&NATIVE_SPRITE_BASK_SLOTS.includes(slot))return createNativeSpriteBask(world,virtual).invoke(actor,table,slot,...args); //Sprite_Bask and Nest Bed bodies
    if(slot===0x2a8&&nativeFamilyRoomToyKind(table)==='spra')return createNativeToyModuleEventSound(world,virtual).handle(actor,table,...args); //module 100013c0
    if(slot===0x2ac)return createNativeAlpoEventSound(world,virtual).surface(actor);
    if(slot===0x2a8){const kind=nativeFamilyRoomToyKind(table),event=args[0];if(!(kind==='clock'&&(event===5||event===7))&&!(kind==='brush'&&event===5)&&!(kind==='post'&&event===8)&&!(isNativePictureFrameTable(table)&&event===5))return createNativeAlpoEventSound(world,virtual).handle(actor,...args);}
    if(slot===0x2ec&&nativeFamilyRoomToyKind(table)==='glmp')return createNativeToyGenieLamp(world,virtual).magic(actor); //Genie Lamp MagicNearbyToyz 10001490
    if(slot===0x274&&nativeFamilyRoomToyKind(table)==='snkb')return createNativeToySnakeBasket(world).setUsed(actor); //Snake Basket 10001490
    if(slot===0x274&&nativeFamilyRoomToyKind(table)==='brush')return createNativeToyUse(world,virtual).useBrush(actor,...args);
    if(slot===0x274&&['pillow','post'].includes(nativeFamilyRoomToyKind(table)))return createNativeToyUse(world,virtual).use(actor,...args); //both modules jump to exe export 6290 (SetUsed 4a88f0)
    if(slot===0x274&&['legacyglobe','vacuum','jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','bugbarn','legacyroach','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled','coalbag','coal','tbox','snkb','glmp','bask','shel','clot','treat','food','crumb','spra','mist','wcan','danc','hole'].includes(nativeFamilyRoomToyKind(table)))return createNativeToyUse(world,virtual).use(actor,...args); //Sprite_TBox 5b46a4, Sprite_Trea 5b4350, Sprite_Food 5af94c and Sprite_Crum 5af5f8 keep SetUsed 4a88f0
    if(slot===0x274&&(nativeNurseryPropKind(table)||nativeKitchenPropKind(table)||isNativeKitchenCabinetTable(table)))return createNativeToyUse(world,virtual).use(actor,...args); //Nursery props import AlpoSprite::SetUsed 4a88f0, exe export 6290
    if(slot===0x274&&(nativeFamilyRoomToyKind(table)==='clock'||isNativePictureFrameTable(table)))return createNativeToyUse(world,virtual).use(actor,...args); //Sprite_Cloc 5ad5ac and its six modules (Bird Feeder, Cuckoo, Art Deco and School Clock, Cat and Paw Night Light) and Sprite_Pict 5b1998 and its five frames keep AlpoSprite::SetUsed 4a88f0 (exe export 6290); StateSwatting62 asks it of a swatted toy
    if(slot===0x198)return createNativeToyPickup(world,virtual).pickup(actor,...args);
    // A refill replays the Basket's drop animation without a real drop; retain its drawing origin.
    if(slot===0x19c&&nativeFamilyRoomToyKind(table)==='easterbasket')return createNativeToyPickup(world,virtual).release(actor,args[0],args[1],s.field3c48===actor);
    // Doubloon RunClicksDropped 100011e0. Port fix (petz/world/bugs/original/held-doubloon-drawn-lying-flat.md): the holder's SetUsed (4a88f0, no "UsedA" in the
    // strip) leaves a pending holder that RunClicks (4a7070, +1d4 420740) takes for a drop, so the original plays a
    // dropped group in a host's or a pet's hold and leaves the coin lying flat there. While held (+3320) the draws,
    // the event and the sound stay; ToySprite's strip change (4ebb50) is left out, so it keeps "GrabbedA".
    if(slot===0x19c&&nativeFamilyRoomToyKind(table)==='shel'&&nativeSpriteShelDrops(table)){const group=createNativeSpriteShel(world,virtual).dropGroup(actor),pickup=createNativeToyPickup(world,virtual);return nil(s.field3320)?pickup.release(actor,group,args[1]):pickup.baseRelease(actor);}
    if(slot===0x19c&&!isNativePictureFrameTable(table)&&nativeFamilyRoomToyKind(table)!=='clock')return createNativeToyPickup(world,virtual).release(actor,...args);
    if(slot===0x18c)return s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)];
    if(slot===0x190&&nativeFamilyRoomToyKind(table)==='bfly'){s['field'+(0x3ac4+Math.imul(args[0]|0,4)).toString(16)]=args[1]|0;return args[1]|0;} //Flowers imports AlpoSprite::SetAdjValue4206d0.
    if(slot===0x208)return createNativeAlpoDrawPoint(actor,world).clip();
    if(slot===0x220)return setNativeAlpoHolder(actor,world,...args);
    if(slot===0x298)return setNativeAlpoVelocity(actor,...args);
    if(slot===0x180)return s.field366c; //4206a0
    if(slot===0x194&&!isNativePictureFrameTable(table))return; //405ce0 RET
   }
   if(['legacyglobe','vacuum','jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','bugbarn','legacyroach','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled','coalbag','coal','chest','pillow','post','brush','bowl','tbox','snkb','glmp','bask','shel','clot','treat','food','crumb','hotc','spra','mist','musicbox','seed','wcan','bfly','danc','ppom','clock'].includes(nativeFamilyRoomToyKind(table))&&(slot===0x3c||slot===0x40)){const p=createNativeLightFrameHost(world).invoke(actor,table,slot,...args);args[0].field0=p.x;args[0].field4=p.y;return args[0];} //Cuckoo Clock +3c/+40 import 4a8180/4a82b0; the night lights' and Bird Feeder's own +40 are routed above
   if(slot===0x38)return createNativeAlpoDrawPoint(actor,world).setDrawPoint(...args);
   if(slot===0x28)return views.record(0x140,16);
   if(slot===0x34){const out=args[0],x=midpoint(s.field148,s.field140),y=midpoint(s.field144,s.field14c);out.field0=x;out.field4=y;return out;}
   if(slot===0x48)return createNativeAlpoDrawPoint(actor,world).forwardDirty(slot,...args);
   if(slot===0x4c)return createNativeAlpoDrawPoint(actor,world).dirty(...args);
   if(slot===0x21c)return s.field3c38;
   if(slot===0x228){const r=views.record(0x3bb0,16);return r.field0||r.field8||r.field4||r.fieldc?r:virtual(actor,s.field0,0x28);}
   if(slot===0x1d0)return !nil(virtual(actor,s.field0,0x21c))&&nil(s.field3c48)?1:0;
   if(slot===0x1d4)return nil(virtual(actor,s.field0,0x21c))&&!nil(s.field3c48)?1:0;
   if(slot===0x1d8)return s.flag3b9c;
   if(slot===0x220)return setNativeAlpoHolder(actor,world,...args); //4a86e0, imported by every starter and ball module
   if(slot===0x298)return setNativeAlpoVelocity(actor,...args); //4a89e0
   if(nativeStarterToyKind(table)||nativeAdoptionBallKind(table)){
    // Starter and ball modules import these EXE bodies like the Family Room toys.
    if(slot===0x18c)return s['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)]; //4206c0
    if(slot===0x180)return s.field366c; //4206a0
    if(slot===0x194&&nativeAdoptionBallKind(table)!=='snwb')return; //405ce0 RET; Snowball uses its port right-click action below.
    if(slot===0x208)return createNativeAlpoDrawPoint(actor,world).clip(); //4a83a0
   }
   if(slot===0x2a4&&(isNativeLegacyFeederTable(table)||isNativeCatnipPlantTable(table)||nativeStarterToyKind(table)||nativeAdoptionBallKind(table)||['legacyglobe','vacuum','jackolantern','fleacircus','paintcan','paintbrush','fishfood','goldfishbowl','goldfish','vase','bugbarn','legacyroach','medicine','dogbed','skateboard','carpet','plane','surprise','surpriselid','bubblemaker','bubble','redcar','easterbasket','easteregg','menorah','wwfind','flute','tumbleweed','tortoise','balloon','cannon','confetti','stol','sled','spra','bask','danc','ppom','shel'].includes(nativeFamilyRoomToyKind(table))))return createNativeFamilyRoomBackgroundPhases(world).sound(actor,...args); //4a8c90; the bottle's module +2a8 plays through it, as every gem and shell module's PlayFoleySound (ordinal 5675)
   if(slot===0x2ac&&(nativeStarterToyKind(table)||nativeAdoptionBallKind(table)))return createNativeAlpoEventSound(world,virtual).surface(actor); //4a9320
   if(slot===0x2a8&&(nativeStarterToyKind(table)||nativeAdoptionBallKind(table))&&isNativeToyModuleEventSoundTable(table))return createNativeToyModuleEventSound(world,virtual).handle(actor,table,...args); //each module's own +2a8
   if(nativeAdoptionBallKind(table)==='plush'&&NATIVE_TOY_PLUSH_SLOTS.includes(slot))return createNativeToyPlush(world,virtual).invoke(actor,table,slot,...args); //Catz, Dogz and Parrot Plush module bodies
   if(nativeAdoptionBallKind(table)==='boom'&&NATIVE_TOY_BOOMERANG_SLOTS.includes(slot))return createNativeToyClassOverrides(world).virtual(actor,table,slot,...args); //Red Boomerang module bodies
   if(nativeAdoptionBallKind(table)==='snwb'&&NATIVE_SNOWBALL_SLOTS.includes(slot))return createNativeSnowball(world,virtual).invoke(actor,table,slot,...args);
   if(nativeAdoptionBallKind(table)==='flag'&&[0x19c,0x2a8,0x2b8].includes(slot))return createNativeToyClassOverrides(world).virtual(actor,table,slot,...args);
   if(nativeAdoptionBallKind(table)==='hoop'&&(slot===0x19c||slot===0x204))return createNativeToyClassOverrides(world).virtual(actor,table,slot,...args);
   if(nativeAdoptionBallKind(table)==='fbug'&&(NATIVE_FLYING_BUG_SLOTS.includes(slot)||slot===0x2c||slot===0x6c))return createNativeToyClassOverrides(world).virtual(actor,table,slot,...args);
   if(nativeAdoptionBallKind(table)==='crab'&&NATIVE_SPRITE_CRAB_SLOTS.includes(slot))return createNativeToyClassOverrides(world).virtual(actor,table,slot,...args); //Sprite_Crab and Hermit Crab module bodies
   if(nativeAdoptionBallKind(table)==='bttl'&&NATIVE_SPRITE_BTTL_SLOTS.includes(slot))return createNativeToyClassOverrides(world).virtual(actor,table,slot,...args); //Sprite_Bttl and message bottle module bodies
   if(['fthr','snwb'].includes(nativeAdoptionBallKind(table))&&slot===0x2b8)return createNativeToyClassOverrides(world).virtual(actor,table,slot,...args); //percentChance 420b90
   if(slot===0x274&&['chew','ragdoll','fthr'].includes(nativeAdoptionBallKind(table)))return createNativeToyClassOverrides(world).virtual(actor,table,slot,...args); //Sprite_Chew SetUsed 495aa0, imported by the chew and doll modules
   if(slot===0x274&&(['star','yarn','toss','beach','hoop','flag','snwb'].includes(nativeAdoptionBallKind(table))||['milk','bone','stick','tug','autoroll'].includes(nativeStarterToyKind(table))))return createNativeToyUse(world,virtual).use(actor,...args); //AlpoSprite::SetUsed 4a88f0, imported by the ball, disc and ToySprite3D modules
   if(slot===0x274&&['dirt','clotmore'].includes(nativeStarterToyKind(table)))return createNativeToyUse(world,virtual).use(actor,...args); //Sprite_Dirt 5aeec0 and Sprite_Clot_More 5adcac (the 87 More garment modules) keep AlpoSprite::SetUsed 4a88f0
   if(slot===0x2a8&&nativeStarterToyKind(table)==='dirt')return createNativeAlpoEventSound(world,virtual).handle(actor,...args); //Sprite_Dirt +2a8 is PlayFoleySound 4a8ce0, which SetUsed asks at speed 30 or more
   if(nativeAdoptionBallKind(table)==='ragdoll'&&NATIVE_TOY_RAGDOLL_SLOTS.includes(slot))return createNativeToyRagdoll(world,virtual).invoke(actor,table,slot,...args); //Scarecrow Ragdoll and Unicorn module bodies
   if(isNativeAutoRollingBallTable(table)&&[0x19c,0x208,0x2b0,0x334,0x338].includes(slot))return createNativeAutoRollingBall(world,virtual).invoke(actor,table,slot,...args); //module bodies
   if(isNativeAutoRollingBallTable(table)&&slot===0x2a8)return createNativeAlpoEventSound(world,virtual).handle(actor,...args); //PlayFoleySound 4a8ce0
   if((nativeStarterToyKind(table)||(nativeAdoptionBallKind(table)&&nativeAdoptionBallKind(table)!=='ragdoll'))&&slot===0x40)return createNativeLightFrameHost(world).invoke(actor,table,slot,...args); //Alpo hold point 4a82b0
   if(nativeStarterToyKind(table)&&nativeStarterToyKind(table)!=='dirt'){
    // Bone, Stick, Milk Bottle and Tug Toy import EdibleSprite RunClicksGrabbed4ec6b0/RunClicksDropped4ec7a0.
    if(slot===0x198)return createNativeEdibleToyClicks(world,virtual).pickup(actor,...args);
    if(slot===0x19c)return createNativeEdibleToyClicks(world,virtual).release(actor,...args);
    if(slot===0x2f8)return createNativeEdibleToyClicks(world,virtual).putInMouth(actor,...args); //PutToyInMouth4ed1c0
    if(slot===0x300)return createNativeEdibleToyClicks(world,virtual).turnToHand(actor,...args); //4ed340
    if(slot===0x27c){const raw=nativeRuntimeMemoryFor(actor).bytes(actor,0x3bd0,8);return new DataView(raw.buffer,raw.byteOffset,8).getFloat64(0,true);} //420b50
    if([0x190,0x110,0x328,0x32c,0x330,0x1ac].includes(slot))return createNativeAdoptionStarterToyInitialization(world).invoke(actor,table,slot,...args); //+1ac 4ad580 RET4
   }
   if(slot===0x198&&nativeAdoptionBallKind(table))return createNativeToyPickup(world,virtual).pickup(actor,...args); //every Sprite_Ball/Chew/Toss module imports ToySprite pickup4ebad0
   if(slot===0x19c&&['star','yarn','chew','plush','crab','bttl','fthr','fbug'].includes(nativeAdoptionBallKind(table)))return createNativeToyPickup(world,virtual).release(actor,...args); //release4ebb50; Toss and Beach Ball override it
   if(slot===0x1f8)return createNativeToySceneMembership(world).refresh(actor);
  }
  // Every breed table keeps XSprite::GetShouldIBeDeleted 420c90 (+68, byte +1c8) and AlpoSprite::GetAdjValue 4206c0 (+18c, +3ac4[i]), as do the
  // Kitchen cabinet (Sprite_Cabn), Treasure Chest, Surprise present, Coal Bag and MouseSprite 5b7124: Sprite_PBru::AddInHostExtraCode 49dc10 screens
  // the pet or other Host the Brush enters (ManyMatch::ScreenAlpo 4ca170, AdjMatch::Test 4ca4b0).
  if((slot===0x68||slot===0x18c)&&(isNativeBreedVtable(table)||isNativeKitchenCabinetTable(table)||table===NATIVE_MOUSE_SPRITE_TABLES.root||['chest','coalbag','surprise'].includes(nativeFamilyRoomToyKind(table))))return slot===0x68?actor.execution.flag1c8:actor.execution['field'+(0x3ac4+Math.imul(args[0],4)).toString(16)];
  // Every scene prop class keeps XSprite::GetDrawPoint 48d490 at +34; a drop candidate asks it of a released clock hand.
  if(slot===0x34&&nativeKitchenPropKind(table)){const p=createNativeFramePointVirtuals(world).invoke(actor,table,slot);args[0].field0=p.x;args[0].field4=p.y;return args[0];}
  if(world.invokeUnknownNativeToyUpdateVirtual===undefined)throw Error(`Native toy update requires invokeUnknownNativeToyUpdateVirtual (slot0x${slot.toString(16)}, ${table?.module?.container??'EXE'}:${table?.rva!==undefined?'rva0x'+table.rva.toString(16):'0x'+Number(table?.address).toString(16)}).`);
  return call('invokeUnknownNativeToyUpdateVirtual',actor,table,slot,...args);
 }
 return virtual;
}

export function setNativeAlpoHolder(actor,world,holderArg,pendingArg){
 const s=actor.execution;
 const holder=nil(holderArg)?null:holderArg,pending=nil(pendingArg)?null:pendingArg,links=createNativeReferenceLink(world);
     const cursor=world.global66a338,previous=s.field3c38,globalRef=world.global66a088,bytes=nativeRuntimeMemoryFor(actor).bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
     if(cursor===undefined||globalRef===undefined)throw Error('Native toy holder requires live cursor and owning interaction reference.');
     const clear=ref=>{if(ref.field4!==ref)links.detach(ref);ref.fieldc=null;};
     // SetHoldPoint moves some carried sprites without passing through SetDrawPt.
     // Record the cursor placement before its holder reference is released.
     if(cursor&&previous===cursor&&holder!==cursor&&world.wideRoomActive?.()){
      const x=Math.trunc((s.field140+s.field148)/2),y=Math.trunc((s.field144+s.field14c)/2);
      world.noteWideRoomMove(actor,x,y,x,y);
     }
     if(previous===cursor&&!nil(globalRef.fieldc))clear(globalRef);
     if(holder!==null&&holder!==previous)world.forgetWideRoomLanding?.(actor);
     if(holder===world.global66a338){
      if(globalRef.fieldc!==actor)links.assign(globalRef,actor);
      const old=s.field3b6c;data.setUint8(0x3bc0,0);s.field3b70=old;s.field3b6c=10000;data.setUint8(0x3b78,1);
      const ref=s.field3b7c;if(!nil(ref.fieldc))clear(ref);s.field3b8c=-1;
     }
     if(holder===null)s.field3b6c=s.field3b70;else{data.setUint8(0x3b9e,0);s.field3c10=1;}
     links.assign(s.field3c2c,holder);links.assign(s.field3c4c,pending);return s.field3c38;
}

//4a89e0, shared Alpo velocity conversion and POINT(double,double) result.
export function setNativeAlpoVelocity(actor,out,x,y){
 const bytes=nativeRuntimeMemoryFor(actor).bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),result=new DataView(new ArrayBuffer(16));
     data.setFloat64(0x3bd0,Math.sqrt(x*x+y*y),true);data.setFloat64(0x3bd8,x===0&&y===0?0:Math.atan2(Math.fround(y),x),true);
     for(const offset of [0x3be0,0x3be8,0x3be4,0x3bec])data.setUint32(offset,0,true);
     result.setFloat64(0,x,true);result.setFloat64(8,y,true);const memory=nativeRuntimeMemoryFor(out);
     if(memory){const raw=memory.bytes(out,0,16),view=new DataView(raw.buffer,raw.byteOffset,16);for(const offset of[0,4,8,12])view.setUint32(offset,result.getUint32(offset,true),true);}
     else for(const offset of[0,4,8,12])out['field'+offset.toString(16)]=result.getUint32(offset,true);
     return out;
}
