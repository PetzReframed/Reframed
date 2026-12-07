import {nativeSavedToyReadIdentity} from './native-saved-toy-read-identity.js';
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
import {createNativeBugBarn} from './native-bug-barn.js';
import {createNativeCatnipPlant,isNativeCatnipPlantTable} from './native-catnip-plant.js';
import {createNativeMedicineBottle,NATIVE_MEDICINE_BOTTLE_SLOTS} from './native-medicine-bottle.js';
import {createNativeXmasTree,NATIVE_XMAS_TREE_SLOTS} from './native-xmas-tree.js';
import {createNativeXmasBox,NATIVE_XMAS_BOX_SLOTS} from './native-xmas-box.js';
import {createNativeXmasDecoration,NATIVE_XMAS_DECORATION_SLOTS} from './native-xmas-decoration.js';
import {createNativeLegacyDogbed,NATIVE_DOGBED_SLOTS} from './native-legacy-dogbed.js';
import {createNativeLegacySkateboard,NATIVE_SKATEBOARD_SLOTS} from './native-legacy-skateboard.js';
import {createNativeSpriteCarpet} from './native-sprite-carpet.js';
import {createNativeLegacyEasterBasket} from './native-legacy-easter-basket.js';
import {createNativeLegacyEasterEgg} from './native-legacy-easter-egg.js';
import {createNativeSimpleClock,isNativeSimpleClockTable} from './native-simple-clock.js';
import {createNativePropellerPlane} from './native-propeller-plane.js';
import {createNativeRedToyCar} from './native-red-toy-car.js';
import {createNativeLegacyMenorah} from './native-legacy-menorah.js';
import {createNativeWildWestFinds} from './native-wild-west-finds.js';
import {createNativeTumbleweed} from './native-tumbleweed.js';
import {createNativeDesertTortoise} from './native-desert-tortoise.js';
import {createNativeBirdFeeder,isNativeBirdFeederTable,NATIVE_BIRD_FEEDER_SLOTS} from './native-bird-feeder.js';
import {createNativeBalloon,NATIVE_BALLOON_SLOTS} from './native-balloon.js';
import {createNativeCircusCannon,NATIVE_CIRCUS_CANNON_SLOTS} from './native-circus-cannon.js';
import {createNativeConfettiBall,NATIVE_CONFETTI_BALL_SLOTS} from './native-confetti-ball.js';
import {createNativeSpriteStool,NATIVE_STOOL_SLOTS} from './native-sprite-stool.js';
import {createNativeSled} from './native-sled.js';
import {createNativeCoal} from './native-coal.js';
import {createNativeCoalBag,NATIVE_COAL_BAG_SLOTS} from './native-coal-bag.js';
import {createNativeTreasureChest,NATIVE_TREASURE_CHEST_SLOTS} from './native-treasure-chest.js';
import {createNativeSalonToys,nativeSalonToyKind} from './native-salon-toys.js';
import {createNativeHeapRecordViews,nativeActorRecordViews} from './native-actor-storage.js';
import {createNativeGarmentSprite,isNativeGarmentSlot} from './native-garment-sprite.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeSpriteBoundary} from './native-sprite-boundary.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {createNativeSpriteTreatBox,isNativeTreatBoxModuleSlot} from './native-sprite-treat-box.js';
import {createNativeSpriteFood} from './native-sprite-food.js';
import {createNativeSpriteHotC} from './native-sprite-hotc.js';
import {createNativeSpriteSpray} from './native-sprite-spray.js';
import {createNativeYellowCatDancer} from './native-yellow-cat-dancer.js';
import {createNativeMusicBox} from './native-music-box.js';
import {createNativeToySnakeBasket} from './native-toy-snake-basket.js';
import {createNativeFlute} from './native-flute.js';
import {createNativeToyGenieLamp} from './native-toy-genie-lamp.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeSpriteShel} from './native-sprite-shel.js';
import {createNativeSpriteSeed} from './native-sprite-seed.js';
import {createNativeCarrotSeed,isNativeCarrotSeedTable} from './native-carrot-seed.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeSpriteWateringCan} from './native-sprite-watering-can.js';
import {createNativeSpriteFlowers,isNativeFlowersTable} from './native-sprite-flowers.js';
import {createNativeToyNightLight,isNativeNightLightTable} from './native-toy-night-light.js';
import {createNativeSurprise,nativeSurpriseKind,NATIVE_SURPRISE_SLOTS} from './native-surprise.js';
// Original Blue Tasselled Pillow writes red (2); its PILL_S1 art is blue (5).
// Correct first-fill color only; restored/custom adjectives remain untouched.
const PILLOW_COLORS=Object.freeze({'Toyz/White Pillow.toy':0,'Toyz/Blue Pillow.toy':5,'Toyz/Blue Tasselled Pillow.toy':5,'Toyz/Red Pillow.toy':2,'Toyz/Red Round Pillow.toy':2,'Toyz/Satin Pillow.toy':5});
export function createNativeFamilyRoomToyInitialization(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Family Room toy initialization requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Family Room toy initialization requires synchronous ${name}.`);return r;};
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeFamilyRoomToyVirtual!==undefined)return call('invokeNativeFamilyRoomToyVirtual',actor,table,slot,...args);
  if(isNativeGarmentSlot(table,slot))return createNativeGarmentSprite(world).invoke(actor,table,slot,...args); //Sprite_Clot_Flat InitToy 496e40 and its module's +2e4
  const kind=nativeFamilyRoomToyKind(table),s=actor.execution;
  if(kind){
   const xmasDispatch=createNativeToyUpdateVirtuals(world);
   if(kind==='xmastree'&&NATIVE_XMAS_TREE_SLOTS.includes(slot))return createNativeXmasTree(world,xmasDispatch).invoke(actor,table,slot,...args);
   if(kind==='xmasbox'&&NATIVE_XMAS_BOX_SLOTS.includes(slot))return createNativeXmasBox(world,xmasDispatch).invoke(actor,table,slot,...args);
   if((kind==='xmasornament'||kind==='xmaslight')&&NATIVE_XMAS_DECORATION_SLOTS.includes(slot))return createNativeXmasDecoration(world,xmasDispatch).invoke(actor,table,slot,...args);
   if(isNativeBirdFeederTable(table)&&NATIVE_BIRD_FEEDER_SLOTS.includes(slot))return createNativeBirdFeeder(world,invoke).invokeFeeder(actor,table,slot,...args);
   if(kind==='coalbag'&&NATIVE_COAL_BAG_SLOTS.includes(slot))return createNativeCoalBag(world).invoke(actor,table,slot,...args);
   if(kind==='coal'&&slot===0x2e0)return createNativeCoal(world).resources(actor);
   if(['plane','wwfind','flute','tumbleweed','tortoise'].includes(kind)&&slot===0x2b8)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
   if(kind==='coal'&&[0x34,0x38,0x4c,0x17c].includes(slot))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
   if(slot===4)return createNativeAdoptionStarterToyInitialization(world).download(actor,...args);
   if(slot===0x2d8)return createNativeAdoptionStarterToyInitialization(world).initialize(actor,...args);
   if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
   if(nativeSurpriseKind(table)&&[0x2e0,0x2e4,0x2e8,0x1ac].includes(slot)){if(NATIVE_SURPRISE_SLOTS[kind].includes(slot))return createNativeSurprise(world,createNativeToyUpdateVirtuals(world)).invoke(actor,table,slot,...args);if(slot===0x2e0)return createNativeToyResourceInitialization(world).initialize(actor);return;} //Surprise: present 4eb900 resources; children keep ToySprite's empty 2e8/FixRects 4098f0/4ad580
   if(isNativeCarrotSeedTable(table)&&[0x34,0x38,0x2f0].includes(slot))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //inherited draw-point and Seed SetLive methods
   if(kind==='seed'&&slot===0x2f0)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //restored Sprite_Seed SetLive4a24c0
   if(isNativeCarrotSeedTable(table)&&slot===0x2fc)return createNativeCarrotSeed(world,invoke).restored(actor);
   if(slot===0x190){s[`field${(0x3ac4+Math.imul(args[0]|0,4)).toString(16)}`]=args[1]|0;return;}
   if(isNativeTreatBoxModuleSlot(table,slot))return createNativeSpriteTreatBox(world).invoke(actor,table,slot,...args); //Bacon box module100015f0
   if(isNativeLegacySnowGlobeTable(table)&&NATIVE_LEGACY_SNOW_GLOBE_SLOTS.includes(slot))return createNativeLegacySnowGlobe(world,invoke).invoke(actor,table,slot,...args);
   if(isNativeLegacyFeederTable(table)&&NATIVE_LEGACY_FEEDER_SLOTS.includes(slot))return createNativeLegacyFeeder(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='vase'&&NATIVE_MARBLE_VASE_SLOTS.includes(slot))return createNativeMarbleVase(world).invoke(actor,slot,...args);
   if(kind==='jackolantern'&&NATIVE_JACK_O_LANTERN_SLOTS.includes(slot))return createNativeJackOLantern(world).invoke(actor,table,slot,...args);
   if(kind==='fleacircus'&&slot===0x2e4)return createNativeFleaCircus(world).properties(actor,...args);
   if((kind==='paintcan'||kind==='paintbrush')&&NATIVE_PAINT_SLOTS[kind==='paintcan'?'can':'brush'].includes(slot))return createNativePaintModule(world).invoke(actor,table,slot,...args);
   if(kind==='fishfood'&&NATIVE_FISH_FOOD_SLOTS.includes(slot))return createNativeFishFood(world).invoke(actor,table,slot,...args);
   if(kind==='goldfishbowl'&&NATIVE_GOLDFISH_BOWL_SLOTS.includes(slot))return createNativeGoldfishBowl(world).invoke(actor,table,slot,...args);
   if(kind==='goldfish'&&NATIVE_GOLDFISH_SLOTS.includes(slot))return createNativeGoldfish(world).invoke(actor,table,slot,...args);
   if(kind==='medicine'&&NATIVE_MEDICINE_BOTTLE_SLOTS.includes(slot))return createNativeMedicineBottle(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='dogbed'&&NATIVE_DOGBED_SLOTS.includes(slot))return createNativeLegacyDogbed(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='skateboard'&&NATIVE_SKATEBOARD_SLOTS.includes(slot))return createNativeLegacySkateboard(world,invoke).invoke(actor,table,slot,...args); //P4 +2e4/+2e8 resources 12b0, properties 14c0
   if(kind==='vacuum'&&NATIVE_LEGACY_VACUUM_SLOTS.includes(slot))return createNativeLegacyVacuum(world,invoke).invoke(actor,table,slot,...args); //Vacuum P4 +1b0/+2e8 FixRects 14a0, properties 17b0
   if(kind==='balloon'&&NATIVE_BALLOON_SLOTS.includes(slot))return createNativeBalloon(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='cannon'&&NATIVE_CIRCUS_CANNON_SLOTS.includes(slot))return createNativeCircusCannon(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='confetti'&&NATIVE_CONFETTI_BALL_SLOTS.includes(slot))return createNativeConfettiBall(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='stol'&&NATIVE_STOOL_SLOTS.includes(slot))return createNativeSpriteStool(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='chest'&&NATIVE_TREASURE_CHEST_SLOTS.includes(slot))return createNativeTreasureChest(world,slot===0x1ac?undefined:invoke).invoke(actor,table,slot,...args);
   if(slot===0x2e0&&kind==='tumbleweed')return createNativeTumbleweed(world,invoke).resources(actor,table.module);
   if(slot===0x2e0&&kind==='easteregg')return createNativeLegacyEasterEgg(world).resources(actor,table.module);
   if(slot===0x2e0&&kind==='plane')return createNativePropellerPlane(world,invoke).resources(actor,table.module);
   if(slot===0x2e0&&kind==='tortoise')return createNativeDesertTortoise(world,invoke).resources(actor,table.module);
   if(slot===0x2e0&&kind==='treat')return createNativeSpriteTreatBox(world).treatResources(actor); //module10001110
   if(slot===0x2e0&&kind==='crumb')return createNativeSpriteFood(world).crumbResources(actor); //Cheese module10001110
   if(slot===0x2e0&&kind==='mist')return createNativeSpriteSpray(world).mistResources(actor); //Water Spray Bottle module10001110
   if(slot===0x2e0&&kind==='ppom')return createNativeYellowCatDancer(world).pomResources(actor); //Yellow Cat Dancer module10001110
   if(slot===0x2e0&&kind==='seed')return createNativeSpriteSeed(world).resources(actor); //Daisy/Tulip Seeds module 10001110
   if(slot===0x2e0&&kind==='bfly')return createNativeSpriteFlowers(world).butterflyResources(actor); //Flowers module 10001440
   if(slot===0x2e0){const api=createNativeToyResourceInitialization(world);return kind==='pillow'||table.module.container==='Toyz/Nest Bed.toy'||isNativeNightLightTable(table)?api.pillow(actor,table):api.initialize(actor);} //Nest Bed 10001110 shares the pillow modules' filmstrip tables; the night lights' 100012e0 use their own
   if(kind==='musicbox'&&(slot===0x2e4||slot===0x1ac))return createNativeMusicBox(world,invoke).invoke(actor,table,slot,...args); //Music Box 1410, 2130
   if(slot===0x2e4)return properties(actor,table,...args);
   if(kind==='easterbasket'&&slot===0x2e8)return createNativeLegacyEasterBasket(world).hostStuff(actor);
   if(kind==='easteregg'&&slot===0x2e8)return createNativeLegacyEasterEgg(world).hostStuff(actor);
   if(kind==='easterbasket'&&slot===0x1ac)return createNativeLegacyEasterBasket(world).fixRects(actor,...args);
   if((slot===0x2e8||slot===0x1ac)&&kind==='bask')return createNativeSpriteBask(world,invoke).invoke(actor,table,slot,...args); //4933e0, 493730
   if(slot===0x2e8&&kind==='spra')return createNativeSpriteSpray(world).hostStuff(actor); //4a3a30
   if(slot===0x2e8&&kind==='danc')return createNativeYellowCatDancer(world).hostStuff(actor); //499320
   if(slot===0x2e8)return kind==='tbox'?createNativeSpriteTreatBox(world).hostStuff(actor):undefined; //4a28b0
   if(slot===0x1ac&&kind==='tbox')return createNativeSpriteTreatBox(world).fixRects(actor,...args); //4a4d50 or the module's height variant
   if(slot===0x1ac&&isNativeNightLightTable(table))return createNativeToyNightLight(world,invoke).fixRects(actor,...args); //Cat/Paw Night Light 10001b40
   if(slot===0x1ac)return kind==='clock'?clockGeometry(actor,...args):kind==='post'?postGeometry(actor):undefined;
   if(slot===0x238)return s.flag3bcc;
   if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
   if(slot===0x21c&&kind==='vacuum')return s.field3c38; //GetGrabbing420960, read by Vacuum properties 17b0 after its adjectives
   if(slot===0x28){const heap=nativeRuntimeMemoryFor(actor);return nativeActorRecordViews(heap,actor).record(0x140,16);}
  }
  return call('invokeUnknownNativeFamilyRoomToyVirtual',actor,table,slot,...args);
 }
 function properties(actor,table,first,host){
  if(isNativeSimpleClockTable(table))return createNativeSimpleClock(world,invoke).properties(actor,first,host,table);
  const kind=nativeFamilyRoomToyKind(table);if(!kind)throw Error('Native Family Room toy properties require canonical module table.');const s=actor.execution;
  if(isNativeLegacySnowGlobeTable(table))return createNativeLegacySnowGlobe(world,invoke).properties(actor,first);
  if(isNativeLegacyFeederTable(table))return createNativeLegacyFeeder(world,invoke).properties(actor,first);
  if(isNativeCatnipPlantTable(table))return createNativeCatnipPlant(world,invoke).properties(actor,first);
  if(kind==='bugbarn'||kind==='legacyroach')return createNativeBugBarn(world,invoke).properties(actor,first,table.module);
  if(kind==='medicine')return createNativeMedicineBottle(world,invoke).properties(actor,first);
  if(kind==='dogbed')return createNativeLegacyDogbed(world,invoke).properties(actor,first,table.module);
  if(kind==='skateboard')return createNativeLegacySkateboard(world,invoke).properties(actor,first,table.module);
  if(kind==='vacuum')return createNativeLegacyVacuum(world,invoke).properties(actor,first);
  if(kind==='carpet')return createNativeSpriteCarpet(world,invoke).properties(actor,first,host);
  if(kind==='plane')return createNativePropellerPlane(world,invoke).properties(actor,first);
  if(kind==='redcar')return createNativeRedToyCar(world,invoke).properties(actor,first); //Red Toy Car InitToyExtraCode 100014e0
  if(kind==='easterbasket')return createNativeLegacyEasterBasket(world,invoke).properties(actor,first,table.module);
  if(kind==='easteregg')return createNativeLegacyEasterEgg(world,invoke).properties(actor,first,table.module);
  if(kind==='menorah')return createNativeLegacyMenorah(world,invoke).properties(actor,first,table.module);
  if(kind==='wwfind')return createNativeWildWestFinds(world,invoke).properties(actor,first,table.module);
  if(kind==='tumbleweed')return createNativeTumbleweed(world,invoke).properties(actor,first);
  if(kind==='tortoise')return createNativeDesertTortoise(world,invoke).properties(actor,first);
  if(kind==='stol')return createNativeSpriteStool(world,invoke).properties(actor,first);
  if(kind==='sled')return createNativeSled(world,invoke).properties(actor,first,table.module);
  if(kind==='coal')return createNativeCoal(world,invoke).properties(actor,first);
  if(kind==='coalbag')return createNativeCoalBag(world,invoke).properties(actor,first);
  if(nativeSalonToyKind(table))return createNativeSalonToys(world,invoke).properties(actor,table,first);
  if(kind==='chest')return createNativeTreasureChest(world,invoke).properties(actor,first);
  if(kind==='snkb')return createNativeToySnakeBasket(world).properties(actor,first,(index,value)=>invoke(actor,s.field0,0x190,index,value)); //Snake Basket 10001300
  if(kind==='flute')return createNativeFlute(world,invoke).properties(actor,first); //Flute 100012d0
  if(kind==='shel')return createNativeSpriteShel(world).properties(actor,first,(index,value)=>invoke(actor,s.field0,0x190,index,value)); //gem module 10001110
  if(kind==='bask')return createNativeSpriteBask(world).properties(actor,first,(index,value)=>invoke(actor,s.field0,0x190,index,value)); //Nest Bed 100012e0
  if(kind==='glmp')return createNativeToyGenieLamp(world).properties(actor,first,(index,value)=>invoke(actor,s.field0,0x190,index,value)); //Genie Lamp 100012e0
  if(isNativeFlowersTable(table))return createNativeSpriteFlowers(world).flowerAdjectives(actor,first); //Flowers 10002670
  if(kind==='bowl')return createNativeSpriteBowl(world).adjectives(actor,table,first);
  if(isNativeCarrotSeedTable(table))return createNativeCarrotSeed(world,invoke).properties(actor,first,host);
  if(kind==='seed')return createNativeSpriteSeed(world,invoke).adjectives(actor,first,host,table); //module 10001240, then 4a1f00
  if(kind==='wcan')return createNativeSpriteWateringCan(world).adjectives(actor,first); //module 10001110
  if(kind==='bfly')return createNativeSpriteFlowers(world).butterflyAdjectives(actor,first); //module 10001530
  if(kind==='tbox')return createNativeSpriteTreatBox(world).adjectives(actor,first);
  if(kind==='treat')return createNativeSpriteTreatBox(world).treatAdjectives(actor,first);
  if(kind==='food')return createNativeSpriteFood(world).adjectives(actor,first);
  if(kind==='crumb')return createNativeSpriteFood(world).crumbAdjectives(actor,first);
  if(kind==='hotc')return createNativeSpriteHotC(world).adjectives(actor,first);
  if(kind==='spra')return createNativeSpriteSpray(world).adjectives(actor,first);
  if(kind==='mist')return createNativeSpriteSpray(world).mistAdjectives(actor,first);
  if(kind==='danc')return createNativeYellowCatDancer(world,invoke).properties(actor,first); //module 10001380
  if(kind==='ppom')return createNativeYellowCatDancer(world,invoke).pomProperties(actor,first); //module 100011f0
  if((Number(first)&255)!==0){
   const fixed=kind==='brush'?[[2,6],[6,5],[7,12]]:kind==='clock'?[[2,8],[6,9],[7,12],[8,100]]:kind==='post'?[[2,23],[6,table.module.container==='Toyz/Burlap Scratching Post.toy'?9:0],[7,table.module.container==='Toyz/Burlap Scratching Post.toy'?12:10],[8,100]]:[[2,22],[6,PILLOW_COLORS[table.module.container]??0],[7,10],[8,100]];
   for(const [index,value]of fixed)invoke(actor,s.field0,0x190,index,value);
   const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Family Room toy properties require rand.');
   const draws=kind==='brush'?[[8,40,11],[9,55,11],[10,table.module.container==='Toyz/Wood Cat Brush.toy'?28:29,5],[19,15,11],[23,15,11],[24,15,11],[26,15,11],[29,90,11],[31,90,11]]:kind==='clock'?[[9,90,11],[10,28,5],[26,15,11]]:kind==='post'?[[9,90,11],[10,28,5],[19,35,11],[23,15,11],[24,55,11],[26,10,11]]:[[9,35,11],[10,30,5],[19,75,11],[23,90,11],[24,15,11],[26,15,11]];
   for(const [index,base,modulus]of draws){const captured=s.field0,value=random.call(world);if(!Number.isInteger(value)||value<0||value>32767)throw Error('Native Family Room toy properties require MSVCRT rand.');invoke(actor,captured,0x190,index,base+((value>>2)%modulus));}
  }
  // Original posts leave sharpenability unset. Pair this correction with the
  // owned approach boundary below; otherwise Plan78 immediately aborts.
  if(kind==='post'&&s.field3b50===-1)invoke(actor,s.field0,0x190,35,100);
  if(kind==='clock'){
   const heap=nativeRuntimeMemoryFor(actor),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),frames=createNativeFilmstripFrames(world),findCallback=world.findNativeClockFrame,find=findCallback===undefined?(strip,name)=>frames.find(strip,name):(strip,name)=>{const result=findCallback.call(world,strip,name);if(result?.then)throw Error('Native Clock requires synchronous frame lookup.');return result;};
   if(isNativeNightLightTable(table)){data.setUint16(0x3c78,find(s.field3c24,'HangingA'),true);return clockProperties(actor,first,host);} //night light InitToy 100014f0: only "HangingA", then 495e90
   const firstIndex=find(s.field3c24,'HangingA'),secondStrip=s.field3c24;data.setUint16(0x3c78,firstIndex,true);const secondIndex=find(secondStrip,'TimeA'),captured=s.field3c24;data.setUint16(0x3c7a,secondIndex,true);const index=find(captured,'TimeA');s.field3c80=world.countNativeClockFrames===undefined?frames.count(captured,index):call('countNativeClockFrames',captured,index);
   return clockProperties(actor,first,host);
  }
 }
 // Original-game correction, not a recovered Post method. Plan78 needs a
 // Ledge to choose an approach side. Use the Case's one-pixel top edge and
 // flags, without registering a new walkable surface in the Area. Alpo owns
 // +3678 and destroys it; FixRects refreshes the same owner after movement.
 function postGeometry(actor){
  const s=actor.execution,boundaries=createNativeSpriteBoundary(world),rect={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:(s.field144+1)|0};
  if(s.field3678!==null&&s.field3678!==0){boundaries.setRectangle(s.field3678,rect);return;}
  const raw=call('allocateNativePetConstruction',48);
  if(raw===null||raw===0){const error=call('getRawMemoryErrorState');error.parameter='48';error.code=1;call('reportRawMemoryDiagnostic',0x63ac58,0x640a98,0x16f,1);throw Object.assign(Error('Native Post boundary allocation failed.'),{nativeCode:error.code});}
  try{boundaries.replace(actor,boundaries.construct(raw,rect,0,1));}
  catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}
 }
 function clockGeometry(actor,force){
  const s=actor.execution;if(!(Number(invoke(actor,s.field0,0x238))&255)&&!(Number(force)&255))return;
  const heap=nativeRuntimeMemoryFor(actor),input=call('getNativeClockGeometryStackBytes',actor,20);if(!(input instanceof Uint8Array)||input.length!==20)throw Error('Native Clock geometry requires20 automatic bytes.');const raw=heap.registerStackStorage(input),rect=createNativeHeapRecordViews(heap,raw).record(4,16),frames=createNativeFilmstripFrames(world),rectangle=(film,index)=>world.getNativeClockRectangle===undefined?frames.rectangle(film,rect,index):call('getNativeClockRectangle',film,rect,index);
  try{
   invoke(actor,s.field0,0x23c,0);const limit=world.findNativeClockFrame===undefined?frames.find(s.field3c24,'HangingA'):call('findNativeClockFrame',s.field3c24,'HangingA'),film=s.field3c24,current=film.field112;
   const index=((current<<16>>16)<(limit<<16>>16)?current:limit)&65535,origin=rectangle(film,index),table=s.field0,left=origin.field0,top=origin.field4,bounds=invoke(actor,table,0x28),dx=(bounds.field0-left)|0,dy=(bounds.field4-top)|0,clock=rectangle(s.field3c24,(index+14)&65535);
   s.field3c68=clock.field0;s.field3c70=clock.field8;s.field3c6c=clock.field4;s.field3c74=clock.fieldc;
   const l=s.field3c68,t=s.field3c6c,r=s.field3c70,b=s.field3c74;s.field3c68=(l+dx)|0;s.field3c6c=(t+dy)|0;s.field3c70=(r+dx)|0;s.field3c74=(b+dy)|0;heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function clockProperties(actor,_first,_host){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),input=call('getNativeClockPropertyStackBytes',actor,256);if(!(input instanceof Uint8Array)||input.length!==256)throw Error('Native Clock properties require256 automatic bytes.');const stack=heap.registerStackStorage(input),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let end=0x3696;while(end<bytes.length&&bytes[end]!==0)end++;if(end===bytes.length)throw Error('Native Clock properties require terminated name.');const saved=nativeSavedToyReadIdentity(actor),name=(saved?.name??String.fromCharCode(...bytes.subarray(0x3696,end)))+` ${saved?.id??data.getInt16(0x3694,true)}'s Physical`;if(name.length>=256)throw Error('Native Clock properties require reached sprintf storage.');const text=heap.bytes(stack);for(let i=0;i<name.length;i++)text[i]=name.charCodeAt(i);text[name.length]=0;
  try{createNativeOptionStorage(world).read(world.global6658d0,text,bytes.subarray(0x3669,0x366a),1,3,0);if(bytes[0x3669]===0){createNativeFilmstripPlayback(world).selectNamed(s.field3c24,'HangingA');s.field3b6c=-50000;s.flag3b78=1;}heap.releaseStackStorage(stack);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return{invoke,properties,clockProperties,clockGeometry};
}
