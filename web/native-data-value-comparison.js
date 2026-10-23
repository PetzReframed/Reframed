import {createNativeTraitMapping} from './native-trait-mapping.js';
//4be290..4be332. Receiver decay precedes wildcard checks; only numeric values
// invoke captured virtual4. Variation DWORDs are captured before either getter.
export function createNativeDataValueComparison(world){
 const mapping=createNativeTraitMapping(null,world),address=t=>typeof t==='number'?t:t?.address;
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native DataValue comparison requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native DataValue comparison requires synchronous ${name}.`);return result;};
 function get(value,table){
  if(world.invokeNativeDataValueVirtual!==undefined)return call('invokeNativeDataValueVirtual',value,table,4);
  if(address(table)===0x5b68a0){mapping.decay(value);const modifier=value.field14,base=value.field4;return (modifier+base)|0;}
  if(address(table)===0x5b6888)return value.field4;
  return call('invokeUnknownNativeDataValueVirtual',value,table,4);
 }
 function compare(receiver,other){
  mapping.decay(receiver);
  const bitset=receiver.flag12,first=receiver.field4;
  if(first===-1)return 50;
  const otherFlag=other.flag12;void otherFlag;const second=other.field4;
  if(second===-1)return 50;
  if(bitset!==0)return (first&second)!==0?100:0;
  const table=other.field0,receiverVariation=receiver.field8,otherVariation=other.field8;
  const otherValue=get(other,table),value=get(receiver,receiver.field0),difference=(value-otherValue)|0;
  const magnitude=difference<0?(-difference)|0:difference,numerator=Math.imul(magnitude,100),denominator=(otherVariation+receiverVariation+1)|0;
  if(denominator===0||(numerator===-2147483648&&denominator===-1))throw Object.assign(Error('Native DataValue comparison IDIV fault.'),{nativeCode:0xc0000094});
  const quotient=Math.trunc(numerator/denominator),result=(100-quotient)|0;
  return result<0?0:result;
 }
 return{compare,get};
}
