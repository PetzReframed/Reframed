import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeCaseStartup} from '../../web/petz/native-case-startup.js';
import {createNativeCaseConstruction} from '../../web/petz/native-case-construction.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),exits=[],world={...heap.hostServices,nextRandom:()=>0,registerNativeExitHandler:f=>exits.push(f),getNativeCaseStartupStackBytes:n=>new Uint8Array(n),resolveReferenceLinkHead(actor,offset){assert.equal(offset,0x43b0);return actor.execution.field43b0;}},api=createNativeCaseStartup(world,heap.registerStaticStorage(new Uint8Array(16)));api.initialize();return{heap,world,api,exits,make:()=>createNativeCaseConstruction(world).construct(world.allocateNativePetConstruction(0x43bc))};}
test('the four static Case globals share live pointer words with the published reference',()=>{
 const {world,heap,api}=fixture(),raw=heap.owner(api.reference);
 const names=['global66ab48','global66ab4c','global66ab50','global66ab54'];
 for(const [index,name]of names.entries()){
  const value={},next={};
  world[name]=value;
  assert.equal(heap.readPointer(raw,index*4),value);
  heap.writePointer(raw,index*4,next);
  assert.equal(world[name],next);
 }
});
test('Case static owner publishes shared pointer words and relinks real displaced heads; exit retires without deleting actor',()=>{const f=fixture(),a=f.make(),b=f.make();f.api.publish(a);const ah=f.world.resolveReferenceLinkHead(a,0x43b0);assert.equal(ah.field4,f.api.reference);assert.equal(f.world.global66ab54,a);f.api.publish(a);assert.equal(ah.field4,f.api.reference);f.api.publish(b);assert.equal(ah.field4,ah);const bh=f.world.resolveReferenceLinkHead(b,0x43b0);assert.equal(bh.field4,f.api.reference);const n=f.heap.diagnostics().heapAllocations;f.exits[0]();assert.equal(bh.field4,bh);assert.equal(f.api.reference.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(f.world.global66ab54,b);assert.equal(f.heap.diagnostics().heapAllocations,n);});
test('startup captures temporary target before ID mapping mutates global owner',()=>{const f=fixture(),other=f.make();let initialized;f.world.mapNativeLoadInfoId=id=>{assert.equal(id,1000);const target=f.world.global66ab54,head=f.world.resolveReferenceLinkHead(target,0x43b0);assert.notEqual(head.field4,f.api.reference);f.api.publish(other);return 1007;};f.world.initializeNativeCase=(a,id)=>{initialized=a;assert.equal(id,1007);assert.notEqual(a,other);};const actor=f.api.start();assert.equal(actor,initialized);assert.equal(f.world.global66ab54,other);const head=f.world.resolveReferenceLinkHead(actor,0x43b0);assert.equal(head.field4,head);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('native initializer failure retires temporary while retaining published actor and owned constructor allocations',()=>{const f=fixture(),error=Object.assign(Error('initialization'),{nativeCode:9});f.world.mapNativeLoadInfoId=()=>1000;f.world.initializeNativeCase=()=>{throw error;};assert.throws(()=>f.api.start(),e=>e===error);const actor=f.world.global66ab54,head=f.world.resolveReferenceLinkHead(actor,0x43b0);assert.equal(head.field4,f.api.reference);assert.equal(f.api.reference.field4,head);assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(f.heap.bytes(f.heap.owner(actor.execution)).length===0x43bc);});

test('separate CRT and Oberon API projections retain canonical intrusive reference identity',()=>{const f=fixture(),storage=f.heap.bytes(f.api.reference),other=createNativeCaseStartup(f.world,storage.subarray(0));assert.equal(other.reference,f.api.reference);assert.equal(other.reference.field4,other.reference);const actor=f.make();other.publish(actor);assert.equal(f.world.resolveReferenceLinkHead(actor,0x43b0).field4,f.api.reference);f.api.publish(null);assert.equal(other.reference.field4,other.reference);assert.equal(f.world.global66ab54,null);});
