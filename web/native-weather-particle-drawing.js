import {nativeWeatherParticleKind} from './native-weather-particles.js';
import {nativeRuntimeMemoryFor} from './native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';
import {createNativePetDrawing} from './native-pet-drawing.js';
import {createNativeToyDrawing} from './native-toy-drawing.js';
import {createNativeFrameReference} from './native-frame-reference.js';
// Rain/Snow use Alpo4ac7e0, ScriptSprite47e770 and47e700 unchanged.
export function createNativeWeatherParticleDrawing(world){
 const unknown=(actor,table,slot,...args)=>{const f=world.invokeUnknownNativeWeatherParticleDrawingVirtual;if(typeof f!=='function')throw Error('Native weather particle drawing requires invokeUnknownNativeWeatherParticleDrawingVirtual.');const result=f(actor,table,slot,...args);if(result?.then)throw Error('Native weather particle drawing requires synchronous virtual.');return result;};
 function invoke(value,table,slot,...args){
  if(!nativeWeatherParticleKind(table))return unknown(value,table,slot,...args);
  const heap=nativeRuntimeMemoryFor(value),actor=value.execution?value:createNativeActorStorage(heap,heap.owner(value),'alpo');
  if(slot===0x74)return createNativeToyDrawing(world).drawAlpo(actor,...args);
  if(slot===0x50){createNativePetDrawing(world).afterDrawRegions(actor);return invoke(actor,actor.execution.field0,0x120,1);}
  if(slot===0x120)return createNativeFrameReference(actor,world).advanceToNextBallState((Number(args[0])&255)!==0);
  return unknown(actor,table,slot,...args);
 }
 return{invoke};
}
