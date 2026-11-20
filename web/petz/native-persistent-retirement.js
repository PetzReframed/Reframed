import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';

// Persist-on-delete Hosts retire their saved toys through Crib. Retain the
// saving intent on those exact actors until destruction or canceled removal;
// do not change the shell's shutdown flag or the native deferred-delete order.
const marked=new WeakMap();
export function nativePersistentRetirement(actor){return marked.has(actor);}
export function markNativePersistentRetirement(actor){
 if(marked.has(actor))return;
 const heap=nativeRuntimeMemoryFor(actor);let aliases=[actor];
 if(heap){
  const owner=heap.owner(actor),canonical=createNativeActorStorage(heap,owner);
  if(actor===canonical||actor===owner||actor===canonical.backing)aliases=[...new Set([canonical,owner,canonical.backing].filter(alias=>alias!==null&&(typeof alias==='object'||typeof alias==='function')))];
 }
 for(const alias of aliases)marked.set(alias,aliases);
}
export function clearNativePersistentRetirement(actor){
 const aliases=marked.get(actor);if(aliases)for(const alias of aliases)marked.delete(alias);
}
