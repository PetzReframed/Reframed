import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
// Cursor movement45f250..45f302. The original ignores the this pointer and
// both USER32 return values; a rejected mode calls diagnostic4098f0 (RET).
export function createNativeCursorMove(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native cursor move requires ${name}.`);const result=world[name](...args);if(result?.then)throw Error(`Native cursor move requires synchronous ${name}.`);return result;};
 function move(_owner,point){
  const heap=nativeRuntimeMemoryFor(point),bytes=call('getNativeCursorMoveStackBytes',8);
  if(!heap||!(bytes instanceof Uint8Array)||bytes.length!==8)throw Error('Native cursor move requires shared point and8 automatic bytes.');
  const raw=heap.registerStackStorage(bytes),origin=createNativeHeapRecordViews(heap,raw).record(0,8);origin.field0=0;origin.field4=0;
  function body(){
   if(!(Number(call('getShlGlobals').flag28)&255)||call('getShlGlobals').field550!==0||(Number(call('getShlGlobals').flag29)&255))return false;
   call('clientToScreen',call('getShlGlobals').field540,origin);
   const sx=call('getShlGlobals').field2bc,x=((sx+point.field0)|0)+origin.field0|0;
   const sy=call('getShlGlobals').field2c0,y=((sy+point.field4)|0)+origin.field4|0;
   call('clipCursor',null);call('setCursorPos',x,y);return true;
  }
  try{const result=body();heap.releaseStackStorage(raw);return result;}catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{move};
}
