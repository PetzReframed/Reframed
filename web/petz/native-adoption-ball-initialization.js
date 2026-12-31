import {createNativeSnowball} from './native-snowball.js';
import {createNativePirateFlag} from './native-pirate-flag.js';
import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
import {createNativeToyRagdoll} from './native-toy-ragdoll.js';
import {createNativeToyPlush} from './native-toy-plush.js';
import {createNativeSpriteBttl} from './native-sprite-bttl.js';
// ToySprite assets4eb900 and original Sprite_Ball module property overrides10001110:
// [adjective6, adjective7, [index, base, divisor] rows, Star/Duo adjective10 chance tail].
const starRows=base=>[[8,base,11],[9,base,11],[11,45,11],[19,55,11],[23,15,11],[25,90,11],[26,90,11],[27,15,11],[35,50,11]];
const circusRows=[[8,35,11],[9,15,11],[10,4,5],[11,25,11],[12,15,11],[23,35,11],[25,75,11],[26,15,11],[35,50,11]];
const ballProperties={
 'Toyz/Rubber Star Ball.toy':[4,9,starRows(40),true],
 'Toyz/Rubber Duo Ball.toy':[6,9,starRows(35),true],
 'Toyz/Hair Ball.toy':[9,17,[[8,35,11],[9,15,11],[10,4,5],[11,55,11],[12,15,11],[23,35,11],[24,55,11],[25,75,11],[26,15,11],[35,50,11]],false],
 'Toyz/Yarn Ball.toy':[2,10,[[8,35,11],[9,35,11],[10,3,5],[11,45,11],[19,75,11],[23,35,11],[24,90,11],[25,90,11],[26,75,11],[27,35,11],[35,50,11]],false],
 'Toyz/Tennis Ball.toy':[4,9,[[8,20,11],[9,15,11],[11,45,11],[19,50,11],[23,20,6],[25,90,11],[26,90,11],[27,15,11],[35,5,11],[10,4,5]],false],
 'Toyz/Jingle Ball.toy':[0,13,[[8,15,11],[9,35,11],[10,2,5],[19,35,11],[25,90,11],[26,75,11],[27,45,11],[33,90,11]],false],
 'Toyz/Soccer Ball.toy':[0,9,[[8,40,11],[9,30,11],[11,45,11],[19,40,11],[23,5,6],[25,90,11],[26,80,11],[27,15,11],[35,50,11],[10,2,5]],false],
 // Original modules swap their red/blue colors; BALL_C1/C2 artwork pins 2/5.
 'Toyz/Red And Yellow Circus Ball.toy':[2,8,circusRows,false],
 'Toyz/Striped Circus Ball.toy':[5,8,circusRows,false]
};
// Chew, Flying Disk and Beach Ball +2e4 bodies (10001110/100012b0) in call order:
// [index, base, divisor]; divisor0 writes base, otherwise rand%divisor+base.
const chewRows=(seven,ten,twentyThree,twentySix,six=3)=>[[2,7,0],[6,six,0],[7,seven,0],[8,35,11],[9,35,11],[10,ten,5],[11,65,11],[19,90,11],[23,twentyThree,11],[24,35,11],[26,twentySix,11]];
const diskRows=six=>[[2,34,0],[6,six,0],[7,8,0],[8,40,11],[9,75,11],[10,18,5],[19,55,11],[25,90,11],[26,35,11],[34,90,11]];
const moduleRows={
 // Four Sprite_FBug modules share InitToy10001110.
 'Toyz/Mosquito.toy':[[2,64,0],[6,1,0],[8,100,0],[34,90,11]],
 'Toyz/Beetle.toy':[[2,64,0],[6,1,0],[8,100,0],[34,90,11]],
 'Toyz/Blue Butterfly.toy':[[2,64,0],[6,1,0],[8,100,0],[34,90,11]],
 'Toyz/Red Butterfly.toy':[[2,64,0],[6,1,0],[8,100,0],[34,90,11]],

 // Feather InitToy 10001110: color is the only difference between the three modules.
 'Toyz/Purple Feather.toy':[[2,75,0],[6,1,0],[7,10,0],[8,10,11],[9,30,11],[10,90,5]],
 'Toyz/Red Feather.toy':[[2,75,0],[6,2,0],[7,10,0],[8,10,11],[9,30,11],[10,90,5]],
 'Toyz/Blue Feather.toy':[[2,75,0],[6,5,0],[7,10,0],[8,10,11],[9,30,11],[10,90,5]],

 'Toyz/Chewy Sneaker.toy':chewRows(10,50,35,20),
 'Toyz/Leprechaun.toy':chewRows(9,60,15,30),
 'Toyz/Wool Chew Doll.toy':chewRows(10,28,15,15,0),
 // Scarecrow Ragdoll and Unicorn 100012e0 write Leprechaun's rows.
 'Toyz/Scarecrow Ragdoll.toy':chewRows(9,60,15,30),
 'Toyz/Unicorn.toy':chewRows(9,60,15,30),
 'Toyz/Green Flying Disk.toy':diskRows(3),
 'Toyz/Yellow Flying Disk.toy':diskRows(4),
 // Red Boomerang 100012e0: the disks' order with adjectives 6 = 2, 7 = 12 and 25 drawn from 20.
 // Hermit Crab 10001110: adjectives 2 = 10, 6 = 0, 7 = 15, 8, 9, 10 and 26 drawn, 36 = 75.
 'Toyz/Hermit Crab.toy':[[2,10,0],[6,0,0],[7,15,0],[8,15,11],[9,15,11],[10,28,5],[26,15,11],[36,75,0]],
 // The message bottles 10001110: adjectives 2 = 0x42, 6 = 3, 11 or 9 (Green, Clear, Brown), 8, 9 and 10 drawn, 7 = 24.
 'Toyz/Green Message Bottle.toy':[[2,0x42,0],[6,3,0],[8,30,11],[9,30,11],[10,70,5],[7,24,0]],
 'Toyz/Clear Message Bottle.toy':[[2,0x42,0],[6,11,0],[8,30,11],[9,30,11],[10,70,5],[7,24,0]],
 'Toyz/Brown Message Bottle.toy':[[2,0x42,0],[6,9,0],[8,30,11],[9,30,11],[10,70,5],[7,24,0]],
 'Toyz/Red Boomerang.toy':[[2,34,0],[6,2,0],[7,12,0],[8,40,11],[9,75,11],[10,18,5],[19,55,11],[25,20,11],[26,35,11],[34,90,11]],
 'Toyz/Beach Ball.toy':[[2,1,0],[6,0,0],[7,8,0],[8,100,0],[9,15,11],[10,10,0],[19,45,11],[23,45,11],[25,90,11],[26,90,11],[27,90,11],[35,90,11],[21,30,0]]
};
export function ballAdjectiveRows(container){
 const ball=ballProperties[container];
 if(!ball)return moduleRows[container]?.map(row=>row.slice());
 const [six,seven,rows,chanceTail]=ball;
 return [[2,1,0],[6,six,0],[7,seven,0],...rows.map(row=>row.slice()),...(chanceTail?[[10,[1,2,33,99],0]]:[])];
}
export function createNativeAdoptionBallInitialization(world){
 const fail=n=>{throw new Error(`Native adoption ball initialization requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 function invoke(actor,table,slot,...args){
  if(!nativeAdoptionBallKind(table))return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
  if(nativeAdoptionBallKind(table)==='snwb'&&(slot===0x2e0||slot===0x2e4))return createNativeSnowball(world,(a,t,s,...x)=>use('invokeNativeStarterToyVirtual',invoke,a,t,s,...x)).invoke(actor,table,slot,...args);
  if(slot===0x2e0)return nativeAdoptionBallKind(table)==='flag'?createNativePirateFlag(world).resources(actor):nativeAdoptionBallKind(table)==='ragdoll'?createNativeToyRagdoll(world).resources(actor):['crab','fbug'].includes(nativeAdoptionBallKind(table))?createNativeToyResourceInitialization(world).withoutAway(actor):nativeAdoptionBallKind(table)==='bttl'?createNativeSpriteBttl(world,(a,t,s,...x)=>use('invokeNativeStarterToyVirtual',invoke,a,t,s,...x)).resources(actor):assets(actor); //ragdoll module10001110, Sprite_Crab 497730
  if(slot===0x2e4&&nativeAdoptionBallKind(table)==='plush')return createNativeToyPlush(world,(a,t,s,...x)=>use('invokeNativeStarterToyVirtual',invoke,a,t,s,...x)).properties(actor,...args); //Plush module12b0
  if(slot===0x2e4)return properties(actor,table,...args);
  if(slot===0x2e8||slot===0x1ac)return; //4098f0 RET and4ad580 RET4.
  if(slot===0x190){actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]=args[1];return;}
  return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
 }
 function property(actor,table,index,value){return use('invokeNativeStarterToyVirtual',invoke,actor,table,0x190,index,value);}
 function properties(actor,table,first,_second){
  const kind=nativeAdoptionBallKind(table),container=table.module?.container,program=moduleRows[container];
  const rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
  // Hoop module12a0 captures rand after the four fixed writes, but each call retains the current root before drawing.
  if(kind==='hoop'||kind==='flag'){
   if(!(Number(first)&255))return;const s=actor.execution;
   // Silver copied Gold's yellow descriptor. Original HOOP_S1 art and the
   // Gray Dog Food Bowl initializer establish gray10; saved values stay intact.
   const hoopColor=container==='Toyz/Silver Hoop.toy'?10:4;
   for(const[index,value]of(kind==='flag'?[[2,72],[6,1],[7,12],[8,100]]:[[2,40],[6,hoopColor],[7,8],[8,100]]))property(actor,s.field0,index,value);
   const next=world.nextRandom;if(typeof next!=='function')fail('nextRandom');
   for(const[index,base,divisor]of(kind==='flag'?[[9,35,11],[10,30,5]]:[[9,40,11],[10,28,5]])){const captured=s.field0,n=next.call(world);if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');property(actor,captured,index,(n>>2)%divisor+base);}
   return;
  }
  if(kind&&program){if(!(Number(first)&255))return;const s=actor.execution;
   for(const [index,base,divisor] of program){const captured=s.field0;property(actor,captured,index,divisor?rand()%divisor+base:base);}
   return;
  }
  const rowsFor=ballProperties[table.module?.container];if(!kind||!rowsFor)fail('canonical property override');const s=actor.execution;
  if(kind==='yarn')s.field138=1;if(!(Number(first)&255))return;
  const set=(index,value)=>property(actor,s.field0,index,value);
  const [six,seven,rows,chanceTail]=rowsFor;set(2,1);set(6,six);set(7,seven);
  for(const [index,base,divisor] of rows){const captured=s.field0,value=rand()%divisor+base;property(actor,captured,index,value);}
  if(chanceTail){const chance=rand()%100;if(chance<=4)set(10,[1,1,33,33,99][chance]);else{const captured=s.field0,value=(rand()%2)+1;property(actor,captured,10,value);}}
 }
 const assets=actor=>createNativeToyResourceInitialization(world).initialize(actor);
 return {invoke,assets,properties};
}
