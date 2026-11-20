import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {nativePersistentRetirement,markNativePersistentRetirement,clearNativePersistentRetirement} from '../../web/petz/native-persistent-retirement.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const make=()=>{const raw=heap.hostServices.allocateNativePetConstruction(0x3d00),actor=createNativeActorStorage(heap,raw);return{raw,actor};};
 return{heap,make};
}
for(const useRaw of [false,true])test(`retirement follows exact allocation aliases, marked via ${useRaw?'raw':'canonical'} actor`,()=>{
 const{make}=fixture(),{actor,raw}=make(),{actor:other}=make();
 markNativePersistentRetirement(useRaw?raw:actor);
 assert.equal(nativePersistentRetirement(actor),true);assert.equal(nativePersistentRetirement(raw),true);
 assert.equal(nativePersistentRetirement(other),false);assert.equal(nativePersistentRetirement({backing:raw}),false);
 // Derived destructors publish base tables before saving their option keys.
 actor.execution.field0={address:0x5ab054};actor.execution.field3694=391;
 assert.equal(nativePersistentRetirement(actor),true);
 markNativePersistentRetirement(actor);clearNativePersistentRetirement(useRaw?actor:raw);
 assert.equal(nativePersistentRetirement(actor),false);assert.equal(nativePersistentRetirement(raw),false);
});
test('clearing a retired actor does not dereference freed native backing',()=>{
 const{heap,make}=fixture(),{actor,raw}=make();markNativePersistentRetirement(actor);
 heap.hostServices.freeNativePetConstruction(raw);
 assert.equal(nativePersistentRetirement(actor),true);clearNativePersistentRetirement(raw);
 assert.equal(nativePersistentRetirement(actor),false);assert.equal(nativePersistentRetirement(raw),false);
 const{actor:next}=make();assert.equal(nativePersistentRetirement(next),false);
});
test('foreign wrappers cannot mark a live actor through its backing property',()=>{
 const{make}=fixture(),{actor,raw}=make(),foreign={backing:raw};
 markNativePersistentRetirement(foreign);
 assert.equal(nativePersistentRetirement(actor),false);assert.equal(nativePersistentRetirement(raw),false);
 assert.equal(nativePersistentRetirement(foreign),true);clearNativePersistentRetirement(foreign);
 assert.equal(nativePersistentRetirement(foreign),false);
});
