import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeActorStorage} from './native-actor-storage.js';

// Host loading can assign a new live ID before InitToy reads the saved options.
// Keep the source identity only for that actor's synchronous initialization and
// nested load. Writes and destruction continue to use the live identity.
const actors=new WeakMap(),hosts=new WeakMap();
const privatePlants=new WeakSet();
function actorKey(actor){
 const heap=nativeRuntimeMemoryFor(actor);if(!heap)return actor;
 const owner=heap.owner(actor),canonical=createNativeActorStorage(heap,owner);
 return actor===canonical||actor===owner||actor===canonical.backing?canonical:actor;
}
export function nativeSavedToyReadIdentity(actor){return actors.get(actorKey(actor))??null;}
export function readingPrivateGardenPlant(actor){return privatePlants.has(actorKey(actor));}
export function withPrivateGardenPlant(actor,body){
 const key=actorKey(actor);privatePlants.add(key);
 try{return body();}finally{privatePlants.delete(key);}
}
export function nativeSavedHostReadName(host){return hosts.get(host)??null;}
export function withNativeSavedToyReadIdentity(actor,identity,body){
 if(actor.execution.field3694===identity.id)return body();
 const key=actorKey(actor),host=actor.execution.field3430,previous=actors.get(key),previousHost=hosts.get(host);
 const saved=Object.freeze({name:identity.name,id:identity.id});
 actors.set(key,saved);hosts.set(host,`${saved.name} ${saved.id}`);
 try{return body();}
 finally{
  if(previous===undefined)actors.delete(key);else actors.set(key,previous);
  if(previousHost===undefined)hosts.delete(host);else hosts.set(host,previousHost);
 }
}
