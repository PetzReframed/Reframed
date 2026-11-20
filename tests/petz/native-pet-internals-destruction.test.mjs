import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativePetConstruction} from '../../web/petz/native-pet-construction.js';
import {createNativePetInternalsDestruction} from '../../web/petz/native-pet-internals-destruction.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
 const world={...heap.hostServices,nextUnixTime:()=>123,nextRandom:()=>20,getNativeNullSprite:()=>null,
  resolveReferenceLinkHead:(actor,offset)=>actor.execution['field'+offset.toString(16)]};
 const actor=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');
 createNativePetConstruction(actor,world).construct(1);
 return{heap,world,actor,ops:createNativePetInternalsDestruction(world)};
}
test('constructed PetzInternals releases both native vectors and all embedded reference rings',()=>{
 const f=fixture(),s=f.actor.execution,before=f.heap.diagnostics().heapAllocations;
 const head={};head.field4=head;head.field8=head;
 const refs=[s.field3ea4.field8,s.field3ea4.field18,...[0x3ed8,0x3ee8,0x3ef8,0x3f08,0x3f18,0x3f28,0x48b0,0x48c0,0x48d0].map(n=>s['field'+n.toString(16)])];
 const links=createNativeReferenceLink(f.world),payload={};
 for(const r of refs){r.fieldc=payload;links.link(r,head);}
 f.ops.destroy(f.actor);
 assert.equal(head.field4,head);assert.equal(head.field8,head);
 for(const r of refs){assert.equal(r.field4,r);assert.equal(r.field8,r);assert.equal(r.fieldc,payload);}
 assert.equal(s.field48e0.field0,null);assert.equal(s.field48ec.field0,null);
 assert.equal(f.heap.diagnostics().heapAllocations,before-2);
});
test('reference vector traverses captured rows but frees the live replacement pointer',()=>{
 const f=fixture(),raw=[constructNativeSpriteReference({}),constructNativeSpriteReference({})],v={field0:raw,field4:2};
 const replacement=f.world.allocateNativePetConstruction(4),seen=[];
 raw[0].field0={};raw[1].field0={};
 f.world.destroyRetainedReference=(r,flags)=>{seen.push(r);assert.equal(flags,0);v.field0=replacement;v.field4=0;};
 f.ops.vector(v);assert.deepEqual(seen,raw);assert.equal(v.field0,null);assert.throws(()=>f.heap.bytes(replacement),/freed/);
});
test('native first-vector failure unwinds later members while host failure retains their original prefix',()=>{
 for(const nativeCode of [undefined,23]){
  const f=fixture(),s=f.actor.execution,before=f.heap.diagnostics().heapAllocations;
  const failed=constructNativeSpriteReference({});failed.field0={};s.field48ec.field0=[failed];s.field48ec.field4=1;
  const error=Object.assign(Error('virtual row'),{nativeCode});f.world.destroyRetainedReference=()=>{throw error;};
  assert.throws(()=>f.ops.destroy(f.actor),e=>e===error);
  assert.equal(s.field48ec.field0[0],failed);
  assert.equal(f.heap.diagnostics().heapAllocations,before-(nativeCode?1:0));
  if(nativeCode)assert.equal(s.field48e0.field0,null);else assert.notEqual(s.field48e0.field0,null);
 }
});
