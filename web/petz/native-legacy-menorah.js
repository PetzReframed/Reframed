import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeFilmstripFrames} from './native-filmstrip-frames.js';
import {nativeStackStorage} from './native-stack-storage.js';
import {compressNativeStack} from './native-stack-compress.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {resolveNativeTaskResultTask,runNativeTask} from './native-runtime-continuation.js';

// Explicit P3 -> P5 semantic adapter, not a P3 binary layout. The original
// 0x3b64-byte owner cannot contain a P5 ToySprite. Source tables/ABI remain
// recorded separately from the compatible 0x3c74-byte owner and its slots.
export const NATIVE_LEGACY_MENORAH=Object.freeze({
 container:'Toyz/Menorah.toy',sha256:'5b4b8c2318f876a63eba741494bc984a1994e039d44943cc1077dfe7bddf1271',prefix:'Sprite_Hnka_M1',
 sourceVersion:0x43000102,sourceSize:0x3b64,sourceHead:0x3b58,
 size:0x3c74,head:0x3c68,tables:Object.freeze([0x242c,0x23f4,0x23e4,0x23d4]),vb:Object.freeze([0x2718,0x2710]),auxiliary:0x2724,
});
export function createNativeLegacyMenorah(world,invokeVirtual){
 const fail=name=>{throw Error(`Legacy Menorah requires ${name}.`);};
 const verify=module=>{if(module?.container!==NATIVE_LEGACY_MENORAH.container||module.sha256!==NATIVE_LEGACY_MENORAH.sha256)fail('verified original module');};
 const dispatch=(actor,table,slot,...args)=>{if(typeof invokeVirtual!=='function')fail('native compatible virtual dispatch');return invokeVirtual(actor,table,slot,...args);};
 const virtual=(actor,slot,...args)=>dispatch(actor,actor.execution.field0,slot,...args);
 const frames=createNativeFilmstripFrames(world);
 function tail(actor){const s=actor.execution;for(const flag of['flag365c','flag365d','flag365e','flag3660'])s[flag]=1;s.field366c=5;return actor;}
 // 100011b0..100012e7: original SetAdjective+18c is P5+190. One CRT import
 // capture follows four fixed writes; each random write captures its root first.
 function properties(actor,first,module=actor.execution.field0.module){
  verify(module);if(!(Number(first)&255))return;
  for(const [index,value]of[[2,1],[6,8],[7,13],[8,100]])virtual(actor,0x190,index,value);
  const rand=world.nextRandom;if(typeof rand!=='function')fail('MSVCRT rand');
  for(const [index,base]of[[9,40],[10,30],[11,45],[19,55],[23,10],[25,90],[26,25],[27,15]]){
   const table=actor.execution.field0,value=rand.call(world);
   if(!Number.isInteger(value)||value<0||value>32767)fail('MSVCRT rand result');
   dispatch(actor,table,0x190,index,base+((value>>2)%11));
  }
 }
 // The normalized SPR groups retain every FLH row including bit4 terminators.
 // Append the numeric second lookup result, without another name lookup.
 function appendGroup(film,index){
  index=(Number(index)<<16)>>16;
  compressNativeStack(nativeStackStorage(film.field114));
  const end=(index+frames.count(film,index))|0;
  for(let value=index;value<end;value=(value+1)|0){
   const stack=nativeStackStorage(film.field114),position=stack.field90,words=stack.words;
   if(!Array.isArray(words)||position<0||position>=words.length)fail('allocated film queue word');
   words[position]=value;stack.field90=(stack.field90+1)|0;
  }
  if((film.field112&65535)===65535)film.field112=index;
 }
 // 100012f0..10001376: source Host+6f4/Film+14 -> P5 active3c24/Film+114;
 // GetHeld+218 -> +21c; Refresh+1f4 -> +1f8. No queue or film is captured
 // across base update or the held callback. The two name lookups share a film.
 function* runUpdateTask(actor,runAlpo){
  if(typeof runAlpo!=='function')fail('inherited Alpo update');
  yield* resolveNativeTaskResultTask(runAlpo(actor));
  const s=actor.execution,stack=nativeStackStorage(s.field3c24.field114);
  if(stack.field90<=stack.field98){
   const held=virtual(actor,0x21c),name=held===null||held===0?'RestingA':'GrabbedA',film=s.field3c24;
   const find=world.findNativeMenorahGroup??frames.find;
   if(typeof find!=='function')fail('group index import');
   const first=(find.call(world,film,name)<<16)>>16;
   if(first>=0){const index=find.call(world,film,name),push=world.pushNativeMenorahGroup??appendGroup;if(typeof push!=='function')fail('numeric group append import');push.call(world,film,(index<<16)>>16);}
  }
  return virtual(actor,0x1f8);
 }
 // 10001380..10001392 delegates the inherited Foley body with both arguments.
 const foley=(actor,event,flavor)=>createNativeAlpoEventSound(world,invokeVirtual).handle(actor,event,flavor);
 // Original destructor1110 owns a four-byte saved-this slot around the
 // ToySprite film/Alpo teardown. Its caller owns the moved head and scalar free.
 function destroy(actor,destroyToy){
  const heap=nativeRuntimeMemoryFor(actor),bytes=world.getNativeMenorahStackBytes?.(actor,4);
  if(!(bytes instanceof Uint8Array)||bytes.length!==4)fail('four automatic bytes');
  const raw=heap.registerStackStorage(bytes);heap.writePointer(raw,0,actor);
  try{const result=destroyToy(actor,true);heap.releaseStackStorage(raw);return result;}
  catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{tail,properties,appendGroup,runUpdateTask,runUpdate:(actor,base)=>runNativeTask(runUpdateTask(actor,base)),foley,destroy};
}
