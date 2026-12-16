import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAdjectivePredicate} from '../../web/petz/native-adjective-predicate.js';
function fixture(mode=0){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeAdjectivePredicate(world),raw=world.allocateNativePetConstruction(0x34),r=api.construct(raw,mode),actor={execution:{field0:{address:1}}};world.invokeNativeAdjectivePredicateActorVirtual=(_a,_t,slot)=>slot===0x68?0:10;return{heap,world,api,r,raw,actor};}
test('real three-vector growth stores independent columns and destruction retires only their owners',()=>{const f=fixture();for(let i=0;i<5;i++)f.api.append(f.r,i,3,20+i);assert.deepEqual([f.r.field14,f.r.field20,f.r.field2c],[5,5,5]);assert.deepEqual([f.r.field18,f.r.field24,f.r.field30],[8,8,8]);assert.equal(f.api.test(f.r,f.actor),f.actor);const owners=[f.r.field10,f.r.field1c,f.r.field28];f.api.destroy(f.r);for(const p of owners)assert.throws(()=>f.heap.bytes(p));assert.equal(f.heap.bytes(f.raw).length,0x34);assert.deepEqual([f.r.field10,f.r.field1c,f.r.field28],[null,null,null]);assert.equal(f.r.field14,5);});
test('AND OR NONE modes and all six signed comparisons retain native strict distance boundaries',()=>{for(const [op,threshold,result]of[[0,10,true],[1,11,false],[2,10,true],[3,10,false],[4,20,false],[4,19,true],[5,30,false],[5,29,true],[6,0,false]]){const f=fixture();f.api.append(f.r,8,op,threshold);assert.equal(f.api.compare(f.r,f.actor,0),result);f.r.fieldc=0;assert.equal(f.api.test(f.r,f.actor)!==null,result);f.r.fieldc=2;assert.equal(f.api.test(f.r,f.actor)!==null,!result);}const f=fixture(1);assert.equal(f.api.test(f.r,f.actor),null);f.api.append(f.r,1,0,9);f.api.append(f.r,1,0,10);assert.equal(f.api.test(f.r,f.actor),f.actor);});
test('comparison captures threshold allocation before actor callback but reads its live DWORD afterward',()=>{const f=fixture();f.api.append(f.r,1,0,10);const old=f.r.field28;f.world.invokeNativeAdjectivePredicateActorVirtual=(_a,_t,slot)=>{if(slot===0x68)return 0;const bytes=f.heap.bytes(old);new DataView(bytes.buffer,bytes.byteOffset,bytes.length).setInt32(0,11,true);f.r.field28=f.world.allocateNativePetConstruction(4);return 11;};assert.equal(f.api.compare(f.r,f.actor,0),true);});

test('each adjective column reads its pointer after the growth callbacks for that column',()=>{
 const {heap,world,api,r,actor}=fixture(),allocate=world.allocateNativePetConstruction;
 const inputs=[allocate(4),allocate(4),allocate(4)],values=[7,0,10];
 const word=p=>{const bytes=heap.bytes(p);return new DataView(bytes.buffer,bytes.byteOffset,bytes.length);};
 for(const p of inputs)word(p).setInt32(0,-1,true);
 let growth=0;
 world.allocateNativePetConstruction=size=>{
  assert.equal(size,4);
  word(inputs[growth]).setInt32(0,values[growth],true);
  growth++;
  return allocate(size);
 };
 api.appendPointers(r,...inputs);
 assert.equal(growth,3);
 assert.deepEqual([r.field10,r.field1c,r.field28].map(p=>word(p).getInt32(0,true)),values);
 assert.equal(api.test(r,actor),actor);
 api.destroy(r);
 for(const p of inputs)world.freeNativePetConstruction(p);
 assert.equal(heap.diagnostics().heapAllocations,1);
});

test('reconstructing a retired predicate in the same stack location preserves canonical self links',()=>{const f=fixture();f.api.append(f.r,7,0,7);f.api.destroy(f.r);const second=f.api.construct(f.raw,0);assert.equal(second,f.r);assert.equal(second.field4,second);assert.equal(second.field8,second);f.api.append(second,2,0,16);f.api.destroy(second);assert.equal(f.heap.diagnostics().heapAllocations,1);});
