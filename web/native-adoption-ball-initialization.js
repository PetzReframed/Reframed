import {createNativeToyResourceInitialization} from './native-toy-resource-initialization.js';
import {nativeAdoptionBallKind} from './native-adoption-ball-construction.js';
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
 'Toyz/Red And Yellow Circus Ball.toy':[5,8,circusRows,false],
 'Toyz/Striped Circus Ball.toy':[2,8,circusRows,false]
};
export function createNativeAdoptionBallInitialization(world){
 const fail=n=>{throw new Error(`Native adoption ball initialization requires ${n}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const value=world[name].call(world,...args);if(value?.then)fail(`synchronous ${name}`);return value;};
 const use=(name,fallback,...args)=>world[name]===undefined?fallback(...args):call(name,...args);
 function invoke(actor,table,slot,...args){
  if(!nativeAdoptionBallKind(table))return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
  if(slot===0x2e0)return assets(actor);
  if(slot===0x2e4)return properties(actor,table,...args);
  if(slot===0x2e8||slot===0x1ac)return; //4098f0 RET and4ad580 RET4.
  if(slot===0x190){actor.execution[`field${(0x3ac4+Math.imul(args[0],4)).toString(16)}`]=args[1];return;}
  return call('invokeUnknownNativeStarterToyVirtual',actor,table,slot,...args);
 }
 function property(actor,table,index,value){return use('invokeNativeStarterToyVirtual',invoke,actor,table,0x190,index,value);}
 function properties(actor,table,first,_second){
  const kind=nativeAdoptionBallKind(table),rowsFor=ballProperties[table.module?.container];if(!kind||!rowsFor)fail('canonical property override');const s=actor.execution;
  if(kind==='yarn')s.field138=1;if(!(Number(first)&255))return;
  const set=(index,value)=>property(actor,s.field0,index,value),rand=()=>{const n=call('nextRandom');if(!Number.isInteger(n)||n<0||n>32767)fail('MSVCRT rand');return n>>2;};
  const [six,seven,rows,chanceTail]=rowsFor;set(2,1);set(6,six);set(7,seven);
  for(const [index,base,divisor] of rows){const captured=s.field0,value=rand()%divisor+base;property(actor,captured,index,value);}
  if(chanceTail){const chance=rand()%100;if(chance<=4)set(10,[1,1,33,33,99][chance]);else{const captured=s.field0,value=(rand()%2)+1;property(actor,captured,10,value);}}
 }
 const assets=actor=>createNativeToyResourceInitialization(world).initialize(actor);
 return {invoke,assets,properties};
}
