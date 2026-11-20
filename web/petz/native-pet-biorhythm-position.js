import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
// Pet+984=5817b0..58183f. Position a pet beyond either horizontal viewport edge.
export function createNativePetBiorhythmPosition(world){
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native biorhythm position requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native biorhythm position requires synchronous ${n}.`);return r;};
 function child(a,t,s,...args){if(world.invokeNativeBiorhythmVirtual!==undefined)return call('invokeNativeBiorhythmVirtual',a,t,s,...args);if(known(t)){if(s===0x318)return createNativePetRelativePoint(world).relativePoint(a,...args);if(s===0x2b8)return createNativePetGoalPause(world).child(a,t,s,...args);}return call('invokeUnknownNativePetBiorhythmPositionVirtual',a,t,s,...args);}
 function position(actor,input,output){
  const target=known(input?.execution?.field0)?input:call('castNativeBiorhythmPositionPet',input);
  const heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native biorhythm position requires shared heap actor.');
  const raw=heap.registerStackStorage(new Uint8Array(8)),point=createNativeHeapRecordViews(heap,raw).record(0,8);
  try{child(target,target.execution.field0,0x318,point,target);output.field4=point.field4;
   const left=(Number(child(actor,actor.execution.field0,0x2b8,50))&255)!==0;
   const shell=world.getShlGlobals===undefined?call('getShell'):call('getShlGlobals');
   const edge=offset=>{const h=nativeRuntimeMemoryFor(shell);if(h){const b=h.bytes(shell,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}return shell['field'+offset.toString(16)];};
   const twice=target.execution.field3e04<<1;output.field0=left?(edge(0x2ac)-twice)|0:(edge(0x2b4)+twice)|0;
  }catch(e){if(Number.isInteger(e?.nativeCode))heap.releaseStackStorage(raw);throw e;}heap.releaseStackStorage(raw);
 }
 function invoke(a,t,s,...args){if(known(t)&&s===0x984)return position(a,...args);return call('invokeUnknownNativePetBiorhythmPositionVirtual',a,t,s,...args);}
 return{position,invoke};
}
