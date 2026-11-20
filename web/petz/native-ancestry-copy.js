import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
import {createNativePetzInfoOwnedDestruction} from './native-petz-info-owned-destruction.js';
// Ancestry copy constructor4eee00..4eef19 and recursive clone4eefa0..4ef0a5.
// Constructor strings are independently owned; parent pointers start null.
// Clone's sole unwind59c490 frees the52-byte receiver during construction,
// not strings already published by the constructor or successful parent nodes.
export function createNativeAncestryCopy(world){
 const call=(n,...a)=>{if(typeof world[n]!=='function')throw Error(`Native ancestry copy requires ${n}.`);const r=world[n](...a);if(r?.then)throw Error(`Native ancestry copy requires synchronous ${n}.`);return r;},nil=x=>x===null||x===0;
 const contexts=new WeakMap();
 function view(raw){const heap=nativeRuntimeMemoryFor(raw);if(!heap)throw Error('Native ancestry copy requires actual shared ancestry storage.');heap.bytes(raw,0,52);let views=contexts.get(raw);if(!views){views=createNativeHeapRecordViews(heap,raw);for(const o of[0,4,8,12,16])views.pointers.add(o);contexts.set(raw,views);}const result=views.record(0,52);if(raw instanceof Uint8Array){for(const key of ['field0','field4','field8','fieldc','field10','field14','field18','field2c','flag30','flag31'])if(!Object.hasOwn(raw,key))Object.defineProperty(raw,key,{get:()=>result[key],set:v=>{result[key]=v;}});if(!Object.hasOwn(raw,'field1c'))Object.defineProperty(raw,'field1c',{value:heap.bytes(raw,28,16)});}return result;}
 function bytes(raw){const h=nativeRuntimeMemoryFor(raw);if(!h)throw Error('Native ancestry copy requires actual shared string storage.');return h.bytes(raw);}
 function count(raw){const input=bytes(raw),end=input.indexOf(0);if(end<0)throw Error('Native ancestry copy requires terminated ANSI source.');return end+1;}
 function copyString(destination,source,n){for(let at=0;at<n;){const width=at+4<=n?4:1,from=bytes(source),to=bytes(destination);if(at+width>from.length||at+width>to.length)throw Error('Native ancestry copy requires native string backing.');to.set(from.slice(at,at+width),at);at+=width;}}
 function construct(raw,source){const out=view(raw),from=view(source);for(const k of['field0','field4','field8','fieldc','field10'])out[k]=null;out.field14=from.field14;out.field18=from.field18;for(const o of[0x1c,0x20,0x24,0x28])out['field'+o.toString(16)]=from['field'+o.toString(16)];out.field2c=from.field2c;out.flag30=from.flag30;out.flag31=from.flag31;
  for(const key of['field8','fieldc','field10']){const initial=from[key];if(nil(initial))continue;const allocation=call('allocateNativePetConstruction',count(initial));out[key]=allocation;const live=from[key],length=count(live);copyString(allocation,live,length);}return raw;
 }
 function clone(source){const raw=call('allocateNativePetConstruction',52);let result=null;
  if(!nil(raw)){try{result=construct(raw,source);}catch(error){if(Number.isInteger(error?.nativeCode))call('freeNativePetConstruction',raw);throw error;}}
  const from=view(source),first=from.field0;
  if(!nil(first)){const fresh=clone(first),out=view(result),old=out.field0;if(!nil(old)){createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(old);call('freeNativePetConstruction',old);out.field0=null;}const other=out.field4;out.field0=fresh;let generation;if(!nil(other)){const b=view(other).field2c,a=view(fresh).field2c;generation=(a>>>0)>(b>>>0)?a:b;}else generation=view(fresh).field2c;out.field2c=generation;out.field2c=(generation+1)|0;}
  const second=from.field4;
  if(!nil(second)){const fresh=clone(second),out=view(result),old=out.field4;if(!nil(old)){createNativePetzInfoOwnedDestruction(null,world).destroyAncestry(old);call('freeNativePetConstruction',old);out.field4=null;}const other=out.field0;out.field4=fresh;if(!nil(other)){const b=view(fresh).field2c,a=view(other).field2c;out.field2c=(a>>>0)>(b>>>0)?a:b;}else out.field2c=view(fresh).field2c;out.field2c=(out.field2c+1)|0;}
  return result;
 }
 return{construct,clone};
}
