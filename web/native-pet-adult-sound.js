import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativePetLocomotionVirtuals} from './native-pet-locomotion-virtuals.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
//CanSoundAdult57e2a0..57e3ab, 4db210 returns12. Preserve trait/table captures,
//repeated adjective/shell queries and conditional shared RNG draws.
export function createNativePetAdultSound(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native adult sound requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native adult sound requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function virtual(actor,table,slot,...args){
  if(world.invokeNativeAdultSoundVirtual!==undefined)return call('invokeNativeAdultSoundVirtual',actor,table,slot,...args);
  if(!known(table))return call('invokeUnknownNativeAdultSoundVirtual',actor,table,slot,...args);
  if(slot===0x18c)return createNativePetLocomotionVirtuals(world).invoke(actor,table,slot,...args);
  if(slot===0x2b8)return world.percentChance===undefined?Number((randomSample(()=>call('nextRandom'))>>2)%100<args[0]):call('percentChance',actor,...args);
  return call('invokeUnknownNativeAdultSoundVirtual',actor,table,slot,...args);
 }
 function test(actor,table=actor.execution.field0){
  if(!known(table))return call('invokeUnknownNativeAdultSoundVirtual',actor,table,0x8e4);
  const s=actor.execution,trait=nativePetzInfoTraits(s.field4b64.field9b0.field0)[8],captured=trait.field0;
  const age=captured?.address===0x5a95bc?trait.field4:call('invokeNativeAdultSoundTraitVirtual',trait,captured,0xc);
  const lower=virtual(actor,s.field0,0x18c,1)===0&&call('getShell').field30!==0?12:30;
  const upper=virtual(actor,s.field0,0x18c,1)===0?30:42;
  if(age<lower)return 0;if(age>upper)return 1;
  const denominator=Math.max(1,(upper-lower)|0),numerator=(age-lower)|0,probability=Math.trunc(numerator*100/denominator);
  const tableBeforeChance=s.field0;if(Number(virtual(actor,tableBeforeChance,0x2b8,probability))&255)return 1;
  if(virtual(actor,s.field0,0x18c,1)===0&&call('getShell').field30!==0&&(Number(virtual(actor,s.field0,0x2b8,50))&255))return 1;
  return 0;
 }
 return{test};
}
