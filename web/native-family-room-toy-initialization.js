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
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {nativeFamilyRoomToyKind} from './native-family-room-toy-construction.js';
import {createNativeAdoptionStarterToyInitialization} from './native-adoption-starter-toy-initialization.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {createNativeAlpoInitialization} from './native-alpo-initialization.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
import {createNativeOptionStorage} from './native-option-storage.js';
import {createNativeSpriteBowl} from './native-sprite-bowl.js';
import {createNativeSpriteTreatBox,isNativeTreatBoxModuleSlot} from './native-sprite-treat-box.js';
import {createNativeSpriteFood} from './native-sprite-food.js';
import {createNativeSpriteHotC} from './native-sprite-hotc.js';
import {createNativeSpriteSpray} from './native-sprite-spray.js';
import {createNativeMusicBox} from './native-music-box.js';
import {createNativeToySnakeBasket} from './native-toy-snake-basket.js';
import {createNativeToyGenieLamp} from './native-toy-genie-lamp.js';
import {createNativeSpriteBask} from './native-sprite-bask.js';
import {createNativeSpriteShel} from './native-sprite-shel.js';
import {createNativeSpriteSeed} from './native-sprite-seed.js';
import {createNativeCarrotSeed,isNativeCarrotSeedTable} from './native-carrot-seed.js';
import {createNativeToyUpdateVirtuals} from './native-toy-update-virtuals.js';
import {createNativeSpriteWateringCan} from './native-sprite-watering-can.js';
import {createNativeSpriteFlowers,isNativeFlowersTable} from './native-sprite-flowers.js';
import {createNativeToyNightLight,isNativeNightLightTable} from './native-toy-night-light.js';
const PILLOW_COLORS=Object.freeze({'Toyz/White Pillow.toy':0,'Toyz/Blue Pillow.toy':5,'Toyz/Blue Tasselled Pillow.toy':2,'Toyz/Red Pillow.toy':2,'Toyz/Red Round Pillow.toy':2,'Toyz/Satin Pillow.toy':5});
export function createNativeFamilyRoomToyInitialization(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native Family Room toy initialization requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native Family Room toy initialization requires synchronous ${name}.`);return r;};
 function invoke(actor,table,slot,...args){
  if(world.invokeNativeFamilyRoomToyVirtual!==undefined)return call('invokeNativeFamilyRoomToyVirtual',actor,table,slot,...args);
  if(isNativeGarmentSlot(table,slot))return createNativeGarmentSprite(world).invoke(actor,table,slot,...args); //Sprite_Clot_Flat InitToy 496e40 and its module's +2e4
  const kind=nativeFamilyRoomToyKind(table),s=actor.execution;
  if(kind){
   if(isNativeBirdFeederTable(table)&&NATIVE_BIRD_FEEDER_SLOTS.includes(slot))return createNativeBirdFeeder(world,invoke).invokeFeeder(actor,table,slot,...args);
   if(kind==='coalbag'&&NATIVE_COAL_BAG_SLOTS.includes(slot))return createNativeCoalBag(world).invoke(actor,table,slot,...args);
   if(kind==='coal'&&slot===0x2e0)return createNativeCoal(world).resources(actor);
   if(['wwfind','tumbleweed','tortoise'].includes(kind)&&slot===0x2b8)return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
   if(kind==='coal'&&[0x34,0x38,0x17c].includes(slot))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args);
   if(slot===4)return createNativeAdoptionStarterToyInitialization(world).download(actor,...args);
   if(slot===0x2d8)return createNativeAdoptionStarterToyInitialization(world).initialize(actor,...args);
   if(slot===0x1f4)return createNativeAlpoInitialization(actor,world).initAlpoSprite(...args);
   if(isNativeCarrotSeedTable(table)&&[0x34,0x38,0x2f0].includes(slot))return createNativeToyUpdateVirtuals(world)(actor,table,slot,...args); //inherited draw-point and Seed SetLive methods
   if(isNativeCarrotSeedTable(table)&&slot===0x2fc)return createNativeCarrotSeed(world,invoke).restored(actor);
   if(slot===0x190){s[`field${(0x3ac4+Math.imul(args[0]|0,4)).toString(16)}`]=args[1]|0;return;}
   if(isNativeTreatBoxModuleSlot(table,slot))return createNativeSpriteTreatBox(world).invoke(actor,table,slot,...args); //Bacon box module100015f0
   if(kind==='balloon'&&NATIVE_BALLOON_SLOTS.includes(slot))return createNativeBalloon(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='cannon'&&NATIVE_CIRCUS_CANNON_SLOTS.includes(slot))return createNativeCircusCannon(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='confetti'&&NATIVE_CONFETTI_BALL_SLOTS.includes(slot))return createNativeConfettiBall(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='stol'&&NATIVE_STOOL_SLOTS.includes(slot))return createNativeSpriteStool(world,invoke).invoke(actor,table,slot,...args);
   if(kind==='chest'&&NATIVE_TREASURE_CHEST_SLOTS.includes(slot))return createNativeTreasureChest(world,slot===0x1ac?undefined:invoke).invoke(actor,table,slot,...args);
   if(slot===0x2e0&&kind==='tumbleweed')return createNativeTumbleweed(world,invoke).resources(actor,table.module);
   if(slot===0x2e0&&kind==='tortoise')return createNativeDesertTortoise(world,invoke).resources(actor,table.module);
   if(slot===0x2e0&&kind==='treat')return createNativeSpriteTreatBox(world).treatResources(actor); //module10001110
   if(slot===0x2e0&&kind==='crumb')return createNativeSpriteFood(world).crumbResources(actor); //Cheese module10001110
   if(slot===0x2e0&&kind==='mist')return createNativeSpriteSpray(world).mistResources(actor); //Water Spray Bottle module10001110
   if(slot===0x2e0&&kind==='seed')return createNativeSpriteSeed(world).resources(actor); //Daisy/Tulip Seeds module 10001110
   if(slot===0x2e0&&kind==='bfly')return createNativeSpriteFlowers(world).butterflyResources(actor); //Flowers module 10001440
   if(slot===0x2e0){const api=createNativeToyResourceInitialization(world);return kind==='pillow'||kind==='bask'||isNativeNightLightTable(table)?api.pillow(actor,table):api.initialize(actor);} //Nest Bed 10001110 shares the pillow modules' filmstrip tables; the night lights' 100012e0 use their own
   if(kind==='musicbox'&&(slot===0x2e4||slot===0x1ac))return createNativeMusicBox(world,invoke).invoke(actor,table,slot,...args); //Music Box 1410, 2130
   if(slot===0x2e4)return properties(actor,table,...args);
   if((slot===0x2e8||slot===0x1ac)&&kind==='bask')return createNativeSpriteBask(world,invoke).invoke(actor,table,slot,...args); //4933e0, 493730
   if(slot===0x2e8&&kind==='spra')return createNativeSpriteSpray(world).hostStuff(actor); //4a3a30
   if(slot===0x2e8)return kind==='tbox'?createNativeSpriteTreatBox(world).hostStuff(actor):undefined; //4a28b0
   if(slot===0x1ac&&kind==='tbox')return createNativeSpriteTreatBox(world).fixRects(actor,...args); //4a4d50 or the module's height variant
   if(slot===0x1ac&&isNativeNightLightTable(table))return createNativeToyNightLight(world,invoke).fixRects(actor,...args); //Cat/Paw Night Light 10001b40
   if(slot===0x1ac)return kind==='clock'?clockGeometry(actor,...args):undefined;
   if(slot===0x238)return s.flag3bcc;
   if(slot===0x23c){s.flag3bcc=Number(args[0])&255;return;}
   if(slot===0x28){const heap=nativeRuntimeMemoryFor(actor);return nativeActorRecordViews(heap,actor).record(0x140,16);}
  }
  return call('invokeUnknownNativeFamilyRoomToyVirtual',actor,table,slot,...args);
 }
 function properties(actor,table,first,host){
  const kind=nativeFamilyRoomToyKind(table);if(!kind)throw Error('Native Family Room toy properties require canonical module table.');const s=actor.execution;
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
  if(kind==='shel')return createNativeSpriteShel(world).properties(actor,first,(index,value)=>invoke(actor,s.field0,0x190,index,value)); //gem module 10001110
  if(kind==='bask')return createNativeSpriteBask(world).properties(actor,first,(index,value)=>invoke(actor,s.field0,0x190,index,value)); //Nest Bed 100012e0
  if(kind==='glmp')return createNativeToyGenieLamp(world).properties(actor,first,(index,value)=>invoke(actor,s.field0,0x190,index,value)); //Genie Lamp 100012e0
  if(isNativeFlowersTable(table))return createNativeSpriteFlowers(world).flowerAdjectives(actor,first); //Flowers 10002670
  if(kind==='bowl')return createNativeSpriteBowl(world).adjectives(actor,table,first);
  if(isNativeCarrotSeedTable(table))return createNativeCarrotSeed(world,invoke).properties(actor,first,host);
  if(kind==='seed')return createNativeSpriteSeed(world).adjectives(actor,first,host); //module 10001240, then 4a1f00
  if(kind==='wcan')return createNativeSpriteWateringCan(world).adjectives(actor,first); //module 10001110
  if(kind==='bfly')return createNativeSpriteFlowers(world).butterflyAdjectives(actor,first); //module 10001530
  if(kind==='tbox')return createNativeSpriteTreatBox(world).adjectives(actor,first);
  if(kind==='treat')return createNativeSpriteTreatBox(world).treatAdjectives(actor,first);
  if(kind==='food')return createNativeSpriteFood(world).adjectives(actor,first);
  if(kind==='crumb')return createNativeSpriteFood(world).crumbAdjectives(actor,first);
  if(kind==='hotc')return createNativeSpriteHotC(world).adjectives(actor,first);
  if(kind==='spra')return createNativeSpriteSpray(world).adjectives(actor,first);
  if(kind==='mist')return createNativeSpriteSpray(world).mistAdjectives(actor,first);
  if((Number(first)&255)!==0){
   const fixed=kind==='brush'?[[2,6],[6,5],[7,12]]:kind==='clock'?[[2,8],[6,9],[7,12],[8,100]]:kind==='post'?[[2,23],[6,table.module.container==='Toyz/Burlap Scratching Post.toy'?9:0],[7,table.module.container==='Toyz/Burlap Scratching Post.toy'?12:10],[8,100]]:[[2,22],[6,PILLOW_COLORS[table.module.container]??0],[7,10],[8,100]];
   for(const [index,value]of fixed)invoke(actor,s.field0,0x190,index,value);
   const random=world.nextRandom;if(typeof random!=='function')throw Error('Native Family Room toy properties require rand.');
   const draws=kind==='brush'?[[8,40,11],[9,55,11],[10,table.module.container==='Toyz/Wood Cat Brush.toy'?28:29,5],[19,15,11],[23,15,11],[24,15,11],[26,15,11],[29,90,11],[31,90,11]]:kind==='clock'?[[9,90,11],[10,28,5],[26,15,11]]:kind==='post'?[[9,90,11],[10,28,5],[19,35,11],[23,15,11],[24,55,11],[26,10,11]]:[[9,35,11],[10,30,5],[19,75,11],[23,90,11],[24,15,11],[26,15,11]];
   for(const [index,base,modulus]of draws){const captured=s.field0,value=random.call(world);if(!Number.isInteger(value)||value<0||value>32767)throw Error('Native Family Room toy properties require MSVCRT rand.');invoke(actor,captured,0x190,index,base+((value>>2)%modulus));}
  }
  if(kind==='clock'){
   const heap=nativeRuntimeMemoryFor(actor),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),frames=createNativeFilmstripFrames(world),findCallback=world.findNativeClockFrame,find=findCallback===undefined?(strip,name)=>frames.find(strip,name):(strip,name)=>{const result=findCallback.call(world,strip,name);if(result?.then)throw Error('Native Clock requires synchronous frame lookup.');return result;};
   if(isNativeNightLightTable(table)){data.setUint16(0x3c78,find(s.field3c24,'HangingA'),true);return clockProperties(actor,first,host);} //night light InitToy 100014f0: only "HangingA", then 495e90
   const firstIndex=find(s.field3c24,'HangingA'),secondStrip=s.field3c24;data.setUint16(0x3c78,firstIndex,true);const secondIndex=find(secondStrip,'TimeA'),captured=s.field3c24;data.setUint16(0x3c7a,secondIndex,true);const index=find(captured,'TimeA');s.field3c80=world.countNativeClockFrames===undefined?frames.count(captured,index):call('countNativeClockFrames',captured,index);
   return clockProperties(actor,first,host);
  }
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
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor),input=call('getNativeClockPropertyStackBytes',actor,256);if(!(input instanceof Uint8Array)||input.length!==256)throw Error('Native Clock properties require256 automatic bytes.');const stack=heap.registerStackStorage(input),bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let end=0x3696;while(end<bytes.length&&bytes[end]!==0)end++;if(end===bytes.length)throw Error('Native Clock properties require terminated name.');const name=String.fromCharCode(...bytes.subarray(0x3696,end))+` ${data.getInt16(0x3694,true)}'s Physical`;if(name.length>=256)throw Error('Native Clock properties require reached sprintf storage.');const text=heap.bytes(stack);for(let i=0;i<name.length;i++)text[i]=name.charCodeAt(i);text[name.length]=0;
  try{createNativeOptionStorage(world).read(world.global6658d0,text,bytes.subarray(0x3669,0x366a),1,3,0);if(bytes[0x3669]===0){createNativeFilmstripPlayback(world).selectNamed(s.field3c24,'HangingA');s.field3b6c=-50000;s.flag3b78=1;}heap.releaseStackStorage(stack);}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(stack);throw error;}
 }
 return{invoke,properties,clockProperties,clockGeometry};
}
