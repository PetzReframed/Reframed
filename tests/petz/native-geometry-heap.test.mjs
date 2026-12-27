import test from "node:test";
import assert from "node:assert/strict";
import { createNativeRuntimeMemory } from "../../web/shared/native-runtime-memory.js";
import { createNativeHeapRecordViews } from "../../web/petz/native-actor-storage.js";
import { prepareNativeBallzStorage } from "../../web/petz/native-ballz-storage.js";
import { createNativeGeometryRebuild } from "../../web/petz/native-geometry-rebuild.js";
import { nativePetzInfoTraits } from "../../web/petz/native-petz-info-storage.js";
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
function petFixture() {
  const f=fixture(),alloc=f.heap.hostServices.allocateNativePetConstruction;
  const raw=alloc(9*0x2c),needs=nativePetzInfoTraits(raw),attitudes=alloc(12),values=alloc(22*32);
  const view=new DataView(values.buffer,values.byteOffset,values.byteLength);
  needs[2].field0={address:0x5a95bc};needs[2].field4=88;
  new DataView(attitudes.buffer,attitudes.byteOffset,12).setInt32(8,22,true);
  f.heap.writePointer(attitudes,4,values);
  view.setInt32(15*32+4,60,true);view.setInt32(15*32+0x14,20,true);
  const picture={},info={field1414:f.linez,field9b0:{field4:9,field0:raw},field5bb84:attitudes,field1404:picture};
  f.actor.execution={field0:{address:0x5b88c0},field3080:f.node,field4b64:info,field3e48:0};
  f.linez.field12104=[50,0];f.linez.field11904=[0,-10];
  return {...f,info,needs,picture,values};
}
test("a pet has its stored build before the first portrait and keeps it across clothing and age changes",()=>{
  const f=petFixture(),before=f.values.slice();
  f.api.reload(f.node,f.linez);
  // Metabolism 80 puts the upper threshold at 78. A need of 88 yields body size 72.
  assert.equal(f.node.field9214,72);
  assert.deepEqual([...f.node.field9218.slice(0,2)],[34,13]);
  assert.equal(f.actor.execution.field3e48,0);
  f.actor.execution.field3e48=88;
  f.linez.field1d270[0]=16;
  f.api.clothesChanged(f.node);
  assert.deepEqual([...f.node.field9218.slice(0,2)],[38,13]);
  f.linez.field12104[0]=25;
  f.api.reload(f.node,f.linez);
  assert.deepEqual([...f.node.field9218.slice(0,2)],[27,13]);
  assert.equal(f.needs[2].field4,88);
  assert.deepEqual(f.values,before);
  assert.equal(f.info.field1404,f.picture);
});
test("thin pets use the native null-attitudes default and a neutral need clears the offsets",()=>{
  const f=petFixture();f.info.field5bb84=null;f.needs[2].field4=0;
  f.api.reload(f.node,f.linez);
  assert.deepEqual([...f.node.field9218.slice(0,2)],[12,3]);
  f.needs[2].field4=65;
  f.api.clothesChanged(f.node);
  assert.deepEqual([...f.node.field9218.slice(0,2)],[12,13]);
});
test("unrelated actors, other bodies and incomplete pet records retain the native neutral initialization",()=>{
  for(const change of [
    f=>{f.actor.execution.field0={address:1};},
    f=>{f.actor.execution.field3080=f.next;},
    f=>{f.info.field1414={};},
    f=>{f.info.field9b0.field0=null;},
    f=>{f.info.field9b0.field0=f.heap.hostServices.allocateNativePetConstruction(8);},
    f=>{f.info.field5bb84=f.heap.hostServices.allocateNativePetConstruction(4);},
    f=>{f.heap.writePointer(f.info.field5bb84,4,f.heap.hostServices.allocateNativePetConstruction(32));},
  ]){
    const f=petFixture();change(f);
    f.api.reload(f.node,f.linez);
    assert.equal(f.node.field9214,50);
    assert.deepEqual([...f.node.field9218.slice(0,2)],[12,13]);
  }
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
