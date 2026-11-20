import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePersonalityTraitScoring} from '../../web/petz/native-personality-trait-scoring.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=n=>heap.hostServices.allocateNativePetConstruction(n),personality=alloc(24),actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),attitudes=alloc(16),raw=alloc(3*32),values=nativeGenomeValues(raw,32);
 heap.writePointer(personality,20,actor);actor.execution.field4b64={field5bb84:attitudes};heap.writePointer(attitudes,4,raw);
 Object.assign(values[2],{field0:0x5b68a0,field4:72,field8:8,fieldc:100,flag10:1,flag11:7,flag12:0,field14:13,field18:90,field1c:123});
 const scratch=new Uint8Array(32).fill(0xa5),comparison=createNativeHeapRecordViews(heap,alloc(32)).record(0,32);Object.assign(comparison,{field0:0x5b68a0,field4:100,field8:75,field14:0,flag12:0});
 const world={getNativePersonalityTraitScoringStackBytes:n=>(assert.equal(n,32),scratch)};
 return{heap,personality,values,scratch,comparison,world,run:()=>createNativePersonalityTraitScoring(world).trait(personality,comparison,2)};
}
test('trait scoring copies the real attitude with reset modifier/duration and leaves source state unchanged',()=>{
 const f=fixture(),before=Array.from(f.heap.bytes(f.values[2]));f.world.compareNativePersonalityDataValue4be290=(value,comparison)=>{
  assert.equal(comparison,f.comparison);assert.deepEqual([value.field4,value.field8,value.fieldc,value.flag10,value.flag11,value.flag12,value.field14,value.field18,value.field1c],[72,8,100,1,7,0,0,60,123]);
  assert.deepEqual(Array.from(f.heap.bytes(value,19,1)),[0xa5]);return 67;
 };assert.equal(f.run(),67);assert.deepEqual(Array.from(f.heap.bytes(f.values[2])),before);assert.equal(new DataView(f.scratch.buffer).getUint32(0,true),0x5b6888);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('bitfield copy preserves uninitialized variation and comparison can observe exact scratch',()=>{
 const f=fixture();f.values[2].flag12=1;f.world.compareNativePersonalityDataValue4be290=value=>{assert.equal(value.field8,0xa5a5a5a5|0);return 100;};assert.equal(f.run(),100);
});
test('native comparison failure retires local value; missing host contract retains reached prefix',()=>{
 for(const native of[true,false]){const f=fixture(),error=Object.assign(Error('compare'),native?{nativeCode:4}:{});f.world.compareNativePersonalityDataValue4be290=()=>{throw error;};assert.throws(f.run,e=>e===error);assert.equal(f.heap.stackDiagnostics().frames,native?0:1);assert.equal(new DataView(f.scratch.buffer).getUint32(0,true),native?0x5b6888:0x5b68a0);}
});
test('default comparison scores the copied real attitude without decaying its original modifier',()=>{
 const f=fixture();assert.equal(f.run(),67);assert.equal(f.values[2].field14,13);assert.equal(f.values[2].field1c,123);assert.equal(f.heap.stackDiagnostics().frames,0);
});
