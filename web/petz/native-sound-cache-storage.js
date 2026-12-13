import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {nativeStackWords} from './native-stack-storage.js';

//42f520 uses name65b3a0 and buffer65b4c0: both are views of the static
//80*15c records beginning65b398. Mixer lifecycle exposes the latter view.
//This adapter owns no bytes and never initializes or clears a cache entry.
const caches=new WeakMap();
export function nativeSoundCacheStorage(globals){
 const pool=globals?.field65b4c0,heap=nativeRuntimeMemoryFor(pool?.[0]);
 if(!heap||pool.length!==80)throw Error('Native sound cache storage requires actual80-entry mixer pool.');
 const raw=heap.owner(pool[0]);
 if(heap.bytes(raw).length!==80*0x15c)throw Error('Native sound cache storage requires complete static allocation.');
 if(caches.has(raw))return {get count(){return globals.field65b390;},slots:caches.get(raw)};
 const views=createNativeHeapRecordViews(heap,raw),slots=[];
 for(let i=0;i<80;i++){
  const offset=i*0x15c+8;views.pointers.add(offset+0x120);
  const slot=views.record(offset,0x154);
  // Mixer writes can replace a name through another view. Reuse the decoded
  // string only while every byte, including the terminator, still agrees.
  let name='';
  Object.defineProperty(slot,'field0',{get(){
   const bytes=heap.bytes(raw);
   let n=0;
   while(n<name.length&&bytes[offset+n]===name.charCodeAt(n))n++;
   if(n===name.length&&bytes[offset+n]===0)return name;
   while(n<0x120&&bytes[offset+n]!==0)n++;
   if(n===0x120)throw Error('Native sound cache storage requires terminated slot name.');
   name=String.fromCharCode(...bytes.subarray(offset,offset+n));
   return name;
  }});
  Object.defineProperty(slot,'handle',{value:nativeStackWords(heap.bytes(raw,offset+0x138,20))});slots.push(slot);
 }
 caches.set(raw,slots);return {get count(){return globals.field65b390;},slots};
}
