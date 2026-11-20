import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {createNativePetSocialAwareness} from './native-pet-social-awareness.js';
import {createNativePetActionMapping} from './native-pet-action-mapping.js';
// Complete GetLocomoteToPoint4f5e80..4f6178; selector4f6178..4f6198.
export function createNativePetLocomotePointQuery(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native locomote point query requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native locomote point query requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address);
 function child(actor,slot,...args){const table=actor.execution.field0;if(world.invokeNativeLocomotePointQueryVirtual!==undefined)return call('invokeNativeLocomotePointQueryVirtual',actor,table,slot,...args);if(known(table)){if(slot===0x2b8)return createNativePetActionMapping(world).invoke(actor,table,slot,...args);return createNativePetSocialAwareness(world).invoke(actor,table,slot,...args);}return call('invokeUnknownNativeLocomotePointQueryVirtual',actor,table,slot,...args);}
 function scalar(shell,index){const heap=nativeRuntimeMemoryFor(shell);if(heap){const b=heap.bytes(shell,0x2ac+index*4,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}const r=shell.field2ac;return typeof r==='object'?(r[['field0','field4','field8','fieldc'][index]]??r[['left','top','right','bottom'][index]]):shell[`field${(0x2ac+index*4).toString(16)}`];}
 const shell=()=>call('getShlGlobals'),half=n=>Math.trunc(n/2)|0;
 function query(actor,mode,flag,out,angleA,angleB,reference){
  const s=actor.execution,heap=nativeRuntimeMemoryFor(actor);if(!heap)throw Error('Native locomote point query requires shared actor.');
  const raw=heap.registerStackStorage(new Uint8Array(48)),views=createNativeHeapRecordViews(heap,raw),v=(slot,...args)=>child(actor,slot,...args);
  function body(){
   if(mode===1||mode===2){const bounds=shell(),edge=scalar(bounds,mode===1?0:2),width=s.field3e04;out.field0=(mode===1?edge+width:edge-width)|0;const point=v(0x318,views.record(mode===1?0:8,8),actor);out.field4=point.field4;angleA.field0=mode===1?0:-128;angleB.field0=mode===1?128:0;return mode;}
   if(mode===5){out.field0=v(0x318,views.record(16,8),actor).field0;const type=v(0x18c,1),point=v(0x318,views.record(24,8),actor);out.field4=(point.field4+(type===1?50:150))|0;const first=shell(),height=half(s.field3e08);if(out.field4>((scalar(first,3)-(height<<1))|0)){const second=shell(),nextHeight=half(s.field3e08);out.field4=(scalar(second,1)+(nextHeight<<1))|0;}angleA.field0=-32;angleB.field0=32;return mode;}
   if(mode!==8)return mode;
   const ledge=reference.fieldc;if(ledge===null||ledge===0)return 0;
   const right=ledge.field14,left=ledge.fieldc,top=ledge.field10;let bounds=shell(),width=half(s.field3e04),allowLeft=false,allowRight=false;
   if(((left-width)|0)>((scalar(bounds,0)+width)|0)){bounds=shell();allowLeft=top>((scalar(bounds,1)+20)|0)||(Number(flag)&255)===0;}
   bounds=shell();width=half(s.field3e04);if(((right+width)|0)<((scalar(bounds,2)-width)|0)){bounds=shell();allowRight=top>((scalar(bounds,1)+20)|0)||(Number(flag)&255)===0;}
   if(allowLeft){mode=allowRight?((Number(v(0x2b8,50))&255)!==0?6:7):6;}else{if(!allowRight)return 0;mode=7;}
   out.field0=(mode===6?left-s.field3e04:right+s.field3e04)|0;const type=v(0x18c,1);out.field4=(top+(type===1?50:150))|0;angleA.field0=mode===6?-128:0;angleB.field0=mode===6?0:128;return mode;
  }
  try{const result=body();heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{query};
}
