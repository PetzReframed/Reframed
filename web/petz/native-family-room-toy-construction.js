import {createNativePaintLifecycle} from './native-paint-lifecycle.js';
import {createNativeLegacySnowGlobe} from './native-legacy-snow-globe.js';
import {createNativeLegacyVacuum} from './native-legacy-vacuum.js';
import {createNativeJackOLantern,NATIVE_JACK_O_LANTERN_SLOTS,nativeJackOLanternView} from './native-jack-o-lantern.js';
import {createNativeFleaCircus} from './native-flea-circus.js';
import {createNativeFishFood} from './native-fish-food.js';
import {createNativeGoldfishBowl,nativeGoldfishBowlView} from './native-goldfish-bowl.js';
import {createNativeGoldfish,nativeGoldfishView} from './native-goldfish.js';
import {createNativeReferenceHeadDestruction} from './native-reference-head-destruction.js';
import {createNativeMarbleVase} from './native-marble-vase.js';
import {createNativeLegacyFeeder} from './native-legacy-feeder.js';
import {createNativeBugBarn} from './native-bug-barn.js';
import {createNativeCatnipPlant} from './native-catnip-plant.js';
import {createNativeMedicineBottle,NATIVE_MEDICINE_BOTTLE_SLOTS} from './native-medicine-bottle.js';
import {createNativeXmasTree} from './native-xmas-tree.js';
import {createNativeXmasBox,nativeXmasBoxView} from './native-xmas-box.js';
import {createNativeXmasDecoration,nativeXmasDecorationView} from './native-xmas-decoration.js';
import {createNativeFamilyRoomToyDestruction} from './native-family-room-toy-destruction.js';
import {createNativeLegacyDogbed,NATIVE_DOGBED_SLOTS} from './native-legacy-dogbed.js';
import {createNativeLegacySkateboard} from './native-legacy-skateboard.js';
import {createNativeSpriteCarpet} from './native-sprite-carpet.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {createNativeLegacyEasterEgg} from './native-legacy-easter-egg.js';
import {createNativeSimpleClock} from './native-simple-clock.js';
import {createNativeSpriteStool} from './native-sprite-stool.js';
import {createNativePropellerPlane} from './native-propeller-plane.js';
import {createNativeRedToyCar,nativeRedToyCarView} from './native-red-toy-car.js';
import {createNativeYellowCatDancer} from './native-yellow-cat-dancer.js';
import {createNativeLegacyMenorah} from './native-legacy-menorah.js';
import {createNativeWildWestFinds} from './native-wild-west-finds.js';
import {createNativeFlute} from './native-flute.js';
import {createNativeTumbleweed} from './native-tumbleweed.js';
import {createNativeDesertTortoise} from './native-desert-tortoise.js';
import {createNativeBalloon,nativeBalloonInterface,nativeBalloonInterfaceTable} from './native-balloon.js';
import {nativeConfettiBallTables} from './native-confetti-ball.js';
import {createNativeCoal} from './native-coal.js';
import {createNativeCoalBag} from './native-coal-bag.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,registerNativeModuleDetachingReferenceTable} from './native-reference-link.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from './native-family-room-toy-resource-inventory.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeSpriteFood} from './native-sprite-food.js';
import {createNativeSpriteHotC,nativeSpriteHotCDrinkable} from './native-sprite-hotc.js';
import {createNativeSpriteSpray} from './native-sprite-spray.js';
import {createNativeMusicBox} from './native-music-box.js';
import {createNativeSpriteSeed} from './native-sprite-seed.js';
import {createNativeCarrotSeed} from './native-carrot-seed.js';
import {createNativeLegacyExoticSeeds,nativeLegacyExoticSeedsModule} from './native-legacy-exotic-seeds.js';
import {NATIVE_LEGACY_SUNFLOWER_SEEDS as sunflower} from './native-legacy-sunflower-seeds.js';
import {createNativeSpriteWateringCan} from './native-sprite-watering-can.js';
import {createNativeSpriteFlowers} from './native-sprite-flowers.js';
const fixed=address=>Object.freeze({address}),boxes=new WeakMap(),treats=new WeakMap(),roots=new WeakMap(),hosts=new WeakMap(),banners=new WeakSet(),drinks=new WeakSet();
export const NATIVE_TOY_BASE_TABLES=Object.freeze([0x5ab954,0x5ab920,0x5ab910,0x5ab900].map(fixed));
const base=NATIVE_TOY_BASE_TABLES;
// Both grooming brushes use the same constructor layout; their tables are owned by separate modules.
const brush={kind:'brush',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5acb30,0x5acafc,0x5acaec,0x5acadc]};
const definitions={
 'Toyz/Paint Can.toy':{kind:'paintcan',size:0x3c8c,head:0x3c80,tables:[0x38cc,0x3898,0x3888,0x3878],vb:[0x3bd0,0x3bc8],treat:{kind:'paintbrush',size:0x3c7c,head:0x3c70,tables:[0x356c,0x3538,0x3528,0x3518],vb:[0x386c,0x3864]}},
 // P4 Vacuum (original 3c94/head3c88): ToySprite-only class, compatible P5 owner.
 "Toyz/Vacuum.toy":{kind:'vacuum',size:0x3c8c,head:0x3c80,tables:[0x3450,0x341c,0x340c,0x33fc],vb:[0x3748,0x3740],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 "Toyz/Snow Globe.toy":{kind:'legacyglobe',size:0x3cfc,head:0x3cf0,tables:[0x4874,0x4840,0x4830,0x4820],vb:[0x4ecc,0x4ec4],base:[0x4bc8,0x4b94,0x4b84,0x4b74],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 "Toyz/Jack O'Lantern.toy":{kind:'jackolantern',size:0x3c7c,head:0x3c70,tables:[0x44f0,0x44bc,0x44ac,0x449c],vb:[0x47e8,0x47e0],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Flea Circus.toy':{kind:'fleacircus',size:0x3c74,head:0x3c68,tables:[0x24a0,0x246c,0x245c,0x244c],vb:[0x2794,0x278c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Fish Food.toy':{kind:'fishfood',size:0x3c7c,head:0x3c70,tables:[0x34b0,0x347c,0x346c,0x345c],vb:[0x37a4,0x379c]},
 'Toyz/Goldfish Bowl.toy':{kind:'goldfishbowl',size:0x3c8c,head:0x3c80,tables:[0x49a0,0x496c,0x495c,0x4944],vb:[0x4c9c,0x4c94],treat:{kind:'goldfish',size:0x3db4,head:0x3da8,tables:[0x4610,0x45dc,0x45cc,0x45bc],vb:[0x4908,0x4900]}},
 'Toyz/Marble Vase.toy':{kind:'vase',size:0x3c84,head:0x3c78,tables:[0x34b0,0x347c,0x346c,0x345c],vb:[0x37ac,0x37a4],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Xmas Tree.toy':{kind:'xmastree',size:0x3d84,head:0x3d78,tables:[0x4560,0x452c,0x451c,0x450c],vb:[0x4870,0x4868]},
 'Toyz/Xmas Ornament Box.toy':{kind:'xmasbox',size:0x3ccc,head:0x3cc0,tables:[0x4fd0,0x4f9c,0x4f8c,0x4f7c],vb:[0x52cc,0x52c4],base:[0x490c,0x48d8,0x48c8,0x48b8],treat:{kind:'xmasornament',size:0x3c7c,head:0x3c70,tables:[0x4c74,0x4c40,0x4c30,0x4c20],vb:[0x4f70,0x4f68],base:[0x4580,0x454c,0x453c,0x452c]}},
 'Toyz/Xmas Light Box.toy':{kind:'xmasbox',size:0x3cdc,head:0x3cd0,tables:[0x5fec,0x5fb8,0x5fa8,0x5f98],vb:[0x62e8,0x62e0],base:[0x5920,0x58ec,0x58dc,0x58cc],treat:{kind:'xmaslight',size:0x3c84,head:0x3c78,tables:[0x5c88,0x5c54,0x5c44,0x5c34],vb:[0x5f8c,0x5f84],base:[0x5580,0x554c,0x553c,0x552c]}},
 'Toyz/Bug Barn.toy':{kind:'bugbarn',size:0x3c7c,head:0x3c70,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2784,0x277c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Roach Motel.toy':{kind:'legacyroach',size:0x3c7c,head:0x3c70,tables:[0x242c,0x23f4,0x23e4,0x23d4],vb:[0x2718,0x2710],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Medicine Bottle.toy':{kind:'medicine',size:0x3c7c,head:0x3c70,tables:[0x34b0,0x347c,0x346c,0x345c],vb:[0x37a4,0x379c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Dogbed.toy':{kind:'dogbed',size:0x3ca4,head:0x3c98,tables:[0x44c0,0x448c,0x447c,0x446c],vb:[0x47b8,0x47b0],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Skateboard.toy':{kind:'skateboard',size:0x3c9c,head:0x3c90,tables:[0x4508,0x44d4,0x44c4,0x44b4],vb:[0x4800,0x47f8],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Easter Basket.toy':{kind:'easterbasket',size:0x3c84,head:0x3c78,tables:[0x3448,0x3414,0x3404,0x33f4],vb:[0x3740,0x3738],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Easter Egg.toy':{kind:'easteregg',size:0x3c84,head:0x3c78,tables:[0x3480,0x344c,0x343c,0x342c],vb:[0x3778,0x3770],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Propeller Plane.toy':{kind:'plane',size:0x3c9c,head:0x3c90,tables:[0x4540,0x450c,0x44fc,0x44ec],vb:[0x4834,0x482c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 // Yellow Cat Dancer GetSprite 10001540: Sprite_Danc 4990d0 and, at selector 1, its Sprite_PPom 498e90.
 'Toyz/Yellow Cat Dancer.toy':{kind:'danc',size:0x3cc4,head:0x3cb8,tables:[0x38a8,0x3874,0x3864,0x3854],vb:[0x3ba4,0x3b9c],exe:[0x5aeb0c,0x5aead8,0x5aeac8,0x5aeab8],treat:{kind:'ppom',size:0x3c7c,head:0x3c70,tables:[0x354c,0x3518,0x3508,0x34f8],vb:[0x3848,0x3840],exe:[0x5ae7b0,0x5ae77c,0x5ae76c,0x5ae75c]}},
 // Red Toy Car GetSprite 100032c0: Sprite_Auto_R1 10001110 over ToySprite 4eb7d0, its goal vector allocated before publication.
 'Toyz/Red Toy Car.toy':{kind:'redcar',size:0x3cbc,head:0x3cb0,tables:[0x54f8,0x54c4,0x54b4,0x54a4],vb:[0x5800,0x57f8],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 // Verified P3 method identity, explicit P5-compatible owner layout.
 'Toyz/Menorah.toy':{kind:'menorah',size:0x3c74,head:0x3c68,tables:[0x242c,0x23f4,0x23e4,0x23d4],vb:[0x2718,0x2710],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Longhorn Skull.toy':{kind:'wwfind',size:0x3c74,head:0x3c68,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2784,0x277c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Arrowhead.toy':{kind:'wwfind',size:0x3c74,head:0x3c68,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2784,0x277c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Fossil.toy':{kind:'wwfind',size:0x3c74,head:0x3c68,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2784,0x277c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Rattlesnake Tail.toy':{kind:'wwfind',size:0x3c74,head:0x3c68,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2784,0x277c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Tumbleweedz.toy':{kind:'tumbleweed',size:0x3c7c,head:0x3c70,tables:[0x34d0,0x349c,0x348c,0x347c],vb:[0x37c4,0x37bc],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Desert Tortoise.toy':{kind:'tortoise',size:0x3c94,head:0x3c88,tables:[0x3500,0x34cc,0x34bc,0x34ac],vb:[0x37f4,0x37ec],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Bird Feeder.toy':{kind:'clock',size:0x3cb4,head:0x3ca8,tables:[0x38b0,0x387c,0x386c,0x385c],vb:[0x3ba8,0x3ba0],exe:[0x5ad5ac,0x5ad578,0x5ad568,0x5ad558]},
 'Toyz/Red Balloon.toy':{kind:'balloon',size:0x3c84,head:0x3c78,tables:[0x24a0,0x246c,0x245c,0x243c],vb:[0x2794,0x278c],exe:[0x5ac060,0x5ac02c,0x5ac01c,0x5abffc]},
 'Toyz/Green Balloon.toy':{kind:'balloon',size:0x3c84,head:0x3c78,tables:[0x24a0,0x246c,0x245c,0x243c],vb:[0x2794,0x278c],exe:[0x5ac060,0x5ac02c,0x5ac01c,0x5abffc]},
 'Toyz/Blue Balloon.toy':{kind:'balloon',size:0x3c84,head:0x3c78,tables:[0x2490,0x245c,0x244c,0x242c],vb:[0x2784,0x277c],exe:[0x5ac060,0x5ac02c,0x5ac01c,0x5abffc]},

 'Toyz/Circus Cannon.toy':{kind:'cannon',size:0x3c84,head:0x3c78,tables:[0x3518,0x34e4,0x34d4,0x34c4],vb:[0x380c,0x3804],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Confetti Ball.toy':{kind:'confetti',size:0x3c9c,head:0x3c90,tables:[0x34f0,0x34bc,0x34ac,0x348c],vb:[0x37f4,0x37ec],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Blue Carpet.toy':{kind:'carpet',size:0x3c84,head:0x3c78,tables:[0x2494,0x2460,0x2450,0x2438],vb:[0x2788,0x2780],exe:[0x5ae428,0x5ae3f4,0x5ae3e4,0x5ae3cc]},
 'Toyz/Green Carpet.toy':{kind:'carpet',size:0x3c84,head:0x3c78,tables:[0x2494,0x2460,0x2450,0x2438],vb:[0x2788,0x2780],exe:[0x5ae428,0x5ae3f4,0x5ae3e4,0x5ae3cc]},
 'Toyz/Tall Stool.toy':{kind:'stol',size:0x3c84,head:0x3c78,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2788,0x2780],exe:[0x5b3fd8,0x5b3fa4,0x5b3f94,0x5b3f84]},
 'Toyz/Short Stool.toy':{kind:'stol',size:0x3c84,head:0x3c78,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2788,0x2780],exe:[0x5b3fd8,0x5b3fa4,0x5b3f94,0x5b3f84]},
 'Toyz/Sled.toy':{kind:'sled',size:0x3cac,head:0x3ca0,tables:[0x5540,0x550c,0x54fc,0x54ec],vb:[0x5834,0x582c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Coal Bag.toy':{kind:'coalbag',size:0x3c84,head:0x3c78,tables:[0x48f0,0x48bc,0x48ac,0x489c],vb:[0x4bec,0x4be4],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900],treat:{kind:'coal',size:0x3c7c,head:0x3c70,tables:[0x4560,0x452c,0x451c,0x450c],vb:[0x4854,0x484c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]}},
 'Toyz/Carrot Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3964,0x3930,0x3920,0x3910],vb:[0x3c60,0x3c58],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3ca4,head:0x3c98,tables:[0x35b8,0x3584,0x3574,0x3564],vb:[0x38c0,0x38b8],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 'Toyz/Treasure Chest.toy':{kind:'chest',size:0x3c8c,head:0x3c80,tables:[0x3500,0x34cc,0x34bc,0x34ac],vb:[0x37f4,0x37ec],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Art Deco Clock.toy':{kind:'clock',size:0x3c8c,head:0x3c80,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2788,0x2780],exe:[0x5ad5ac,0x5ad578,0x5ad568,0x5ad558]},
 'Toyz/School Clock.toy':{kind:'clock',size:0x3c8c,head:0x3c80,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2788,0x2780],exe:[0x5ad5ac,0x5ad578,0x5ad568,0x5ad558]},
 'Toyz/Cuckoo Clock.toy':{kind:'clock',size:0x3cac,head:0x3ca0,tables:[0x24a0,0x246c,0x245c,0x244c],vb:[0x2798,0x2790],exe:[0x5ad5ac,0x5ad578,0x5ad568,0x5ad558]},
 // Cat and Paw Night Light GetSprite 10001c70/10001c80: Sprite_Cloc 495be0 (the Cuckoo Clock's class), then the module tables.
 'Toyz/Cat Night Light.toy':{kind:'clock',size:0x3cac,head:0x3ca0,tables:[0x34d0,0x349c,0x348c,0x347c],vb:[0x37c8,0x37c0],exe:[0x5ad5ac,0x5ad578,0x5ad568,0x5ad558]},
 'Toyz/Paw Night Light.toy':{kind:'clock',size:0x3cac,head:0x3ca0,tables:[0x34d0,0x349c,0x348c,0x347c],vb:[0x37c8,0x37c0],exe:[0x5ad5ac,0x5ad578,0x5ad568,0x5ad558]},
 'Toyz/Red Pillow.toy':{kind:'pillow',tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f0,0x27e8],exe:[0x5b1d20,0x5b1cec,0x5b1cdc,0x5b1ccc]},
 'Toyz/Red Round Pillow.toy':{kind:'pillow',plainRemoval:true,tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f0,0x27e8],exe:[0x5b1d20,0x5b1cec,0x5b1cdc,0x5b1ccc]},
 'Toyz/Satin Pillow.toy':{kind:'pillow',tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f0,0x27e8],exe:[0x5b1d20,0x5b1cec,0x5b1cdc,0x5b1ccc]},
 'Toyz/Burlap Scratching Post.toy':{kind:'post',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b2098,0x5b2064,0x5b2054,0x5b2044]},
 'Toyz/White Pillow.toy':{kind:'pillow',tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f0,0x27e8],exe:[0x5b1d20,0x5b1cec,0x5b1cdc,0x5b1ccc]},
 'Toyz/Blue Pillow.toy':{kind:'pillow',tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f0,0x27e8],exe:[0x5b1d20,0x5b1cec,0x5b1cdc,0x5b1ccc]},
 // Arabia's themed pillow: the same Sprite_Pill tables, but +200 is its own 100013e0, which
 // forwards straight to ToySprite::RemInHostExtraCode 4ebe10 (no Case take-out prefix).
 'Toyz/Blue Tasselled Pillow.toy':{kind:'pillow',plainRemoval:true,tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f0,0x27e8],exe:[0x5b1d20,0x5b1cec,0x5b1cdc,0x5b1ccc]},
 'Toyz/Wool Scratching Post.toy':{kind:'post',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b2098,0x5b2064,0x5b2054,0x5b2044]},
 'Toyz/Blue Dog Brush.toy':brush,
 'Toyz/Wood Cat Brush.toy':brush,
 // Salon Sponge/Towel both call Sprite_Brus495140, then publish their module tables.
 'Toyz/Sponge.toy':{kind:'brush',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5acb30,0x5acafc,0x5acaec,0x5acadc]},
 'Toyz/Towel.toy':{kind:'brush',tables:[0x34bc,0x3488,0x3478,0x3468],vb:[0x37b0,0x37a8],exe:[0x5acb30,0x5acafc,0x5acaec,0x5acadc]},
 'Toyz/Feeder.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x3430,0x33fc,0x33ec,0x33dc],vb:[0x3738,0x3730],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/Catnip Plant.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x24b4,0x2480,0x2470,0x2460],vb:[0x27b8,0x27b0],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/Blue Dog Food Bowl.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x24b4,0x2480,0x2470,0x2460],vb:[0x27b8,0x27b0],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/Gray Dog Food Bowl.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x24b4,0x2480,0x2470,0x2460],vb:[0x27b8,0x27b0],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/Green Cat Food Bowl.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x24b4,0x2480,0x2470,0x2460],vb:[0x27b8,0x27b0],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/Red Cat Food Bowl.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x24b4,0x2480,0x2470,0x2460],vb:[0x27b8,0x27b0],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/Plate of Leftovers.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x24b4,0x2480,0x2470,0x2460],vb:[0x27b8,0x27b0],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/Brown Water Bowl.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x24b4,0x2480,0x2470,0x2460],vb:[0x27b8,0x27b0],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/White Water Bowl.toy':{kind:'bowl',size:0x3c94,head:0x3c88,tables:[0x24b4,0x2480,0x2470,0x2460],vb:[0x27b8,0x27b0],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754]},
 'Toyz/Cheese.toy':{kind:'food',size:0x3c74,head:0x3c68,tables:[0x3860,0x382c,0x381c,0x380c],vb:[0x3b5c,0x3b54],exe:[0x5af94c,0x5af918,0x5af908,0x5af8f8],treat:{kind:'crumb',size:0x3c7c,head:0x3c70,tables:[0x350c,0x34d8,0x34c8,0x34b8],vb:[0x3800,0x37f8],exe:[0x5af5f8,0x5af5c4,0x5af5b4,0x5af5a4]}},
 'Toyz/Water Spray Bottle.toy':{kind:'spra',size:0x3c7c,head:0x3c70,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b68,0x3b60],exe:[0x5b389c,0x5b3868,0x5b3858,0x5b3848],treat:{kind:'mist',size:0x3c84,head:0x3c78,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b3548,0x5b3514,0x5b3504,0x5b34f4]}},
 'Toyz/Flea Spray Bottle.toy':{kind:'spra',size:0x3c7c,head:0x3c70,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b68,0x3b60],exe:[0x5b389c,0x5b3868,0x5b3858,0x5b3848],treat:{kind:'mist',size:0x3c84,head:0x3c78,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b3548,0x5b3514,0x5b3504,0x5b34f4]}},
 'Toyz/Perfume Spray Bottle.toy':{kind:'spra',size:0x3c7c,head:0x3c70,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b68,0x3b60],exe:[0x5b389c,0x5b3868,0x5b3858,0x5b3848],treat:{kind:'mist',size:0x3c84,head:0x3c78,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b3548,0x5b3514,0x5b3504,0x5b34f4]}},
 'Toyz/Love Potion Bottle.toy':{kind:'spra',size:0x3c7c,head:0x3c70,tables:[0x38b4,0x3880,0x3870,0x3860],vb:[0x3bac,0x3ba4],exe:[0x5b389c,0x5b3868,0x5b3858,0x5b3848],treat:{kind:'mist',size:0x3c84,head:0x3c78,tables:[0x3560,0x352c,0x351c,0x350c],vb:[0x3854,0x384c],exe:[0x5b3548,0x5b3514,0x5b3504,0x5b34f4]}},
 'Toyz/Hearts Mug.toy':{kind:'hotc',size:0x3c84,head:0x3c78,tables:[0x24c0,0x248c,0x247c,0x2460],drink:0x2470,vb:[0x27b4,0x27ac],exe:[0x5b073c,0x5b0708,0x5b06f8,0x5b06dc]},
 'Toyz/Stars Mug.toy':{kind:'hotc',size:0x3c84,head:0x3c78,tables:[0x24c0,0x248c,0x247c,0x2460],drink:0x2470,vb:[0x27b4,0x27ac],exe:[0x5b073c,0x5b0708,0x5b06f8,0x5b06dc]},
 'Toyz/Striped Mug.toy':{kind:'hotc',size:0x3c84,head:0x3c78,tables:[0x24c0,0x248c,0x247c,0x2460],drink:0x2470,vb:[0x27b4,0x27ac],exe:[0x5b073c,0x5b0708,0x5b06f8,0x5b06dc]},
 'Toyz/Beef Treat Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b6c,0x3b64],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Bone Treat Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b6c,0x3b64],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Candy Hearts.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b6c,0x3b64],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c7c,head:0x3c70,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Chicken Treat Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b6c,0x3b64],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Cotton Candy Treat Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3880,0x384c,0x383c,0x382c],vb:[0x3b7c,0x3b74],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x352c,0x34f8,0x34e8,0x34d8],vb:[0x3820,0x3818],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Fish Treat Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b6c,0x3b64],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Healthy Treat Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3870,0x383c,0x382c,0x381c],vb:[0x3b6c,0x3b64],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x351c,0x34e8,0x34d8,0x34c8],vb:[0x3810,0x3808],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Olive Treat Dish.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3888,0x3854,0x3844,0x3834],vb:[0x3b84,0x3b7c],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x3534,0x3500,0x34f0,0x34e0],vb:[0x3828,0x3820],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Popcorn Treat Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3880,0x384c,0x383c,0x382c],vb:[0x3b7c,0x3b74],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x352c,0x34f8,0x34e8,0x34d8],vb:[0x3820,0x3818],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 'Toyz/Bacon Treat Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3880,0x384c,0x383c,0x382c],vb:[0x3b7c,0x3b74],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x352c,0x34f8,0x34e8,0x34d8],vb:[0x3820,0x3818],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 // Music Box GetSprite 10004070 / constructor 10001110: a ToySprite module with no EXE family.
 // Snake Basket 10001110: ToySprite 4eb7d0, then the CSnakeBasket interface (+3c68) and countdown (+3c6c).
 'Toyz/Snake Basket.toy':{kind:'snkb',size:0x3c7c,head:0x3c70,tables:[0x24ac,0x2478,0x2468,0x244c],vb:[0x27ac,0x27a4],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900],iface:[0x279c,0x245c]},
 // Flute 10001110: ToySprite 4eb7d0 and its flag stores; no module tail.
 'Toyz/Flute.toy':{kind:'flute',size:0x3c74,head:0x3c68,tables:[0x34c0,0x348c,0x347c,0x346c],vb:[0x37b4,0x37ac],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 // Genie Lamp 10001110: ToySprite 4eb7d0, then the rub countdown (+3c68 = -1) and rubbing flag (byte +3c6c).
 'Toyz/Genie Lamp.toy':{kind:'glmp',size:0x3c7c,head:0x3c70,tables:[0x34e0,0x34ac,0x349c,0x348c],vb:[0x37d8,0x37d0],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 // Nest Bed GetSprite 10001440: Sprite_Bask 4931e0 (ToySprite 4eb7d0, its tables, +365d and the inner rectangle +3c68..+3c74 cleared), then the module tables.
 'Toyz/Wicker Basket.toy':{kind:'bask',size:0x3c84,head:0x3c78,tables:[0x24ac,0x2478,0x2468,0x2458],vb:[0x27a8,0x27a0],exe:[0x5abcd0,0x5abc9c,0x5abc8c,0x5abc7c]},
 'Toyz/Nest Bed.toy':{kind:'bask',size:0x3c84,head:0x3c78,tables:[0x24fc,0x24c8,0x24b8,0x24a8],vb:[0x27f8,0x27f0],exe:[0x5abcd0,0x5abc9c,0x5abc8c,0x5abc7c]},
 // The gems Arabia's host may carry: Sprite_Shel 4a2dc0 (ToySprite 4eb7d0, +365c/+365d/+365e/+3660, +366c = 5), then each module's tables.
 'Toyz/Ruby.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/Diamond.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/Emerald.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/Sapphire.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/ScarabA.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/ScarabB.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 // The Beach's shells: Sprite_Shel 4a2dc0 with each module's tables, as the gems.
 'Toyz/Green Shell.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/Purple Shell.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/Red Shell.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/White Shell.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 // South Seas: DoubloonA..C (GetSprite 100012d0), Coconut (10001220) and Pirate Skull (10001240): Sprite_Shel 4a2dc0, the same table layout.
 'Toyz/DoubloonA.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/DoubloonB.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/DoubloonC.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/Coconut.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/Pirate Skull.toy':{kind:'shel',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b31c8,0x5b3194,0x5b3184,0x5b3174]},
 'Toyz/Music Box.toy':{kind:'musicbox',size:0x3cf4,head:0x3ce8,tables:[0x6598,0x6564,0x6554,0x6544],vb:[0x6894,0x688c],exe:null},
 'Toyz/Spider Snacks Box.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3880,0x384c,0x383c,0x382c],vb:[0x3b7c,0x3b74],exe:[0x5b46a4,0x5b4670,0x5b4660,0x5b4650],treat:{kind:'treat',size:0x3c74,head:0x3c68,tables:[0x352c,0x34f8,0x34e8,0x34d8],vb:[0x3820,0x3818],exe:[0x5b4350,0x5b431c,0x5b430c,0x5b42fc]}},
 // Daisy and Tulip Seeds GetSprite 10001530: Sprite_SBox 4a2700 (the treat boxes' slot layout,
 // so the 'tbox' kind) and, at selector 1, Sprite_Seed 4a1cd0.
 'Toyz/Carnation Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x38c0,0x388c,0x387c,0x386c],vb:[0x3bbc,0x3bb4],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3c9c,head:0x3c90,tables:[0x355c,0x3528,0x3518,0x3508],vb:[0x3860,0x3858],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 'Toyz/Rose Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x38c0,0x388c,0x387c,0x386c],vb:[0x3bbc,0x3bb4],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3c9c,head:0x3c90,tables:[0x355c,0x3528,0x3518,0x3508],vb:[0x3860,0x3858],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 'Toyz/Violet Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x38c0,0x388c,0x387c,0x386c],vb:[0x3bbc,0x3bb4],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3c9c,head:0x3c90,tables:[0x355c,0x3528,0x3518,0x3508],vb:[0x3860,0x3858],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 'Toyz/Daisy Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x38c0,0x388c,0x387c,0x386c],vb:[0x3bbc,0x3bb4],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3c9c,head:0x3c90,tables:[0x355c,0x3528,0x3518,0x3508],vb:[0x3860,0x3858],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 // Exotic Seeds I/II GetSprite 10002150 (P4): compatible P5 Sprite_SBox 3c84/head3c78 for the
 // original 3c8c/head3c80 and Sprite_Seed 3c9c/head3c90 for 3ca4/head3c98 (native-legacy-exotic-seeds.js).
 // Sunflower Seeds GetSprite 10001570 (P3): compatible Sprite_SBox/Sprite_Seed owners (native-legacy-sunflower-seeds.js).
 [sunflower.container]:{kind:'tbox',size:sunflower.box.size,head:sunflower.box.head,tables:sunflower.box.tables,vb:sunflower.box.vb,exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:sunflower.seed.size,head:sunflower.seed.head,tables:sunflower.seed.tables,vb:sunflower.seed.vb,exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 ...Object.fromEntries(['I','II'].map(n=>[`Toyz/Exotic Seeds ${n}.toy`,{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3838,0x3804,0x37f4,0x37e4],vb:[0x3b38,0x3b30],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3c9c,head:0x3c90,tables:[0x3498,0x3464,0x3454,0x3444],vb:[0x37cc,0x37c4],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}}])),
 'Toyz/Tulip Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x38c0,0x388c,0x387c,0x386c],vb:[0x3bbc,0x3bb4],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3c9c,head:0x3c90,tables:[0x355c,0x3528,0x3518,0x3508],vb:[0x3860,0x3858],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 // Watering Can GetSprite 10001300: Sprite_WCan 4a5d30.
 'Toyz/Watering Can.toy':{kind:'wcan',size:0x3c8c,head:0x3c80,tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b5168,0x5b5134,0x5b5124,0x5b5114]},
 // Flowers GetSprite 10002d60: Sprite_Bowl_F1 (constructor 10002450 over Sprite_Bowl 4947f0)
 // and, at selector 1, Sprite_BFly_X1 (10001110 over ToySprite 4eb7d0).
 'Toyz/Flowers.toy':{kind:'bowl',size:0x3c9c,head:0x3c90,tables:[0x5980,0x594c,0x593c,0x592c],vb:[0x5c84,0x5c7c],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754],treat:{kind:'bfly',size:0x3cbc,head:0x3cb0,tables:[0x5580,0x554c,0x553c,0x552c],vb:[0x5894,0x588c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]}},
};
const seedFileNames=new Set(Object.entries(definitions).filter(([,entry])=>entry.treat?.kind==='seed').map(([path])=>path.split('/').pop().toLowerCase()));
export const isNativeSeedFileName=name=>seedFileNames.has(name.toLowerCase());
export const nativeFamilyRoomToyFileKind=name=>definitions['Toyz/'+name]?.kind??null;
export const nativeFamilyRoomToyKind=table=>roots.get(table)??null;
const moduleToyRoots=new WeakSet();
export const isNativeFamilyRoomModuleToyRoot=table=>moduleToyRoots.has(table);
// Root +27c GetSpeed of the three Family toy classes whose module overrides it with `fld qword [k]; ret`:
// Flowers Sprite_BFly 100012b0 (1.0 at 100058a0), Surprise Sprite_Bubl 10001230 (1.0 at 100048a0),
// Red Toy Car 100012a0 (10.0 at 10005808). Every other Family toy root imports AlpoSprite::GetSpeed 420b50 (+3bd0): undefined.
export const nativeFamilyRoomToyModuleSpeed=table=>{const kind=roots.get(table);return kind==='bfly'||kind==='bubble'?1:kind==='redcar'?10:undefined;};
const plainRemovals=new WeakSet();
export const isNativeFamilyRoomToyPlainRemoval=table=>plainRemovals.has(table);
export const nativeFamilyRoomToyHostKind=table=>hosts.get(table)??null;
export const isNativeFamilyRoomToyBannerTable=table=>banners.has(table);
// A mug module's own copy of the SpriteDrinkable table at 3c68.
export const isNativeFamilyRoomToyDrinkableTable=table=>drinks.has(table);
// EXE ToySprite subclasses (Sprite_Hole) share the Family Room toy dispatch by kind.
export function registerNativeExeFamilyRoomToy(tables,kind){roots.set(tables.root,kind);hosts.set(tables.host,kind);banners.add(tables.member);}
// A treat box module also builds the Sprite_Trea it dispenses (GetSprite selector 1),
// and Cheese its Sprite_Crum, each spray bottle its Sprite_Mist.
export function nativeFamilyRoomToyTables(module,treat=false){
 const outer=definitions[module?.container],d=treat?outer?.treat:outer,source=NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY.find(row=>row.container===module?.container),modules=treat?treats:boxes;
 if(!d||module.sha256!==source?.sha256)throw Error('Native Family Room toy requires verified original module.');
 if(!modules.has(module)){const opaque=rva=>Object.freeze({module,rva}),t={root:opaque(d.tables[0]),host:opaque(d.tables[1]),member:opaque(d.tables[2]),head:opaque(d.tables[3]),vb:Object.freeze({module,rva:d.vb[0],field0:-0x130,field4:(d.head??0x3c68)-0x130}),hostVb:Object.freeze({module,rva:d.vb[1],field0:-4,field4:(d.head??0x3c68)-0x3434})};if(d.base){t.base={root:opaque(d.base[0]),host:opaque(d.base[1]),member:opaque(d.base[2]),head:opaque(d.base[3])};moduleToyRoots.add(t.base.root);roots.set(t.base.root,d.kind);hosts.set(t.base.host,d.kind);banners.add(t.base.member);}if(d.drink!==undefined){t.drink=opaque(d.drink);drinks.add(t.drink);}// Both original post heads (RVA2448) import XDLink::Detach4032e0, not releasing unlink.
 if(d.kind==='post')registerNativeModuleDetachingReferenceTable(t.head);modules.set(module,t);if(d.plainRemoval)plainRemovals.add(t.root);moduleToyRoots.add(t.root);roots.set(t.root,d.kind);hosts.set(t.host,d.kind);banners.add(t.member);}
 return modules.get(module);
}
// Exact module GetSprite inlined constructors and EXE Pillow4a0260,
// ScratchingPost4a0630, Brush495140, Sprite_Bowl4947f0, Sprite_TBox4a4a00,
// Sprite_Trea4a4870, Sprite_Food49b1a0, Sprite_Crum49afd0, Sprite_HotC49c6a0, Sprite_Spra4a3890, Sprite_Mist4a3050, through ToySprite4eb7d0 and Alpo.
export function createNativeFamilyRoomToyConstruction(world){
 function constructBase(actor,virtualBase=0){
  const heap=nativeRuntimeMemoryFor(actor),s=actor.execution;
  if(!heap)throw Error('Native ToySprite base requires projected shared actor.');
  if(virtualBase!==0){
   const views=createNativeHeapRecordViews(heap,heap.owner(actor));for(const offset of [0x3c68,0x3c6c,0x3c70])views.pointers.add(offset);
   const head=views.record(0x3c68,12);Object.defineProperty(s,'field3c68',{configurable:true,value:head});
   s.field130=Object.freeze({address:0x5bc168,field0:-0x130,field4:0x3b38});s.field3434=Object.freeze({address:0x5bc160,field0:-4,field4:0x834});head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
  }
  try{createNativeAlpoConstruction(actor,world).construct(0);}catch(error){if(Number.isInteger(error?.nativeCode)&&virtualBase!==0){const head=s.field3c68;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  s.field0=base[0];s.field3430.field0=base[1];s.field364c.field0=base[2];s[`field${(s.field130.field4+0x130).toString(16)}`].field0=base[3];s.field3c60=null;return actor;
 }
 function construct(raw,module,treat=false,planeFrame=null){
  if(!treat&&['Toyz/Art Deco Clock.toy','Toyz/School Clock.toy'].includes(module?.container))return createNativeSimpleClock(world).construct(raw,module);
  const tables=nativeFamilyRoomToyTables(module,treat),d=treat?definitions[module.container].treat:definitions[module.container],heap=nativeRuntimeMemoryFor(raw);
  if(module.container==='Toyz/Snow Globe.toy')return createNativeLegacySnowGlobe(world).construct(raw,module,tables);
  if(d.kind==='paintcan'||d.kind==='paintbrush')return createNativePaintLifecycle(world).constructModule(raw,d.kind==='paintcan'?'can':'brush',tables);
  if(module.container==='Toyz/Feeder.toy')return createNativeLegacyFeeder(world).construct(raw,module);
  if(['jackolantern','fleacircus','fishfood','goldfishbowl','goldfish','redcar'].includes(d.kind)){
   const actor=d.kind==='jackolantern'?nativeJackOLanternView(raw):d.kind==='goldfish'?nativeGoldfishView(raw):d.kind==='goldfishbowl'?nativeGoldfishBowlView(raw):d.kind==='redcar'?nativeRedToyCarView(raw):createNativeActorStorage(heap,heap.owner(raw),'alpo'),api=(d.kind==='jackolantern'?createNativeJackOLantern:d.kind==='fleacircus'?createNativeFleaCircus:d.kind==='fishfood'?createNativeFishFood:d.kind==='goldfishbowl'?createNativeGoldfishBowl:d.kind==='redcar'?createNativeRedToyCar:createNativeGoldfish)(world),s=actor.execution,views=createNativeHeapRecordViews(heap,heap.owner(raw));
   for(const o of[d.head,d.head+4,d.head+8])views.pointers.add(o);const head=views.record(d.head,12);Object.defineProperty(s,'field'+d.head.toString(16),{configurable:true,value:head});
   return api.withConstructionFrame(actor,mark=>{s.field130=tables.vb;s.field3434=tables.hostVb;mark();head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
    try{constructBase(actor,0);}catch(error){if(Number.isInteger(error?.nativeCode))createNativeReferenceHeadDestruction(world).destroy(head);throw error;}
    let vb;if(d.kind==='goldfishbowl')vb=api.beforePublish(actor,module);else{vb=s.field130;if(!['jackolantern','fleacircus'].includes(d.kind))api.beforePublish(actor);}
    s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;if(d.kind==='goldfishbowl')api.publishInterface(actor,module);s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;return api.tail(actor);
   });
  }
  if(d.kind==='vase')return createNativeMarbleVase(world).construct(raw,module);
  if(module.container==='Toyz/Catnip Plant.toy')return createNativeCatnipPlant(world).construct(raw,module);
  if(d.kind==='xmastree')return createNativeXmasTree(world).construct(raw,tables,constructBase,a=>createNativeFamilyRoomToyDestruction(world).destroyToy(a));
  if(['xmasbox','xmasornament','xmaslight'].includes(d.kind)){
   const actor=d.kind==='xmasbox'?nativeXmasBoxView(raw,module):nativeXmasDecorationView(raw,d.kind==='xmaslight'),s=actor.execution,head=s['field'+d.head.toString(16)];
   // GetSprite installs final virtual bases before the nonvirtual module ctor.
   s.field130=tables.vb;s.field3434=tables.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
   if(d.kind==='xmasbox')createNativeXmasBox(world).construct(actor,module,tables.base,constructBase,0);
   else createNativeXmasDecoration(world).construct(actor,module,tables.base,constructBase,a=>createNativeFamilyRoomToyDestruction(world).destroyToy(a),0);
   s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;head.field0=tables.head;return actor;
  }
  if(d.kind==='carpet')return createNativeSpriteCarpet(world).construct(raw,module);
  if(d.kind==='stol')return createNativeSpriteStool(world).construct(raw,module);
  if(d.kind==='bugbarn'&&!planeFrame)return createNativeBugBarn(world).withConstructionFrame(createNativeActorStorage(heap,raw,'alpo'),mark=>construct(raw,module,treat,mark));
  if(d.kind==='medicine'&&!planeFrame)return createNativeMedicineBottle(world).withConstructionFrame(createNativeActorStorage(heap,raw,'alpo'),mark=>construct(raw,module,treat,mark));
  if(d.kind==='vacuum'&&!planeFrame)return createNativeLegacyVacuum(world).withConstructionFrame(createNativeActorStorage(heap,raw,'alpo'),mark=>construct(raw,module,treat,mark));
  if(d.kind==='dogbed'&&!planeFrame)return createNativeLegacyDogbed(world).withConstructionFrame(createNativeActorStorage(heap,raw,'alpo'),mark=>construct(raw,module,treat,mark));
  if(d.kind==='skateboard'&&!planeFrame)return createNativeLegacySkateboard(world).withConstructionFrame(createNativeActorStorage(heap,raw,'alpo'),mark=>construct(raw,module,treat,mark));
  if(['easterbasket','easteregg'].includes(d.kind)&&!planeFrame)return(d.kind==='easterbasket'?createNativeLegacyEasterBasket:createNativeLegacyEasterEgg)(world).withConstructionFrame(createNativeActorStorage(heap,raw,'alpo'),mark=>construct(raw,module,treat,mark));
  if(d.kind==='plane'&&!planeFrame)return createNativePropellerPlane(world).withConstructionFrame(createNativeActorStorage(heap,raw,'alpo'),mark=>construct(raw,module,treat,mark));
  const headOffset=d.head??0x3c68;if(!heap||heap.bytes(raw).length!==(d.size??0x3c74))throw Error('Native Family Room toy requires actual0x3c74 or class-specific allocation.');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0x3c60,headOffset,headOffset+4,headOffset+8])views.pointers.add(offset);
  if(module.container==='Toyz/Bird Feeder.toy'){views.pointers.add(0x3c9c);views.pointers.add(0x3ca0);}
  if(d.kind==='balloon'){views.pointers.add(0x3c68);views.pointers.add(0x3c70);}
  if(d.kind==='confetti'){views.pointers.add(0x3c68);views.pointers.add(0x3c7c);}
  if(d.kind==='carpet')return createNativeSpriteCarpet(world).construct(raw,module);
  if(d.kind==='stol'){views.pointers.add(0x3c68);views.pointers.add(0x3c6c);}
  if(d.kind==='sled')views.pointers.add(0x3c90);
  if(d.kind==='musicbox'){views.pointers.add(0x3cb4);views.pointers.add(0x3ce0);} //song vector, patched pet
  if(d.kind==='spra'||d.kind==='mist'||d.kind==='snkb'||d.kind==='danc')views.pointers.add(0x3c68);if(d.kind==='mist')views.pointers.add(0x3c6c); //bottle->mist, mist->bottle and thrower
  if(d.kind==='bfly')for(const n of[0x3c88,0x3c8c,0x3c90])views.pointers.add(n); //the butterfly's smart pointer links and target
  const tail=views.record(0x3c60,headOffset-0x3c60),head=views.record(headOffset,12);
  for(let offset=0x3c60;offset<headOffset;offset+=4){const local=`field${(offset-0x3c60).toString(16)}`;Object.defineProperty(s,`field${offset.toString(16)}`,{configurable:true,get:()=>tail[local],set:value=>{tail[local]=value;}});}
  Object.defineProperty(s,`field${headOffset.toString(16)}`,{configurable:true,value:head});
  if(d.kind==='musicbox')for(const offset of [0x3c70,0x3c71,0x3c72,0x3c73,0x3c74,0x3c98])Object.defineProperty(s,`flag${offset.toString(16)}`,{configurable:true,get:()=>tail[`flag${(offset-0x3c60).toString(16)}`],set:value=>{tail[`flag${(offset-0x3c60).toString(16)}`]=value;}});
  if(d.kind==='glmp')Object.defineProperty(s,'flag3c6c',{configurable:true,get:()=>tail.flagc,set:value=>{tail.flagc=value;}});
  const flags=d.kind==='stol'?[0x3c70]:d.kind==='sled'?[0x3c9c,0x3c9d]:d.kind==='seed'?(module.container==='Toyz/Carrot Seeds.toy'?[0x3c68,0x3c70,0x3c94]:[0x3c68,0x3c70]):d.kind==='wcan'?[0x3c68,0x3c74]:d.kind==='bfly'?[0x3ca0]:[];
  for(const offset of flags)Object.defineProperty(s,`flag${offset.toString(16)}`,{configurable:true,get:()=>tail[`flag${(offset-0x3c60).toString(16)}`],set:value=>{tail[`flag${(offset-0x3c60).toString(16)}`]=value;}});
  if(d.kind==='bfly')Object.defineProperty(s,'field3c84',{configurable:true,value:views.record(0x3c84,16)}); //XTSmartPtr<AlpoSprite*> 3c84..3c93
  if(d.kind==='bowl')for(const offset of [0x3c74,0x3c84])Object.defineProperty(s,`flag${offset.toString(16)}`,{configurable:true,get:()=>tail[`flag${(offset-0x3c60).toString(16)}`],set:value=>{tail[`flag${(offset-0x3c60).toString(16)}`]=value;}});
  s.field130=tables.vb;s.field3434=tables.hostVb;if(planeFrame)planeFrame();head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
  try{constructBase(actor,0);}catch(error){if(Number.isInteger(error?.nativeCode)){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const publish=t=>{s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];head.field0=t[3];};
  if(d.kind==='musicbox')return createNativeMusicBox(world).constructTail(actor,()=>publish([tables.root,tables.host,tables.member,tables.head]));
  if(!['bugbarn','legacyroach','medicine','dogbed','skateboard','vacuum','balloon','easterbasket','easteregg'].includes(d.kind))publish(d.exe.map(fixed));if(d.kind!=='bugbarn'&&d.kind!=='legacyroach'&&d.kind!=='medicine'&&d.kind!=='dogbed'&&d.kind!=='skateboard'&&d.kind!=='vacuum'&&d.kind!=='easterbasket'&&d.kind!=='easteregg'&&d.kind!=='plane'&&d.kind!=='menorah'&&d.kind!=='wwfind'&&d.kind!=='tumbleweed'&&d.kind!=='tortoise'&&d.kind!=='balloon'&&d.kind!=='coal'&&d.kind!=='treat'&&d.kind!=='crumb'&&d.kind!=='mist'&&d.kind!=='seed'&&d.kind!=='bfly'&&d.kind!=='ppom')s.flag365d=1;
  if(d.kind==='post'||d.kind==='shel')s.field366c=5;
  if(d.kind==='shel'){s.flag365c=1;s.flag365e=1;s.flag3660=1;}
  if(d.kind==='brush'||d.kind==='clock'){s.flag365c=1;s.flag365e=1;s.flag3660=1;}
  if(d.kind==='bowl')createNativeSpriteBowl(world).construct(actor);
  if(d.kind==='seed')createNativeSpriteSeed(world).construct(actor,module);
  if(d.kind==='wcan')createNativeSpriteWateringCan(world).construct(actor);
  if(d.kind==='tbox')createNativeSpriteTreatBox(world).construct(actor);
  if(d.kind==='treat')createNativeSpriteTreatBox(world).constructTreat(actor);
  if(d.kind==='food')createNativeSpriteFood(world).construct(actor);
  if(d.kind==='crumb')createNativeSpriteFood(world).constructCrumb(actor);
  if(d.kind==='hotc')createNativeSpriteHotC(world).construct(actor);
  if(d.kind==='spra')createNativeSpriteSpray(world).construct(actor);
  if(d.kind==='mist')createNativeSpriteSpray(world).constructMist(actor);
  if(d.kind==='danc')createNativeYellowCatDancer(world).construct(actor);if(d.kind==='ppom')createNativeYellowCatDancer(world).constructPom(actor);
  if(d.kind==='snkb'){s.field3c68=Object.freeze({module,rva:d.iface[0]});s.field3c6c=-1;}
  if(d.kind==='glmp'){s.field3c68=-1;s.flag3c6c=0;}
  if(d.kind==='balloon')createNativeBalloon(world).constructTail(actor);
  if(d.kind==='carpet')return createNativeSpriteCarpet(world).construct(raw,module);
  if(d.kind==='stol'){for(const o of[0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.flag365d=1;s.flag366a=1;s.field366c=5;s.field3c68=null;s.field3c6c=null;s.flag3c70=0;}
  if(d.kind==='chest')s.field3c68=-1;
  if(d.kind==='bask')for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74])s['field'+o.toString(16)]=0;
  if(d.kind==='clock'){s.field366c=5;s.flag3669=0;for(const offset of [0x3c68,0x3c6c,0x3c70,0x3c74])s[`field${offset.toString(16)}`]=0;}
  if(d.kind==='bfly'){publish([tables.root,tables.host,tables.member,tables.head]);createNativeSpriteFlowers(world).constructButterfly(actor);}
  if(d.kind==='balloon'){const vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;nativeBalloonInterface(actor).field0=nativeBalloonInterfaceTable(module);s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;}else if(['bugbarn','legacyroach','medicine','dogbed','skateboard','vacuum','easterbasket','easteregg'].includes(d.kind)){const vb=s.field130;if(d.kind==='medicine')createNativeMedicineBottle(world).beforePublish(actor);if(d.kind==='vacuum')createNativeLegacyVacuum(world).beforePublish(actor);s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;}else publish([tables.root,tables.host,tables.member,tables.head]);if(module.container==='Toyz/Flowers.toy'&&d.kind==='bowl')createNativeSpriteFlowers(world).constructFlower(actor);if(d.kind==='snkb'){s.field3c68=Object.freeze({module,rva:d.iface[1]});for(const o of[0x3669,0x365d,0x366a,0x3667])s['flag'+o.toString(16)]=1;for(const o of[0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.field366c=5;}if(d.kind==='glmp'){for(const o of[0x3669,0x365d,0x365c,0x365e,0x3660,0x366a,0x3667])s['flag'+o.toString(16)]=1;s.field366c=5;}if(d.kind==='chest'){for(const o of[0x3669,0x366a,0x3667])s['flag'+o.toString(16)]=1;for(const o of[0x365d,0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.field3c6c=-10000;s.field3c70=-10000;}if(d.kind==='hotc')nativeSpriteHotCDrinkable(actor).field0=tables.drink;
  if(d.kind==='bugbarn'||d.kind==='legacyroach')createNativeBugBarn(world).tail(actor);if(d.kind==='medicine')createNativeMedicineBottle(world).tail(actor);if(d.kind==='dogbed')createNativeLegacyDogbed(world).tail(actor);if(d.kind==='skateboard')createNativeLegacySkateboard(world).tail(actor);if(d.kind==='vacuum')createNativeLegacyVacuum(world).tail(actor);if(d.kind==='easterbasket')createNativeLegacyEasterBasket(world).tail(actor);if(d.kind==='easteregg')createNativeLegacyEasterEgg(world).tail(actor);if(d.kind==='plane')createNativePropellerPlane(world).tail(actor);if(d.kind==='menorah')createNativeLegacyMenorah(world).tail(actor);if(d.kind==='wwfind')createNativeWildWestFinds(world).tail(actor);if(d.kind==='flute')createNativeFlute(world).tail(actor);if(d.kind==='tumbleweed')createNativeTumbleweed(world).tail(actor);if(d.kind==='tortoise')createNativeDesertTortoise(world).tail(actor);
  if(d.kind==='cannon'){s.field3c68=4;s.field3c6c=0;for(const o of[0x3669,0x365d,0x365c,0x365e,0x3660,0x3667])s['flag'+o.toString(16)]=0;s.flag366a=1;}
  if(d.kind==='confetti'){s.field3c68=nativeConfettiBallTables(module).fodder;for(const o of[0x3c70,0x3c74,0x3c78,0x3c80,0x3c84,0x3c88,0x3c8c])s['field'+o.toString(16)]=0;s.field3c7c=null;for(const o of[0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.flag365d=s.flag366a=s.flag3667=1;s.field366c=5;}
  if(d.kind==='sled'){for(const o of[0x365c,0x365d,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.field3c98=-1;s.flag3c9c=1;s.flag3c9d=0;}
  if(d.kind==='coal')createNativeCoal(world).tail(actor);if(d.kind==='coalbag')createNativeCoalBag(world).tail(actor);
  if(d.kind==='seed'&&module.container==='Toyz/Carrot Seeds.toy')createNativeCarrotSeed(world).tail(actor);
  if(d.kind==='seed'&&nativeLegacyExoticSeedsModule(module))createNativeLegacyExoticSeeds(world).tail(actor);
  if(d.kind==='clock'){const bytes=heap.bytes(raw),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(const offset of [0x3c78,0x3c7a,0x3c7c])data.setUint16(offset,0,true);s.field3c80=0;s.field3c98=0;bytes[0x3c94]=1;if(module.container==='Toyz/Bird Feeder.toy'){s.field3c9c=null;s.field3ca0=null;}}return actor;
 }
 return{construct,constructBase};
}
