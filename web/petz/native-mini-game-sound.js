import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_SPRITE_CONSTRUCTION_VTABLES} from './native-sprite-construction.js';
import {createNativeAlpoEventSound} from './native-alpo-event-sound.js';
import {createNativeSoundStartup} from './native-sound-startup.js';
import {createNativeSoundPlayback} from './native-sound-playback.js';

// EXE593370/593390 static XSound lifetime; 593b50 lazy load; 593cc0 playback.
// The MiniGame constructor resets global66c0a8 separately. This module does not
// construct a game or load sound resources until the original load call runs.
const actors=new WeakMap();
export function createNativeMiniGameSound(world){
 const fail=detail=>{throw Error(`Native MiniGame sound requires ${detail}.`);};
 const call=(name,...args)=>{if(typeof world[name]!=='function')fail(name);const result=world[name].call(world,...args);if(result?.then)fail(`synchronous ${name}`);return result;};
 function actor(){const sound=world.global66bf70,heap=nativeRuntimeMemoryFor(sound);if(!heap)fail('constructed global66bf70');if(!actors.has(sound)){const owner={execution:sound};heap.bindView(owner,heap.owner(sound));actors.set(sound,owner);}return actors.get(sound);}
 function initialize(storage){
  const heap=nativeRuntimeMemoryFor(storage);if(!heap||heap.bytes(storage).length!==0x144)fail('static span66bf68..66c0ac');
  const views=createNativeHeapRecordViews(heap,storage);for(const offset of[0,4,0x20,0x24,0x28])views.pointers.add(8+offset);
  const sound=views.record(8,0x130),guard=views.record(0,1),loaded=views.record(0x140,1);
  views.embed(sound,'field2c',heap.bytes(storage,8+0x2c,260));world.global66bf70=sound;
  Object.defineProperty(world,'global66bf68',{configurable:true,get:()=>guard.flag0,set:value=>{guard.flag0=value;}});
  Object.defineProperty(world,'global66c0a8',{configurable:true,get:()=>loaded.flag0,set:value=>{loaded.flag0=value;}});
  sound.field0=NATIVE_SPRITE_CONSTRUCTION_VTABLES.baseRoot;sound.field4=null;sound.field0=NATIVE_SPRITE_CONSTRUCTION_VTABLES.base;
  sound.flag18=0;sound.field1c=0;sound.field20=null;sound.field28=null;sound.field24=null;sound.flag2c=0;sound.fieldc=0;sound.field10=0;sound.flag14=0;sound.field8=100;
  call('registerNativeExitHandler',()=>{const bits=world.global66bf68;if(!(bits&1)){world.global66bf68=bits|1;if(world.destroyNativeMiniGameSound48ba10===undefined)createNativeAlpoEventSound(world).destroy(world.global66bf70);else call('destroyNativeMiniGameSound48ba10',world.global66bf70);}});
  return sound;
 }
 function load(){
  const ready=world.global66c0a8;if(!Number.isInteger(ready))fail('loaded byte66c0a8');if(ready&255)return ready&255;
  const owner=actor(),path='\\Art\\Sprites\\MiniGames\\Sounds_MiniGame.txt';
  const result=world.loadNativeMiniGameSound48ba90===undefined?createNativeSoundStartup(owner,world).load(path):call('loadNativeMiniGameSound48ba90',owner,path);
  world.global66c0a8=Number(result)&255;return world.global66c0a8;
 }
 function play(out,id,loop,volume,pan,frequency){
  const owner=actor(),heap=nativeRuntimeMemoryFor(owner),input=call('getNativeMiniGameSoundStackBytes',16);
  if(!(input instanceof Uint8Array)||input.length!==16)fail('16 actual automatic bytes');
  const raw=heap.registerStackStorage(input),fx=createNativeHeapRecordViews(heap,raw).record(0,16);fx.field0=volume;fx.field4=pan;fx.flagc=Number(loop)&255;fx.field8=frequency;
  const bytes=heap.bytes(out,0,20),words=new DataView(bytes.buffer,bytes.byteOffset,20),result=new Array(5);
  for(let i=0;i<5;i++)Object.defineProperty(result,i,{get:()=>words.getInt32(i*4,true),set:value=>words.setInt32(i*4,value,true)});
  try{if(world.playNativeMiniGameSound48c040===undefined)createNativeSoundPlayback(owner,world).play(result,id,{get field8(){return fx.field0;},get fieldc(){return fx.field4;},get field10(){return fx.field8;},get flag14(){return fx.flagc;}},0);else call('playNativeMiniGameSound48c040',owner,result,id,fx,0);heap.releaseStackStorage(raw);return out;}
  catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{initialize,load,play};
}
