import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {createNativeFilmstripPlayback} from './native-filmstrip-playback.js';
// Toy274 4a88f0..4a898c: UsedA/RestingA sequence or release, followed by sound.
export function createNativeToyUse(world,invokeVirtual){
 const nil=x=>x===null||x===0;
 const child=(actor,slot,...args)=>invokeVirtual(actor,actor.execution.field0,slot,...args);
 function use(actor,source){const s=actor.execution;
  if(!nil(s.field3c24)&&createNativeFilmstripFrames(world).find(s.field3c24,'UsedA')>=0){
   const stack=s.field3c24.field114;
   if(stack.field90<=stack.field98){createNativeFilmstripPlayback(world).selectNamed(s.field3c24,'UsedA');createNativeFilmstripPlayback(world).selectNamed(s.field3c24,'RestingA');}
   child(actor,0x2a8,1,-1);return;
  }
  child(actor,0x220,0,source);
  const bytes=nativeRuntimeMemoryFor(actor).bytes(actor),speed=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getFloat64(0x3bd0,true);
  if(speed>=30)child(actor,0x2a8,1,-1);
 }
 // Brush4954a0..4954b2: clear Alpo holder; ScriptSprite attachment remains.
 function useBrush(actor,source){return child(actor,0x220,0,source);}
 return{use,useBrush};
}
