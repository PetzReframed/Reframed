import {createNativePetStateVirtuals} from './native-pet-state-virtuals.js';
import {randomSample} from './goal-selection.js';
// Complete MusicBox_behavior::IsWilling2b80..2c4a (202B). The descriptor
// receiver is unused; traits and Pet310 are read repeatedly from the live pet.
export function createNativeEnchantedBoxWillingness(world){
 const call=(name,...args)=>{const fn=world[name];if(typeof fn!=='function')throw Error(`Native MusicBox willingness requires ${name}.`);const value=fn.call(world,...args);if(value?.then)throw Error(`Native MusicBox willingness requires synchronous ${name}.`);return value;};
 const child=(actor,slot,...args)=>{const table=actor.execution.field0;return world.invokeNativeMusicBoxWillingnessVirtual===undefined?createNativePetStateVirtuals(world).invoke(actor,table,slot,...args):call('invokeNativeMusicBoxWillingnessVirtual',actor,table,slot,...args);};
 function evaluate(actor){let threshold=10;
  if(child(actor,0x414,actor,0)>75&&child(actor,0x414,actor,1)<25&&child(actor,0x414,actor,2)>75)threshold=100;
  if(child(actor,0x414,actor,3)<50)threshold=75;
  if(child(actor,0x414,actor,0)<25&&child(actor,0x414,actor,1)>75&&child(actor,0x414,actor,2)<25)threshold=2;
  if((Number(child(actor,0x310))&255)===0)return true;
  return ((randomSample(()=>call('nextRandom'))>>2)%100)<threshold;
 }
 return{evaluate};
}
