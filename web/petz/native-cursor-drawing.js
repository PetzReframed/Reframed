import {NATIVE_CURSOR_TABLES} from './native-cursor-construction.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
// Cursor74 is the original RET16 at4baf80; 50/120 inherit47e770/47e700.
export function createNativeCursorDrawing(world){
 const unknown=(actor,table,slot,...args)=>{const f=world.invokeUnknownNativeCursorDrawingVirtual;if(typeof f!=='function')throw Error('Native cursor drawing requires invokeUnknownNativeCursorDrawingVirtual.');const result=f(actor,table,slot,...args);if(result?.then)throw Error('Native cursor drawing requires synchronous virtual.');return result;};
 function invoke(value,table,slot,...args){
  if(table!==NATIVE_CURSOR_TABLES.root)return unknown(value,table,slot,...args);
  const heap=nativeRuntimeMemoryFor(value),actor=value.execution?value:createNativeActorStorage(heap,heap.owner(value),'alpo');
  if(slot===0x74)return;
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return invoke(actor,actor.execution.field0,0x120,1);}
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState((Number(args[0])&255)!==0);
  return unknown(actor,table,slot,...args);
 }
 return{invoke};
}
