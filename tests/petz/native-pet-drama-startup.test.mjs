import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativePetDramaStartup } from '../../web/petz/native-pet-drama-startup.js';
function fixture() {
  const allocations=[],freed=[];
  const heap=createNativeRuntimeMemory({allocateBytes:size=>{const bytes=new Uint8Array(size).fill(0xa5);allocations.push(bytes);return bytes;}});
  const world={...heap.hostServices,freeNativePetConstruction(pointer){freed.push(pointer);heap.hostServices.freeNativePetConstruction(pointer);}};
  const vector={field0:null,field4:0,field8:0},actor={execution:{field4bc0:vector}};
  return {heap,world,vector,actor,allocations,freed,api:createNativePetDramaStartup(actor,world)};
}
function row(f,index) {
  const view=createNativeHeapRecordViews(f.heap,f.vector.field0);
  view.pointers.add(index*32);view.pointers.add(index*32+8);
  return view.record(index*32,32);
}
test('Drama startup constructs three raw records and balances growth/zero-sized temporary owners',()=>{
  const f=fixture();f.api.initialize();
  assert.deepEqual([f.vector.field4,f.vector.field8],[3,4]);
  assert.deepEqual([0,1,2].map(i=>[row(f,i).field4,row(f,i).field14,row(f,i).field18,row(f,i).field1c]),
    [[0,30,1,4],[1,240,5,8],[2,60,0,1]]);
  assert.ok([0,1,2].every(i=>row(f,i).field0.address===0x5b6824));
  assert.deepEqual(f.allocations.map(a=>a.length),[0,32,0,64,0,0,128,0,0,0]);
  assert.deepEqual(f.heap.diagnostics(),{heapAllocations:4,globalAllocations:0,globalLocks:0,allocatedBytes:128});
  assert.ok(f.vector.field0.subarray(96).every(b=>b===0xa5),'unused capacity is not constructed');
});
test('append growth copies owned integer vectors but clears uncopied trailing fields',()=>{
  const f=fixture();const first=f.api.append(f.vector);
  first.field4=77;first.field14=23;first.field18=91;first.field1c=92;
  const oldZero=first.field8.field0;f.world.freeNativePetConstruction(oldZero);
  const values=f.world.allocateNativePetConstruction(8);new DataView(values.buffer).setInt32(0,-17,true);new DataView(values.buffer).setInt32(4,99,true);
  first.field8.field0=values;first.field8.field4=2;first.field8.field8=2;
  f.api.append(f.vector);
  const moved=row(f,0),pointer=moved.field8;
  assert.deepEqual([moved.field4,moved.field14,moved.field18,moved.field1c],[77,23,0,0]);
  assert.notEqual(pointer,values);assert.deepEqual([...new Int32Array(pointer.buffer,pointer.byteOffset,2)],[-17,99]);
  assert.throws(()=>f.heap.bytes(values),/freed/);
});
test('reinitialization appends three entries then rewrites the first three fixed slots',()=>{
  const f=fixture();f.api.initialize();f.api.initialize();
  assert.equal(f.vector.field4,6);assert.equal(f.vector.field8,8);
  assert.deepEqual([3,4,5].map(i=>[row(f,i).field4,row(f,i).field14,row(f,i).field18,row(f,i).field1c]),
    [[0,60,0,0],[1,60,0,0],[2,60,0,0]]);
  assert.deepEqual([0,1,2].map(i=>row(f,i).field14),[30,240,60]);
});
test('allocation callback observes committed capacity and failure keeps native prefix',()=>{
  const f=fixture();f.world.allocateNativePetConstruction=size=>{
    assert.equal(size,32);assert.equal(f.vector.field8,1);assert.equal(f.vector.field4,0);
    throw new Error('allocator stopped');
  };
  assert.throws(()=>f.api.append(f.vector),/allocator stopped/);
  assert.deepEqual(f.vector,{field0:null,field4:0,field8:1});
});
test('known destructor frees nested storage before outer allocation during growth',()=>{
  const f=fixture();const first=f.api.append(f.vector),outer=f.vector.field0,inner=first.field8.field0;
  f.api.append(f.vector);assert.deepEqual(f.freed,[inner,outer]);
});
test('native unwind destroys the completed temporary but preserves the published vector prefix',()=>{
  const f=fixture(),allocate=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=size=>{
    if(size===32)throw Object.assign(new Error('native allocation'),{nativeCode:42});
    return allocate(size);
  };
  assert.throws(()=>f.api.initialize(),/native allocation/);
  assert.equal(f.vector.field8,1);assert.equal(f.vector.field4,0);
  assert.equal(f.heap.diagnostics().heapAllocations,0);
});

test('Drama destruction releases all live rows and vector backing without resetting count',()=>{
 const f=fixture();f.api.initialize();const backing=f.vector.field0;
 const expected=[0,1,2].map(i=>row(f,i).field8);f.freed.length=0;
 f.api.destroyVector();
 assert.deepEqual(f.freed,[...expected,backing]);
 assert.equal(f.vector.field0,null);assert.equal(f.vector.field4,3);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
