import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePersonalityTraitDescriptor} from '../../web/petz/native-personality-trait-descriptor.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage,createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),alloc=heap.hostServices.allocateNativePetConstruction,personality=alloc(24),actor=createNativeActorStorage(heap,alloc(0x4be4),'pet'),attitudes=alloc(16),raw=alloc(41*32),values=nativeGenomeValues(raw,32),destination=createNativeHeapRecordViews(heap,alloc(32)).record(0,32,{unsigned:[28]});
 heap.writePointer(personality,20,actor);actor.execution.field4b64={field5bb80:attitudes,field5bb84:null};heap.writePointer(attitudes,4,raw);
 Object.assign(values[28],{field0:0x5b68a0,field4:72,field8:8,fieldc:100,flag10:1,flag11:7,flag12:0,field14:13,field18:1,field1c:0});
 heap.bytes(destination).fill(0xa5);destination.field0=0x5b6888;destination.field1c=4321;
 return{heap,actor,personality,values,destination,world:{nextMilliseconds:()=>17*120}};
}
test('learned attitude assignment decays the real source and preserves destination table, timestamp and padding',()=>{
 const f=fixture();assert.equal(createNativePersonalityTraitDescriptor(f.world).read(f.personality,28,f.destination),f.destination);
 assert.deepEqual([f.destination.field4,f.destination.field8,f.destination.fieldc,f.destination.flag10,f.destination.flag11,f.destination.field14,f.destination.field18],[72,8,100,1,7,11,1]);
 assert.equal(f.values[28].field14,11);assert.equal(f.values[28].field1c,180);assert.equal(f.destination.field1c,4321);assert.equal(f.destination.field0,0x5b6888);assert.equal(f.heap.bytes(f.destination)[19],0xa5);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('bitfield assignment leaves destination variation unchanged and consumes no time sample',()=>{
 const f=fixture();f.values[28].flag12=1;f.world.nextMilliseconds=()=>{throw Error('unexpected time');};createNativePersonalityTraitDescriptor(f.world).read(f.personality,28,f.destination);assert.equal(f.destination.field8,0xa5a5a5a5|0);assert.equal(f.destination.field14,13);assert.equal(f.destination.flag12,1);
});
test('source row is captured before decay callbacks replace the owner attitudes',()=>{
 const f=fixture();f.world.nextMilliseconds=()=>{f.actor.execution.field4b64.field5bb80=null;f.values[28].field4=81;return 17*120;};createNativePersonalityTraitDescriptor(f.world).read(f.personality,28,f.destination);assert.equal(f.destination.field4,81);assert.equal(f.destination.field14,11);
});
