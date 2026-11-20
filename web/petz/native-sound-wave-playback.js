import {createNativeWaveMixer} from './native-wave-mixer.js';
import {createNativeWaveConversion} from './native-wave-conversion.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeStackWords} from './native-stack-storage.js';
import {NativeSoundNameError} from './native-sound-names.js';

//Mixer42f750..42f832: active WaveFile43b8d0 is destroyed on native unwind,
//and normal output is copied before43c0e0. Raw stack bytes are caller supplied;
//the native default handle clears only BYTE+8, preserving its three padding bytes.
//WaveFile load43bd00 copies owned input before parsing43c240; nonPCM conversion
//43c480 and mixer42f840 remain explicit child services, never successful stubs.
const nil=x=>x===null||x===0;
export function createNativeSoundWavePlayback(world){
 const fail=n=>{throw Error(`Native sound wave playback requires ${n}.`);};
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const heapFor=x=>{const heap=nativeRuntimeMemoryFor(x);if(!heap)fail('shared WaveFile storage');return heap;};
 const av=()=>{const e=Error('Native WaveFile access violation.');e.nativeCode=0xc0000005;throw e;};
 const bytes=(x,at=0,size)=>{const heap=nativeRuntimeMemoryFor(x);if(!heap)return av();const b=heap.bytes(x);if(at<0||at+(size??b.length-at)>b.length)return av();return b.subarray(at,at+(size??b.length-at));};
 const u16=(x,o)=>{const b=bytes(x,o,2);return new DataView(b.buffer,b.byteOffset,2).getUint16(0,true);};
 const u32=(x,o)=>{const b=bytes(x,o,4);return new DataView(b.buffer,b.byteOffset,4).getUint32(0,true);};
 // Separate in-range storage: one copy equals the native DWORD-then-byte loop.
 // Overlap or an out-of-range size keeps the loop and its partial-copy fault.
 const copy=(target,source,n)=>{if(n>0){const sh=nativeRuntimeMemoryFor(source),th=nativeRuntimeMemoryFor(target);if(sh&&th){const s=sh.bytes(source),t=th.bytes(target);if(n<=s.length&&n<=t.length&&(s.buffer!==t.buffer||s.byteOffset+n<=t.byteOffset||t.byteOffset+n<=s.byteOffset)){t.set(s.subarray(0,n));return;}}}let i=0;for(;i+4<=n;i+=4){const word=Uint8Array.from(bytes(source,i,4));bytes(target,i,4).set(word);}for(;i<n;i++)bytes(target,i,1)[0]=bytes(source,i,1)[0];};
 const alloc=n=>{const raw=call('allocateNativePetConstruction',Math.max(n>>>0,1));if(nil(raw))return raw;bytes(raw,0,Math.max(n>>>0,1)).fill(0);return raw;};
 function project(raw){const heap=heapFor(raw),owner=heap.owner(raw),offset=heap.bytes(raw).byteOffset-heap.bytes(owner).byteOffset,v=createNativeHeapRecordViews(heap,owner);for(const o of [0,0x10c,0x118])v.pointers.add(offset+o);return v.record(offset,0x128,{words:[0x124]});}
 function construct(raw){const w=project(raw);w.field0=null;w.field4=-1;w.field10c=null;w.field110=0;w.field114=0;w.field118=null;w.field11c=0;w.field120=0;w.field124=16;return w;}
 function destroy(w){for(const key of ['field118','field0','field10c']){const owned=w[key];if(!nil(owned)){call('freeNativePetConstruction',owned);w[key]=null;}}}
 function parse(w){
  w.field11c=0;for(const key of ['field0','field118'])if(!nil(w[key])){call('freeNativePetConstruction',w[key]);w[key]=null;}
  const source=w.field10c,magic=u32(source,0),length=u32(source,4),type=u32(source,8);let cursor=12;
  if(magic!==0x46464952||type!==0x45564157)return 0;
  const end=(length+8)>>>0;let done=false,format=false,data=false;
  try{
   while(!done){const tag=u32(source,cursor),size=u32(source,cursor+4);cursor+=8;
    if(tag===0x61746164){w.field11c=size;w.field118=alloc(size);copy(w.field118,bytes(source,cursor),size);data=true;if(format)done=true;}
    else if(tag===0x20746d66){
     if(size<14)return 0;
     const formatSize=()=>u16(source,cursor)===1?16:u16(source,cursor+16)+18;
     w.field0=alloc(formatSize());bytes(w.field0,0,formatSize()).fill(0xfe);copy(w.field0,bytes(source,cursor),formatSize());format=true;if(data)done=true;
    }
    cursor=(cursor+((size+1)&0xfffffffe))>>>0;if(cursor>=end)done=true;
   }
   if(u16(w.field0,0)!==1){if(world.convertNativeWaveFormat43c480===undefined)createNativeWaveConversion(world).convert(w);else call('convertNativeWaveFormat43c480',w);}
   const divisor=u32(w.field0,4),numerator=Math.imul(w.field11c,1000)>>>0;
   if(!divisor){const e=Error('Native WaveFile integer divide by zero.');e.nativeCode=0xc0000094;throw e;}
   w.field120=Math.floor(numerator/divisor);return 1;
  }catch(error){if(error instanceof NativeSoundNameError)return 0;throw error;}
 }
 function load(w,name,source,size){
  destroy(w);w.field0=null;w.field118=null;w.field10c=null;w.field11c=0;w.field120=0;w.field4=-1;w.field124=16;w.field110=size;
  const allocation=alloc(size),copySize=w.field110>>>0;w.field10c=allocation;copy(w.field10c,source,copySize);
  const filename=typeof name==='string'?name:name?.value;if(typeof filename!=='string')fail('ANSI filename');
  //Native strcpy follows the actual allocated record, including its trailing fields.
  const destination=bytes(w.backing);let i=0;for(;;i++){const ch=i<filename.length?filename.charCodeAt(i):0;if(ch>255)fail('ANSI filename');if(8+i>=destination.length)av();destination[8+i]=ch;if(!ch)break;}
  return parse(w)&&!nil(w.field10c)?1:0;
 }
 function assign(destination,source){
  const dst=destination.backing,src=source.backing;
  if(dst.buffer===src.buffer&&dst.byteOffset===src.byteOffset)return destination;
  destroy(destination);destination.field0=null;destination.field118=null;destination.field10c=null;destination.field110=0;destination.field11c=0;destination.field120=0;destination.field4=-1;destination.field124=16;
  for(const key of ['field114','field120','field110','field11c','field124'])destination[key]=source[key];
  const inputSize=destination.field110>>>0;destination.field4=source.field4;
  let raw=alloc(inputSize),count=destination.field110>>>0;destination.field10c=raw;copy(raw,source.field10c,count);
  raw=alloc(destination.field11c>>>0);count=destination.field11c>>>0;destination.field118=raw;copy(raw,source.field118,count);
  const oldFormat=source.field0,formatSize=u16(oldFormat,0)===1?16:u16(oldFormat,16)+18,capacity=Math.max(18,formatSize);
  raw=alloc(capacity);destination.field0=raw;bytes(raw,0,capacity).fill(0xfe);
  const liveFormat=source.field0,liveSize=u16(liveFormat,0)===1?16:u16(liveFormat,16)+18;copy(destination.field0,liveFormat,liveSize);
  let n=0;while(bytes(src,8+n,1)[0]!==0)n++;copy(bytes(dst,8),bytes(src,8),n+1);return destination;
 }
 function play(mixer,name,source,size,fx,owner){
  const heap=heapFor(mixer),scratch=call('getNativeSoundWaveStackBytes',0x150);if(!(scratch instanceof Uint8Array)||scratch.length!==0x150)fail('exact0x150 scratch bytes');
  const raw=heap.registerStackStorage(scratch),words=nativeStackWords(raw),wave=construct(bytes(raw,0x28,0x128));let active=true;
  words[0]=0;words[1]=0;bytes(raw,8,1)[0]=0;words[3]=0;words[4]=0;
  try{
   if(!nil(name)&&load(wave,name,source,size)){
    const output=nativeStackWords(bytes(raw,0x14,20));const returned=world.playNativeWaveMixer42f840===undefined?createNativeWaveMixer(world).play(mixer,output,wave,fx,owner,0):call('playNativeWaveMixer42f840',mixer,output,wave,fx,owner,0);
    for(let i=0;i<5;i++)words[i]=returned[i];
   }
   const result=Array.from(words).slice(0,5);active=false;destroy(wave);heap.releaseStackStorage(raw);return result;
  }catch(error){if(Number.isInteger(error?.nativeCode)||error instanceof NativeSoundNameError){if(active)destroy(wave);heap.releaseStackStorage(raw);}throw error;}
 }
 return {project,construct,destroy,parse,load,assign,play};
}
