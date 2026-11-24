import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {NATIVE_AREA_SURFACE_MAP_TABLE} from './native-area-surface-map.js';
// Full4eaee0..4eafed constructor and4eb230..4eb325 setter. The original
// constructor loses its zero-filled temporary buffers after the setter copies
// them. Release those private inputs after a successful copy; see petz/engine/bugs/original/empty-surfacemap-leaks-its-temporary-buffers.md.
export function createNativeSurfaceMapAllocation(world){
 const call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native SurfaceMap allocation requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native SurfaceMap allocation requires synchronous ${name}.`);return r;},nil=x=>x===null||x===0;
 const bytes=p=>{const heap=nativeRuntimeMemoryFor(p);if(!heap)throw Error('Native SurfaceMap allocation requires actual shared bytes.');return heap.bytes(p);};
 function storage(raw){const heap=nativeRuntimeMemoryFor(raw),views=createNativeHeapRecordViews(heap,raw);for(const o of [0,8,24,28])views.pointers.add(o);return views.record(0,32);}
 function malloc(size){return call('allocateNativePetConstruction',size>>>0);}
 function copy(destination,source,count){const to=bytes(destination),from=bytes(source),output=new DataView(to.buffer,to.byteOffset,to.length),input=new DataView(from.buffer,from.byteOffset,from.length);let i=0;for(;i+4<=count;i+=4)output.setUint32(i,input.getUint32(i,true),true);for(;i<count;i++)output.setUint8(i,input.getUint8(i));}
 function set(map,width,height,depth,pixels,horizon,lowest){
  if(depth>0)map.field14=depth;if(width>0)map.fieldc=width;if(height>0)map.field10=height;
  if(!nil(pixels)){if(!nil(map.field8))call('freeNativePetConstruction',map.field8);const replacement=malloc(Math.imul(map.field10,map.fieldc)),count=Math.imul(map.field10,map.fieldc);map.field8=replacement;copy(replacement,pixels,count>>>0);}
  if(!nil(horizon)){map.field4=-1;if(!nil(map.field18))call('freeNativePetConstruction',map.field18);const replacement=malloc(map.field10<<2),count=map.field10<<2;map.field18=replacement;copy(replacement,horizon,count>>>0);}
  if(!nil(lowest)){if(!nil(map.field1c))call('freeNativePetConstruction',map.field1c);const replacement=malloc(map.field10<<2),count=map.field10<<2;map.field1c=replacement;copy(replacement,lowest,count>>>0);}
 }
 function construct(raw,width,height,depth,pixels=null,horizon=null,lowest=null){
  const map=storage(raw);map.field4=-1;for(const field of ['field8','fieldc','field10','field14','field18','field1c'])map[field]=0;map.field0=NATIVE_AREA_SURFACE_MAP_TABLE;
  let zeroPixels=null,zeroHorizon=null;
  if(nil(pixels)){const count=Math.imul(width,height);zeroPixels=malloc(count);bytes(zeroPixels).fill(0,0,count>>>0);}
  if(nil(horizon)){const count=height<<2;zeroHorizon=malloc(count);bytes(zeroHorizon).fill(0,0,count>>>0);}
  let zeroLowest=null,actualLowest=lowest;if(nil(lowest)){const count=height<<2;zeroLowest=actualLowest=malloc(count);bytes(actualLowest).fill(0,0,count>>>0);}
  set(map,width,height,depth,nil(pixels)?zeroPixels:pixels,nil(horizon)?zeroHorizon:horizon,actualLowest);
  for(const temporary of [zeroPixels,zeroHorizon,zeroLowest])if(!nil(temporary))call('freeNativePetConstruction',temporary);
  return map;
 }
 return{construct,set};
}
