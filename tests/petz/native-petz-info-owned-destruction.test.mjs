import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativeHeapRecordViews } from '../../web/petz/native-actor-storage.js';
import { createNativeGenomeStartup } from '../../web/petz/native-genome-startup.js';
import { createNativePetzInfoOwnedDestruction } from '../../web/petz/native-petz-info-owned-destruction.js';
function fixture() {
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),freed=[];
 const world={...heap.hostServices,nextRandom:()=>0,freeNativePetConstruction:p=>{freed.push(p);heap.hostServices.freeNativePetConstruction(p);}};
 const alloc=world.allocateNativePetConstruction,actor={execution:{field0:{address:0x5b7e28}}};
 const view=(raw,size)=>createNativeHeapRecordViews(heap,raw).record(0,size);
 const vector=(owner,offset,storage,count)=>{
  owner[`field${offset.toString(16)}`]=storage;
  owner[`field${(offset+4).toString(16)}`]=count;
  owner[`field${(offset+8).toString(16)}`]=count;
 };
 const trick=()=>{
  const raw=alloc(24),value=view(raw,24);
  vector(value,0,alloc(0),0);vector(value,12,alloc(0),0);
  return {raw,value};
 };
 const ancestry=()=>{
  const raw=alloc(0x34),value=view(raw,0x34);
  for(const offset of [0,4,8,12,16])value[`field${offset.toString(16)}`]=null;
  return {raw,value};
 };
 return {heap,freed,world,alloc,actor,view,vector,trick,ancestry,api:createNativePetzInfoOwnedDestruction(actor,world)};
}
test('populated trick-memory owns nested buffers, raw secondary records and reverse vector storage',()=>{
 const f=fixture(),raw=f.alloc(24),memory=f.view(raw,24),first=f.alloc(12),second=f.alloc(8);
 f.vector(memory,0,first,3);f.vector(memory,12,second,2);
 const entry=f.alloc(32),row=f.view(entry,32),nestedA=f.alloc(0),nestedB=f.alloc(12),rawRow=f.alloc(8);
 row.field8=nestedA;row.fieldc=17;row.field14=nestedB;row.field18=3;
 const pointers=f.heap.pointerWords(first);pointers[0]=null;pointers[1]=entry;pointers[2]=null;
 const other=f.heap.pointerWords(second);other[0]=rawRow;other[1]=null;
 assert.equal(f.api.deleteTrickMemory(raw,1),raw);
 assert.deepEqual(f.freed,[nestedB,nestedA,entry,rawRow,second,first,raw]);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('trick-memory state2 native unwind frees only active nested8 and outer vectors',()=>{
 for(const native of [false,true]) {
  const f=fixture(),raw=f.alloc(24),memory=f.view(raw,24),first=f.alloc(4),second=f.alloc(0);
  f.vector(memory,0,first,1);f.vector(memory,12,second,0);
  const entry=f.alloc(32),row=f.view(entry,32),nested8=f.alloc(0),nested14=f.alloc(4);
  row.field8=nested8;row.field14=nested14;f.heap.pointerWords(first)[0]=entry;
  const error=Object.assign(new Error('native free'),native?{nativeCode:5}:{}),free=f.world.freeNativePetConstruction;
  f.world.freeNativePetConstruction=p=>{if(p===nested14)throw error;free(p);};
  assert.throws(()=>f.api.deleteTrickMemory(raw),e=>e===error);
  assert.deepEqual(f.freed,native?[nested8,second,first]:[]);
  assert.equal(row.field14,nested14);assert.equal(row.field8,native?null:nested8);
  f.heap.bytes(entry);f.heap.bytes(raw);f.heap.bytes(nested14);
 }
});
test('ancestry releases strings before parent recursion and preserves scalar identity bytes',()=>{
 const f=fixture(),root=f.ancestry(),left=f.ancestry(),right=f.ancestry(),grand=f.ancestry();
 root.value.field0=left.raw;root.value.field4=right.raw;left.value.field4=grand.raw;
 const expected=[];
 for(const node of [root,left,grand,right]) {
  for(const offset of [8,12,16]) {const text=f.alloc(offset);node.value[`field${offset.toString(16)}`]=text;expected.push(text);}
  if(node===grand)expected.push(grand.raw,left.raw);
  if(node===right)expected.push(right.raw);
 }
 f.api.deleteAncestry(root.raw,0);
 assert.deepEqual(f.freed,expected);
 for(const offset of [0,4,8,12,16])assert.equal(root.value[`field${offset.toString(16)}`],null);
 assert.ok(root.raw.subarray(20).every(b=>b===0xa5));
 f.heap.bytes(root.raw);
});
test('PetzInfo owned phase composes actual trick, relationship, genome, descriptor and ancestry cleanup',()=>{
 const f=fixture(),info={};
 for(const offset of [0x5bb78,0x5bb7c,0x5bb80,0x5bb84,0x5bb88,0x5bb90,0x5bb94,0x5bbb4,0x5bbb8,0x5bbbc])info[`field${offset.toString(16)}`]=null;
 const trick=f.trick();info.field5bb78=trick.value;
 const manager=f.view(f.alloc(72),72);manager.field0={address:0x5bf454};manager.field4=manager;manager.field8=manager;
 for(const offset of [12,24,36,48,60])f.vector(manager,offset,f.alloc(0),0);
 info.field5bb7c=manager;
 const genomes=createNativeGenomeStartup(f.actor,f.world),genome=genomes.construct(f.alloc(24));
 info.field5bb88=genome;info.field5bb80=genomes.createSpriteAttitudes(genome);info.field5bb84=genomes.createBehaviorAttitudes(genome);
 info.field5bb94=f.ancestry().raw;info.field5bbb4=f.ancestry().raw;
 f.api.destroyOwnedRecords(info);
 assert.ok(Object.values(info).every(value=>value===null));
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('unknown owned virtual fails at reached slot after completed owners, without pretending full PetzInfo unwind',()=>{
 const f=fixture(),trick=f.trick(),unknown={field0:123},later={};
 const info={field5bb78:trick.value,field5bb7c:null,field5bb80:unknown,field5bb84:later};
 assert.throws(()=>f.api.destroyOwnedRecords(info),/deleteNativePetzInfoOwnedVirtual/);
 assert.equal(info.field5bb78,null);assert.equal(info.field5bb80,unknown);assert.equal(info.field5bb84,later);
 assert.equal(f.heap.diagnostics().heapAllocations,0);
});
