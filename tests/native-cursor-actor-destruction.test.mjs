import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {constructNativeCursor,NATIVE_CURSOR_TABLES} from '../web/native-cursor-construction.js';
import {createNativeActorDeletion} from '../web/native-actor-deletion.js';
import {createNativeHeapRecordViews} from '../web/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../web/native-reference-link.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,getShlGlobals:()=>({flag2d:1}),global66a094:null,global66a810:{field50:0,field4c:null}},actor=constructNativeCursor(heap,world.allocateNativePetConstruction(0x3cdc),world);return{heap,world,actor,api:createNativeActorDeletion(world)};}
test('canonical Cursor actor deletes actual Alpo members and displaced observer head, preserving flag0 owner',()=>{for(const flags of[0,1]){const f=fixture(),ref=constructNativeSpriteReference(createNativeHeapRecordViews(f.heap,f.heap.registerStaticStorage(new Uint8Array(16))).record(0,16));ref.fieldc=f.actor;createNativeReferenceLink(f.world).link(ref,f.actor.execution.field3cd0);assert.equal(f.api.invoke(f.actor,NATIVE_CURSOR_TABLES.root,0,flags),f.actor);assert.equal(ref.field4,ref);assert.equal(ref.field8,ref);assert.equal(f.heap.diagnostics().heapAllocations,flags?0:1);if(!flags)assert.equal(f.heap.bytes(f.actor).length,0x3cdc);}});
test('Cursor copied table fails without deleting actual owner',()=>{const f=fixture(),before=f.heap.diagnostics().heapAllocations;assert.throws(()=>f.api.invoke(f.actor,{...NATIVE_CURSOR_TABLES.root},0,1),/captured table/);assert.equal(f.heap.diagnostics().heapAllocations,before);});
