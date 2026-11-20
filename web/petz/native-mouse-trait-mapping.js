import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
//Mouse+4b0,4cc2f0..4cc35d. Signed endpoint ordering and wrapped subtraction
//precede the live Trait+c. The original startup selects x87 53-bit precision;
//each binary64 multiply/subtract below preserves that operation order.
export function createNativeMouseTraitMapping(world){
 const signed=n=>{if(!Number.isInteger(n)||n< -2147483648||n>2147483647)throw Error('Native Mouse trait mapping requires signed DWORD arguments.');return n;};
 function map(actor,index,first,second){
  index=signed(index);first=signed(first);second=signed(second);let lower=first,upper=second,invert=false;
  if(second<=first){lower=second;upper=first;invert=true;}
  const width=(upper-lower)|0,heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native Mouse trait mapping requires shared actor storage.');
  const backing=heap.readPointer(actor,0x3d4c),offset=Math.imul(index,44),views=createNativeHeapRecordViews(heap,backing);views.pointers.add(offset);const trait=views.record(offset,44),captured=trait.field0;
  const value=signed(createNativePetBiorhythmUpdate(world).traitVirtual(trait,captured,0xc));let fraction=value*0.01;if(invert)fraction=1-fraction;
  //FTOL returns a 64-bit integer; only its low DWORD is added to lower.
  return ((Math.trunc(fraction*width)|0)+lower)|0;
 }
 function atLeastHalf(actor,index){index=signed(index);const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native Mouse trait threshold requires shared actor storage.');const backing=heap.readPointer(actor,0x3d4c),offset=Math.imul(index,44),views=createNativeHeapRecordViews(heap,backing);views.pointers.add(offset);const trait=views.record(offset,44),table=trait.field0;return Number(signed(createNativePetBiorhythmUpdate(world).traitVirtual(trait,table,0xc))>=50);}
 return{map,atLeastHalf};
}
