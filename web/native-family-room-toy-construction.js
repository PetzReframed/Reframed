import {createNativeWildWestFinds} from './native-wild-west-finds.js';
import {createNativeTumbleweed} from './native-tumbleweed.js';
import {createNativeDesertTortoise} from './native-desert-tortoise.js';
import {createNativeBalloon,nativeBalloonInterface,nativeBalloonInterfaceTable} from './native-balloon.js';
import {nativeConfettiBallTables} from './native-confetti-ball.js';
import {createNativeCoal} from './native-coal.js';
import {createNativeCoalBag} from './native-coal-bag.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeAlpoConstruction} from './native-alpo-construction.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from './native-reference-link.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY} from './native-family-room-toy-resource-inventory.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {createNativeSpriteTreatBox} from './native-sprite-treat-box.js';
import {createNativeSpriteFood} from './native-sprite-food.js';
import {createNativeSpriteHotC,nativeSpriteHotCDrinkable} from './native-sprite-hotc.js';
import {createNativeSpriteSpray} from './native-sprite-spray.js';
import {createNativeMusicBox} from './native-music-box.js';
import {createNativeSpriteSeed} from './native-sprite-seed.js';
import {createNativeCarrotSeed} from './native-carrot-seed.js';
import {createNativeSpriteWateringCan} from './native-sprite-watering-can.js';
import {createNativeSpriteFlowers} from './native-sprite-flowers.js';
const fixed=address=>Object.freeze({address}),boxes=new WeakMap(),treats=new WeakMap(),roots=new WeakMap(),hosts=new WeakMap(),banners=new WeakSet(),drinks=new WeakSet();
export const NATIVE_TOY_BASE_TABLES=Object.freeze([0x5ab954,0x5ab920,0x5ab910,0x5ab900].map(fixed));
const base=NATIVE_TOY_BASE_TABLES;
const definitions={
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
 'Toyz/Short Stool.toy':{kind:'stol',size:0x3c84,head:0x3c78,tables:[0x2490,0x245c,0x244c,0x243c],vb:[0x2788,0x2780],exe:[0x5b3fd8,0x5b3fa4,0x5b3f94,0x5b3f84]},
 'Toyz/Sled.toy':{kind:'sled',size:0x3cac,head:0x3ca0,tables:[0x5540,0x550c,0x54fc,0x54ec],vb:[0x5834,0x582c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 'Toyz/Coal Bag.toy':{kind:'coalbag',size:0x3c84,head:0x3c78,tables:[0x48f0,0x48bc,0x48ac,0x489c],vb:[0x4bec,0x4be4],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900],treat:{kind:'coal',size:0x3c7c,head:0x3c70,tables:[0x4560,0x452c,0x451c,0x450c],vb:[0x4854,0x484c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]}},
 'Toyz/Carrot Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x3964,0x3930,0x3920,0x3910],vb:[0x3c60,0x3c58],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3ca4,head:0x3c98,tables:[0x35b8,0x3584,0x3574,0x3564],vb:[0x38c0,0x38b8],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 'Toyz/Treasure Chest.toy':{kind:'chest',size:0x3c8c,head:0x3c80,tables:[0x3500,0x34cc,0x34bc,0x34ac],vb:[0x37f4,0x37ec],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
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
 'Toyz/Blue Dog Brush.toy':{kind:'brush',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5acb30,0x5acafc,0x5acaec,0x5acadc]},
 // Wood Cat Brush shares the Blue Dog Brush's .text but one byte (its adjective 10 base) and its tables.
 'Toyz/Wood Cat Brush.toy':{kind:'brush',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5acb30,0x5acafc,0x5acaec,0x5acadc]},
 // Salon Sponge/Towel both call Sprite_Brus495140, then publish their module tables.
 'Toyz/Sponge.toy':{kind:'brush',tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5acb30,0x5acafc,0x5acaec,0x5acadc]},
 'Toyz/Towel.toy':{kind:'brush',tables:[0x34bc,0x3488,0x3478,0x3468],vb:[0x37b0,0x37a8],exe:[0x5acb30,0x5acafc,0x5acaec,0x5acadc]},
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
 // Genie Lamp 10001110: ToySprite 4eb7d0, then the rub countdown (+3c68 = -1) and rubbing flag (byte +3c6c).
 'Toyz/Genie Lamp.toy':{kind:'glmp',size:0x3c7c,head:0x3c70,tables:[0x34e0,0x34ac,0x349c,0x348c],vb:[0x37d8,0x37d0],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]},
 // Nest Bed GetSprite 10001440: Sprite_Bask 4931e0 (ToySprite 4eb7d0, its tables, +365d and the inner rectangle +3c68..+3c74 cleared), then the module tables.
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
 'Toyz/Daisy Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x38c0,0x388c,0x387c,0x386c],vb:[0x3bbc,0x3bb4],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3c9c,head:0x3c90,tables:[0x355c,0x3528,0x3518,0x3508],vb:[0x3860,0x3858],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 'Toyz/Tulip Seeds.toy':{kind:'tbox',size:0x3c84,head:0x3c78,tables:[0x38c0,0x388c,0x387c,0x386c],vb:[0x3bbc,0x3bb4],exe:[0x5b2e4c,0x5b2e18,0x5b2e08,0x5b2df8],treat:{kind:'seed',size:0x3c9c,head:0x3c90,tables:[0x355c,0x3528,0x3518,0x3508],vb:[0x3860,0x3858],exe:[0x5b2ae8,0x5b2ab4,0x5b2aa4,0x5b2a94]}},
 // Watering Can GetSprite 10001300: Sprite_WCan 4a5d30.
 'Toyz/Watering Can.toy':{kind:'wcan',size:0x3c8c,head:0x3c80,tables:[0x249c,0x2468,0x2458,0x2448],vb:[0x2790,0x2788],exe:[0x5b5168,0x5b5134,0x5b5124,0x5b5114]},
 // Flowers GetSprite 10002d60: Sprite_Bowl_F1 (constructor 10002450 over Sprite_Bowl 4947f0)
 // and, at selector 1, Sprite_BFly_X1 (10001110 over ToySprite 4eb7d0).
 'Toyz/Flowers.toy':{kind:'bowl',size:0x3c9c,head:0x3c90,tables:[0x5980,0x594c,0x593c,0x592c],vb:[0x5c84,0x5c7c],exe:[0x5ac7a8,0x5ac774,0x5ac764,0x5ac754],treat:{kind:'bfly',size:0x3cbc,head:0x3cb0,tables:[0x5580,0x554c,0x553c,0x552c],vb:[0x5894,0x588c],exe:[0x5ab954,0x5ab920,0x5ab910,0x5ab900]}},
};
export const nativeFamilyRoomToyKind=table=>roots.get(table)??null;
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
 if(!modules.has(module)){const opaque=rva=>Object.freeze({module,rva}),t={root:opaque(d.tables[0]),host:opaque(d.tables[1]),member:opaque(d.tables[2]),head:opaque(d.tables[3]),vb:Object.freeze({module,rva:d.vb[0],field0:-0x130,field4:(d.head??0x3c68)-0x130}),hostVb:Object.freeze({module,rva:d.vb[1],field0:-4,field4:(d.head??0x3c68)-0x3434})};if(d.drink!==undefined){t.drink=opaque(d.drink);drinks.add(t.drink);}modules.set(module,t);if(d.plainRemoval)plainRemovals.add(t.root);roots.set(t.root,d.kind);hosts.set(t.host,d.kind);banners.add(t.member);}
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
 function construct(raw,module,treat=false){
  const tables=nativeFamilyRoomToyTables(module,treat),d=treat?definitions[module.container].treat:definitions[module.container],heap=nativeRuntimeMemoryFor(raw);
  const headOffset=d.head??0x3c68;if(!heap||heap.bytes(raw).length!==(d.size??0x3c74))throw Error('Native Family Room toy requires actual0x3c74 or class-specific allocation.');
  const actor=createNativeActorStorage(heap,raw,'alpo'),s=actor.execution,views=createNativeHeapRecordViews(heap,raw);
  for(const offset of [0x3c60,headOffset,headOffset+4,headOffset+8])views.pointers.add(offset);
  if(module.container==='Toyz/Bird Feeder.toy'){views.pointers.add(0x3c9c);views.pointers.add(0x3ca0);}
  if(d.kind==='balloon'){views.pointers.add(0x3c68);views.pointers.add(0x3c70);}
  if(d.kind==='confetti'){views.pointers.add(0x3c68);views.pointers.add(0x3c7c);}
  if(d.kind==='stol'){views.pointers.add(0x3c68);views.pointers.add(0x3c6c);}
  if(d.kind==='sled')views.pointers.add(0x3c90);
  if(d.kind==='musicbox'){views.pointers.add(0x3cb4);views.pointers.add(0x3ce0);} //song vector, patched pet
  if(d.kind==='spra'||d.kind==='mist'||d.kind==='snkb')views.pointers.add(0x3c68);if(d.kind==='mist')views.pointers.add(0x3c6c); //bottle->mist, mist->bottle and thrower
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
  s.field130=tables.vb;s.field3434=tables.hostVb;head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;head.field8=head;head.field4=head;head.field0=fixed(0x5a76d0);
  try{constructBase(actor,0);}catch(error){if(Number.isInteger(error?.nativeCode)){head.field0=NATIVE_REFERENCE_LINK_BASE_VTABLE;createNativeReferenceLink(world).detach(head);}throw error;}
  const publish=t=>{s.field0=t[0];s.field3430.field0=t[1];s.field364c.field0=t[2];head.field0=t[3];};
  if(d.kind==='musicbox')return createNativeMusicBox(world).constructTail(actor,()=>publish([tables.root,tables.host,tables.member,tables.head]));
  if(d.kind!=='balloon')publish(d.exe.map(fixed));if(d.kind!=='wwfind'&&d.kind!=='tumbleweed'&&d.kind!=='tortoise'&&d.kind!=='balloon'&&d.kind!=='coal'&&d.kind!=='treat'&&d.kind!=='crumb'&&d.kind!=='mist'&&d.kind!=='seed'&&d.kind!=='bfly')s.flag365d=1;
  if(d.kind==='post'||d.kind==='shel')s.field366c=5;
  if(d.kind==='shel'){s.flag365c=1;s.flag365e=1;s.flag3660=1;}
  if(d.kind==='brush'||d.kind==='clock'){s.flag365c=1;s.flag365e=1;s.flag3660=1;}
  if(d.kind==='bowl')createNativeSpriteBowl(world).construct(actor);
  if(d.kind==='seed')createNativeSpriteSeed(world).construct(actor);
  if(d.kind==='wcan')createNativeSpriteWateringCan(world).construct(actor);
  if(d.kind==='tbox')createNativeSpriteTreatBox(world).construct(actor);
  if(d.kind==='treat')createNativeSpriteTreatBox(world).constructTreat(actor);
  if(d.kind==='food')createNativeSpriteFood(world).construct(actor);
  if(d.kind==='crumb')createNativeSpriteFood(world).constructCrumb(actor);
  if(d.kind==='hotc')createNativeSpriteHotC(world).construct(actor);
  if(d.kind==='spra')createNativeSpriteSpray(world).construct(actor);
  if(d.kind==='mist')createNativeSpriteSpray(world).constructMist(actor);
  if(d.kind==='snkb'){s.field3c68=Object.freeze({module,rva:d.iface[0]});s.field3c6c=-1;}
  if(d.kind==='glmp'){s.field3c68=-1;s.flag3c6c=0;}
  if(d.kind==='balloon')createNativeBalloon(world).constructTail(actor);
  if(d.kind==='stol'){for(const o of[0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.flag365d=1;s.flag366a=1;s.field366c=5;s.field3c68=null;s.field3c6c=null;s.flag3c70=0;}
  if(d.kind==='chest')s.field3c68=-1;
  if(d.kind==='bask')for(const o of[0x3c68,0x3c6c,0x3c70,0x3c74])s['field'+o.toString(16)]=0;
  if(d.kind==='clock'){s.field366c=5;s.flag3669=0;for(const offset of [0x3c68,0x3c6c,0x3c70,0x3c74])s[`field${offset.toString(16)}`]=0;}
  if(d.kind==='bfly'){publish([tables.root,tables.host,tables.member,tables.head]);createNativeSpriteFlowers(world).constructButterfly(actor);}
  if(d.kind==='balloon'){const vb=s.field130;s.field0=tables.root;s.field3430.field0=tables.host;s.field364c.field0=tables.member;nativeBalloonInterface(actor).field0=nativeBalloonInterfaceTable(module);s['field'+(vb.field4+0x130).toString(16)].field0=tables.head;}else publish([tables.root,tables.host,tables.member,tables.head]);if(module.container==='Toyz/Flowers.toy'&&d.kind==='bowl')createNativeSpriteFlowers(world).constructFlower(actor);if(d.kind==='snkb'){s.field3c68=Object.freeze({module,rva:d.iface[1]});for(const o of[0x3669,0x365d,0x366a,0x3667])s['flag'+o.toString(16)]=1;for(const o of[0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.field366c=5;}if(d.kind==='glmp'){for(const o of[0x3669,0x365d,0x365c,0x365e,0x3660,0x366a,0x3667])s['flag'+o.toString(16)]=1;s.field366c=5;}if(d.kind==='chest'){for(const o of[0x3669,0x366a,0x3667])s['flag'+o.toString(16)]=1;for(const o of[0x365d,0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.field3c6c=-10000;s.field3c70=-10000;}if(d.kind==='hotc')nativeSpriteHotCDrinkable(actor).field0=tables.drink;
  if(d.kind==='wwfind')createNativeWildWestFinds(world).tail(actor);if(d.kind==='tumbleweed')createNativeTumbleweed(world).tail(actor);if(d.kind==='tortoise')createNativeDesertTortoise(world).tail(actor);
  if(d.kind==='cannon'){s.field3c68=4;s.field3c6c=0;for(const o of[0x3669,0x365d,0x365c,0x365e,0x3660,0x3667])s['flag'+o.toString(16)]=0;s.flag366a=1;}
  if(d.kind==='confetti'){s.field3c68=nativeConfettiBallTables(module).fodder;for(const o of[0x3c70,0x3c74,0x3c78,0x3c80,0x3c84,0x3c88,0x3c8c])s['field'+o.toString(16)]=0;s.field3c7c=null;for(const o of[0x365c,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.flag365d=s.flag366a=s.flag3667=1;s.field366c=5;}
  if(d.kind==='sled'){for(const o of[0x365c,0x365d,0x365e,0x3660])s['flag'+o.toString(16)]=0;s.field3c98=-1;s.flag3c9c=1;s.flag3c9d=0;}
  if(d.kind==='coal')createNativeCoal(world).tail(actor);if(d.kind==='coalbag')createNativeCoalBag(world).tail(actor);
  if(d.kind==='seed'&&module.container==='Toyz/Carrot Seeds.toy')createNativeCarrotSeed(world).tail(actor);
  if(d.kind==='clock'){const bytes=heap.bytes(raw),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(const offset of [0x3c78,0x3c7a,0x3c7c])data.setUint16(offset,0,true);s.field3c80=0;s.field3c98=0;bytes[0x3c94]=1;if(module.container==='Toyz/Bird Feeder.toy'){s.field3c9c=null;s.field3ca0=null;}}return actor;
 }
 return{construct,constructBase};
}
