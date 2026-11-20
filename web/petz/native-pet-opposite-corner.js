import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetRelativePoint} from './native-pet-relative-point.js';
import {createNativePetGoalPause} from './native-pet-goal-pause.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
//Pet+548528960..528b14: viewport corner opposite two live relative queries.
export function createNativePetOppositeCorner(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native pet opposite corner requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native pet opposite corner requires synchronous ${n}.`);return r;};
 const known=t=>isNativeBreedVtable(t)||[0x5b7e28,0x5b88c0,0x5b92d8].includes(t?.address),half=x=>((x-(x>>31))|0)>>1,low=x=>(Number(x)&255)!==0;
 function edge(shell,offset){const heap=nativeRuntimeMemoryFor(shell);if(heap){const b=heap.bytes(shell,offset,4);return new DataView(b.buffer,b.byteOffset,4).getInt32(0,true);}const rect=shell.field2ac;if(rect&&typeof rect==='object')return rect[['left','top','right','bottom'][(offset-0x2ac)/4]];return shell['field'+offset.toString(16)];}
 const captureRect=shell=>{const heap=nativeRuntimeMemoryFor(shell);if(heap)return offset=>edge(shell,offset);const rect=shell.field2ac;if(rect&&typeof rect==='object')return offset=>rect[['left','top','right','bottom'][(offset-0x2ac)/4]];return offset=>shell['field'+offset.toString(16)];};
 const shl=()=>call(world.getShlGlobals===undefined?'getShell':'getShlGlobals');
 function child(actor,table,slot,...args){if(world.invokeNativePetOppositeCornerVirtual!==undefined)return call('invokeNativePetOppositeCornerVirtual',actor,table,slot,...args);if(known(table)){if(slot===0x318)return createNativePetRelativePoint(world).relativePoint(actor,...args);if(slot===0x2b8)return createNativePetGoalPause(world).child(actor,table,slot,...args);}return call('invokeNativePetOppositeCornerVirtual',actor,table,slot,...args);}
 function select(actor,target,out){const heap=nativeRuntimeMemoryFor(actor),bytes=call('getNativePetOppositeCornerStackBytes',actor,8);if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native pet opposite corner requires shared actor and8 automatic bytes.');const raw=heap.registerStackStorage(bytes),point=createNativeHeapRecordViews(heap,raw).record(0,8),s=actor.execution;
  try{const first=captureRect(shl()),second=shl(),left=first(0x2ac),right=first(0x2b4),originX=edge(second,0x2ac),midX=(half((right-left)|0)+originX)|0;
   const third=captureRect(shl()),fourth=shl(),top=third(0x2b0),bottom=third(0x2b8),originY=edge(fourth,0x2b0),midY=(half((bottom-top)|0)+originY)|0,table=s.field0;let leftHalf,topHalf;
   if(target===null||target===0){leftHalf=low(child(actor,table,0x2b8,50));topHalf=low(child(actor,s.field0,0x2b8,50));}
   else{const firstPoint=child(actor,table,0x318,point,target),x=firstPoint.field0,next=s.field0;leftHalf=x<midX;const secondPoint=child(actor,next,0x318,point,target);topHalf=secondPoint.field4<midY;}
   const horizontal=shl(),width=s.field3e04,boundX=edge(horizontal,leftHalf?0x2b4:0x2ac);out.field0=(boundX+(leftHalf?-half(width):half(width)))|0;
   const vertical=shl(),height=s.field3e08,boundY=edge(vertical,topHalf?0x2b8:0x2b0),inset=half(height)<<1;out.field4=(boundY+(topHalf?-inset:inset))|0;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}heap.releaseStackStorage(raw);
 }return{select};
}
