import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeBallzInitialization} from '../../web/petz/native-ballz-initialization.js';
import {prepareNativeBallzStorage,nativeBallzFrameStorage} from '../../web/petz/native-ballz-storage.js';
import {createNativeBallzDestruction} from '../../web/petz/native-ballz-destruction.js';
import {createNativeHeapRecordViews,nativeActorRetainedView} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,constructNativeSpriteReference} from '../../web/petz/native-reference-link.js';

function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},node=prepareNativeBallzStorage(heap,world.allocateNativePetConstruction(0xb220));createNativeBallzInitialization(null,world).construct(node,null);return{heap,world,node,api:createNativeBallzDestruction(world)};}
test('complete constructed Ballz scalar deletion balances all native owners; mode zero leaves only receiver',()=>{
 for(const flags of [0,1]){const f=fixture();f.api.deleteBallz(f.node,flags);assert.equal(f.heap.diagnostics().heapAllocations,flags?0:1);assert.equal(f.heap.diagnostics().globalAllocations,0);if(flags)assert.throws(()=>f.heap.bytes(f.node),/freed/);else{assert.equal(f.node.field0.address,0x5a76ac);assert.equal(f.node.field168.field4,f.node.field168);}}
});
test('four-slot frame deletion frees geometry and each original wrapper in native order',()=>{
 const f=fixture(),events=[],free=f.world.freeNativePetConstruction,frames=[];
 for(const index of [0,2,3]){const raw=f.world.allocateNativePetConstruction(0x550);f.heap.bytes(raw).fill(0);const frame=nativeBallzFrameStorage(raw);frame.field544=f.world.allocateNativePetConstruction(48);frames.push([raw,frame.field544]);f.node.field10cc[index]=raw;}
 f.world.freeNativePetConstruction=p=>{events.push(p);free(p);};f.api.deleteBallz(f.node,1);
 assert.deepEqual(events.slice(0,6),frames.flatMap(([frame,geometry])=>[geometry,frame]));assert.equal(f.heap.diagnostics().heapAllocations,0);
});
test('native texture failure destroys base members but retains failed vector and receiver; host errors retain prefix only',()=>{
 for(const native of [true,false]){const f=fixture(),old=f.node.field10dc;f.world.freeNativePetConstruction(old);const vector=f.world.allocateNativePetConstruction(4),texture={field0:{address:77}};f.heap.writePointer(vector,0,texture);f.node.field10dc=vector;f.node.field10e0=1;f.node.field10e4=1;
  const error=Object.assign(Error('texture'),native?{nativeCode:5}:{});f.world.destroyNativeTexture=()=>{throw error;};assert.throws(()=>f.api.deleteBallz(f.node,1),e=>e===error);assert.equal(f.node.field10dc,vector);assert.equal(f.heap.readPointer(vector,0),texture);assert.equal(f.heap.diagnostics().heapAllocations,native?2:4);assert.equal(f.node.field0.address,native?0x5a76ac:0x5a955c);
 }
});
// The frame's retained list (+f4): its published row vector's row 0 reads back as the raw
// allocation. Row destruction keeps every ring write in the bytes.
test('retained frame rows are destroyed through the canonical row, never as plain properties of the raw vector',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0x550);f.heap.bytes(raw).fill(0);const frame=nativeBallzFrameStorage(raw);frame.field544=f.world.allocateNativePetConstruction(48);
 const owner=f.world.allocateNativePetConstruction(0x1c),list=nativeActorRetainedView(owner);constructNativeSpriteReference(list.fieldc);const rows=f.world.allocateNativePetConstruction(32);list.field0=rows;list.field4=2;list.field8=2;
 const v=createNativeHeapRecordViews(f.heap,rows);for(let o=0;o<32;o+=4)v.pointers.add(o);constructNativeSpriteReference(v.record(0,16));const second=constructNativeSpriteReference(v.record(16,16)),target=constructNativeSpriteReference({});createNativeReferenceLink(f.world).link(second,target);
 frame.fieldf4=f.heap.token(owner);f.node.field10cc[0]=raw;f.api.deleteBallz(f.node,1);
 for(const name of ['field4','field8'])assert.equal(Object.getOwnPropertyDescriptor(rows,name)?.value,undefined,name);assert.equal(target.field4,target);assert.equal(target.field8,target);assert.equal(f.heap.diagnostics().heapAllocations,0);
});
