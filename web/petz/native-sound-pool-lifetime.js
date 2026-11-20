import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativeSoundWavePlayback} from './native-sound-wave-playback.js';

// Static initializer432df0, row432b20, exit432e20 and row destructor432ba0.
// Mixer destruction releases COM buffers; this later CRT owner retires their
// independent WaveFile allocations. Neither path frees the static pool itself.
export function createNativeSoundPoolLifetime(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native sound pool lifetime requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native sound pool lifetime requires synchronous ${name}.`);return r;};
 const native=e=>Number.isInteger(e?.nativeCode),wave=createNativeSoundWavePlayback(world);
 function storage(){
  const globals=call('getNativeSoundMixerGlobals'),pool=globals.field65b4c0,heap=nativeRuntimeMemoryFor(pool?.[0]);
  if(!heap||pool.length!==80)throw Error('Native sound pool lifetime requires original80-row pool.');
  const raw=heap.owner(pool[0]);if(heap.bytes(raw).length!==80*0x15c)throw Error('Native sound pool lifetime requires complete static storage.');
  const views=createNativeHeapRecordViews(heap,raw);
  for(let i=0;i<80;i++)for(const o of[0,0x10c,0x118,0x128,0x150])views.pointers.add(i*0x15c+o);
  return{globals,heap,raw,row:i=>views.record(i*0x15c,0x15c,{words:[0x124],bytes:[0x138,0x148,0x158]})};
 }
 function unwind(row,last,error){
  for(let i=last;i>=0;i--)try{wave.destroy(row(i));}catch(next){if((next?.nativeCode>>>0)===0xe06d7363)throw Error('Native sound pool requires CRT termination after a second C++ destructor exception.');throw next;}
  throw error;
 }
 function destroy(){
  const {row}=storage();
  for(let i=79;i>=0;i--)try{wave.destroy(row(i));}catch(error){if(native(error))unwind(row,i-1,error);throw error;}
 }
 function exit(){
  const g=call('getNativeSoundMixerGlobals'),guard=g.field6620b4;
  if(!Number.isInteger(guard))throw Error('Native sound pool lifetime requires loader byte6620b4.');
  if(guard&1)return;g.field6620b4=guard|1;destroy();
 }
 function initialize(){
  const {globals:g,heap,raw,row}=storage();let done=0;
  if(!Number.isInteger(g.field66205c))throw Error('Native sound pool lifetime requires loader DWORD66205c.');
  try{
   for(;done<80;done++){
    wave.construct(heap.bytes(raw,done*0x15c,0x128));const r=row(done);
    r.field128=null;r.field12c=0;r.field130=0;r.field134=0;r.flag138=0;r.field13c=-1;
    r.field140=0;r.field144=0;r.flag148=0;r.field14c=0;r.field150=null;r.field154=0;r.flag158=0;
    const id=g.field66205c;g.field66205c=(id+1)|0;r.field140=id;
   }
  }catch(error){if(native(error))unwind(row,done-1,error);throw error;}
  call('registerNativeExitHandler',exit);return raw;
 }
 return{initialize,destroy,exit};
}
export function initializeNativeSoundPoolLifetime(world,heap){
 const g=world.getNativeSoundMixerGlobals();
 for(const [name,size]of[['field66205c',4],['field6620b4',1]]){
  if(Object.hasOwn(g,name))throw Error(`Native sound pool lifetime requires unclaimed ${name}.`);
  const raw=heap.registerStaticStorage(new Uint8Array(size)),data=new DataView(raw.buffer,raw.byteOffset,size);
  Object.defineProperty(g,name,{enumerable:true,get:()=>size===1?data.getUint8(0):data.getInt32(0,true),set:value=>size===1?data.setUint8(0,value):data.setInt32(0,value,true)});
 }
 return createNativeSoundPoolLifetime(world).initialize();
}
