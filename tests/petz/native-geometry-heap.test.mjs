import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeHeapRecordViews } from "../../web/petz/native-actor-storage.js";
import { prepareNativeBallzStorage } from "../../web/petz/native-ballz-storage.js";
import { createNativeGeometryRebuild } from "../../web/petz/native-geometry-rebuild.js";
function fixture() {
  const heap = createNativeRuntimeMemory({ allocateBytes: size => new Uint8Array(size).fill(0xa5) });
  const alloc = heap.hostServices.allocateNativePetConstruction;
  const make = () => prepareNativeBallzStorage(heap, alloc(0xb220));
  const node=make(), next=make(), actor={}, events=[];
  node.field4=next; next.field4=node; node.fieldc=node;next.fieldc=node;
  node.field15c=0;next.field15c=0;node.field164={name:"first"};next.field164={name:"second"};
  node.field150=2;node.field9214=50;node.field10c4=0;node.field10c8=0;
  for(let i=0;i<4;i++)node.field10cc[i]=createNativeHeapRecordViews(heap,alloc(0x144)).record(0,0x144);
  const linez={fieldc:0,field8:2,field1510c:0,field8bc:{},field3218:null,
    field118f0:50,field118ec:100,field118f8:0,field118f4:50,
    field74:[8,6],field1d270:[12,13]};
  const header=new Uint8Array(0x2a), data=new DataView(header.buffer);
  data.setInt16(0x26,20,true);data.setInt16(0x28,40,true);
  const master={};
  const world={
    getRawFrameNode:()=>assert.fail("raw pointer must not use a string lookup"),
    lockNativeBallzHeader:(a,resource)=>{events.push(["lock",resource]);return header;},
    unlockNativeBallzHeader:(a,resource)=>events.push(["unlock",resource]),
    loadBallzHeader:(a,receiver)=>{assert.equal(receiver,node);events.push(["header"]);},
    rebuildLinezBallMap:(a,receiver,map)=>{assert.equal(receiver,node);assert.equal(map,linez.field8bc);},
    getGlobalBallGroupMaster:()=>master,
    loadTextures:(a,receiver,clothesOnly)=>{assert.equal(receiver,node);events.push(["textures",clothesOnly]);},
  };
  return {heap,node,next,actor,events,linez,world,master,api:createNativeGeometryRebuild(actor,world)};
}
test("raw Ballz pointer ring composes purge, header sizes, base/added mods and invalidation",()=>{
  const f=fixture();f.api.reload(f.node,f.linez);
  assert.deepEqual(f.events.map(x=>x[0]),["lock","unlock","lock","unlock","header","lock","unlock","textures"]);
  assert.equal(f.node.field184,f.linez);assert.equal(f.heap.readPointer(f.node,0x184),f.linez);
  assert.deepEqual([...f.node.field188.slice(0,2)],[30,20]);
  assert.deepEqual([...f.node.field9218.slice(0,2)],[12,13]);
  assert.equal(f.node.field988[0],100);assert.equal(f.node.field988[15],-1);
  assert.equal(f.node.field180,f.master);
  for(const frame of f.node.field10cc){assert.equal(frame.field130,0);assert.equal(frame.field10,-1);}
  assert.equal(f.node.field9a20[511],511);
});
test("raw ring follows callback-mutated next pointers and compares equivalent heap aliases",()=>{
  const f=fixture(),alias=createNativeHeapRecordViews(f.heap,f.node).record(0,f.node.length);
  let calls=0;
  f.world.purgeAllBallData=(actor,receiver)=>{
    calls++; assert.equal(receiver,f.node);
    receiver.field4=alias;
  };
  f.api.reload(f.node,f.linez);assert.equal(calls,1);
});
test("raw pointer failure retains preceding native purges and does not assign new LnZ",()=>{
  const f=fixture(),old={old:true};f.node.field184=old;
  f.world.purgeAllBallData=(actor,receiver)=>{receiver.field4=null;};
  assert.throws(()=>f.api.reload(f.node,f.linez),/live node/);
  assert.equal(f.node.field184,old);
  f.heap.hostServices.freeNativePetConstruction(f.node);
  assert.throws(()=>f.api.clothesChanged(f.node),/freed/);
});
import { createNativeRawMemory } from "../../web/petz/native-raw-memory.js";
import { createNativeMemoryDestruction } from "../../web/petz/native-memory-destruction.js";
import { NATIVE_RESOURCE_LIBRARY_BASE_VTABLE } from "../../web/petz/native-resource-library.js";
test("known XMemory deleting default frees backing, known library and actual heap receiver",()=>{
  const f=fixture(),world={...f.heap.hostServices,getShlGlobals:()=>null};
  world.freeNativeResourceLibraryObject=world.freeNativePetConstruction;
  const raw=world.allocateNativePetConstruction(0x20),memory=createNativeRawMemory(world);
  memory.construct(raw);memory.allocate(raw,20,0);memory.lock(raw,0,0);
  const library=createNativeHeapRecordViews(f.heap,world.allocateNativePetConstruction(4)).record(0,4);
  library.field0=NATIVE_RESOURCE_LIBRARY_BASE_VTABLE;raw.field1c=library;
  const baseline=f.heap.diagnostics();
  assert.equal(createNativeMemoryDestruction(world).deleteMemory(raw,1),raw);
  assert.throws(()=>f.heap.bytes(raw),/freed/);assert.throws(()=>f.heap.bytes(library),/freed/);
  const after=f.heap.diagnostics();
  assert.equal(after.globalLocks,baseline.globalLocks-1);
  assert.equal(after.globalAllocations,baseline.globalAllocations-1);
  assert.equal(after.heapAllocations,baseline.heapAllocations-2);
});
