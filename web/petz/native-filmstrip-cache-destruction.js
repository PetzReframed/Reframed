import {initializeNativeFilmstripCache} from './native-filmstrip-loading.js';
import {createNativeSpriteLoading} from './native-sprite-loading.js';
import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';
// Complete process cache destructor4344b0..4345c1, registered by4345d0.
export function createNativeFilmstripCacheDestruction(world){
 const nil=x=>x===null||x===0,call=(name,...args)=>{if(typeof world[name]!=='function')throw Error(`Native filmstrip cache destruction requires ${name}.`);const r=world[name](...args);if(r?.then)throw Error(`Native filmstrip cache destruction requires synchronous ${name}.`);return r;};
 const free=p=>call('freeNativePetConstruction',p),sprite=createNativeSpriteLoading(world);
 function destroy(cache){
  const heap=nativeRuntimeMemoryFor(cache);if(!heap)throw Error('Native filmstrip cache destruction requires shared cache storage.');
  const bytes=call('getNativeFilmstripCacheDestructionStackBytes',12);if(!(bytes instanceof Uint8Array)||bytes.length!==12)throw Error('Native filmstrip cache destruction requires actual12-byte automatic storage.');
  const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(4);v.pointers.add(8);const local=v.record(0,12);local.field4=cache;local.field0=0;
  const entries=p=>Array.isArray(p)?p:heap.pointerWords(p),vectorFree=(owner,key)=>{const p=owner[key];if(!nil(p)){free(p);owner[key]=null;}};
  let stage=0;
  try{
   for(let index=0;index<cache.field4;){const entry=entries(cache.field0)[index];local.field8=entry;
    if(!nil(entry)){
     stage=1;const count=entry.field88>>>0;
     if(count>0){for(let i=0;i<(entry.field88>>>0);i++){const child=entries(entry.field84)[i];if(!nil(child)){sprite.destroy(child);free(child);}}index=local.field0;}
     //519180 is the original bare RET; these vector elements are pointers.
     entry.field88=0;stage=0;vectorFree(entry,'field84');free(entry);
    }
    index=(index+1)|0;local.field0=index;
   }
   const count=cache.field4,base=cache.field0;stage=-1;if(count!==0){const list=entries(base);for(let i=0;i<(count>>>0);i++)list[i]=null;}vectorFree(cache,'field0');heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode)){if(stage===1)vectorFree(local.field8,'field84');if(stage>=0)vectorFree(local.field4,'field0');heap.releaseStackStorage(raw);}throw error;}
 }
 return{destroy};
}
export function initializeNativeFilmstripCacheLifetime(world,memory){const cache=initializeNativeFilmstripCache(world,memory);if(typeof world.registerNativeExitHandler!=='function')throw Error('Native filmstrip cache requires CRT exit registration.');world.registerNativeExitHandler(()=>createNativeFilmstripCacheDestruction(world).destroy(cache));return cache;}
