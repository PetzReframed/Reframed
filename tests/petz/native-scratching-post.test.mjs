import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction} from '../../web/petz/native-family-room-toy-construction.js';
import {createNativeFamilyRoomToyInitialization} from '../../web/petz/native-family-room-toy-initialization.js';
import {createNativeSpriteBoundary} from '../../web/petz/native-sprite-boundary.js';
import {createNativeToySceneMembership} from '../../web/petz/native-toy-scene-membership.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {constructNativeSpriteReference,createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
import {NATIVE_LEDGE_REFERENCE_TABLE} from '../../web/petz/native-alpo-physics-area.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';

for(const name of ['Burlap Scratching Post','Wool Scratching Post'])test(`${name} owns one moving approach boundary and repairs only original unset sharpenability`,()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};let draws=0;world.nextRandom=()=>{draws++;return 0;};
 const module=inventory.find(m=>m.container===`Toyz/${name}.toy`),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),s=actor.execution,api=createNativeFamilyRoomToyInitialization(world),baseline=heap.diagnostics().heapAllocations;
 api.properties(actor,s.field0,1,null);assert.equal(s.field3b50,100);assert.equal(draws,6);
 Object.assign(s,{field140:120,field144:180,field148:210,field14c:350});api.invoke(actor,s.field0,0x1ac,0);
 const boundary=s.field3678;assert.ok(boundary);assert.deepEqual([boundary.fieldc,boundary.field10,boundary.field14,boundary.field18,boundary.flag28,boundary.flag29],[120,180,210,181,0,1]);assert.equal(heap.diagnostics().heapAllocations,baseline+2);
 const approach=constructNativeSpriteReference({});approach.field0=NATIVE_LEDGE_REFERENCE_TABLE;approach.fieldc=boundary;createNativeReferenceLink(world).link(approach,boundary);
 Object.assign(s,{field140:420,field144:280,field148:510,field14c:450});api.invoke(actor,s.field0,0x1ac,0);
 assert.ok(s.field3678===boundary);assert.deepEqual([boundary.fieldc,boundary.field10,boundary.field14,boundary.field18],[420,280,510,281]);assert.equal(heap.diagnostics().heapAllocations,baseline+2);
 const film=world.allocateNativePetConstruction(0x150);s.field3c24=createNativeHeapRecordViews(heap,film).record(0,0x150);s.flag3690=1;
 world.stepNativeToyFilmstrip435da0=(_film,rect)=>{Object.assign(rect,{field0:320,field4:230,field8:415,fieldc:405});return 1;};
 world.dispatchNativeAlpoDrawPoint=(_actor,_table,slot)=>{assert.ok(slot===0x4c||slot===0x208);};
 createNativeToySceneMembership(world).refresh(actor);
 assert.ok(s.field3678===boundary);assert.deepEqual([boundary.fieldc,boundary.field10,boundary.field14,boundary.field18],[320,230,415,231],'actual refresh publishes new SPR bounds before post FixRects');
 assert.ok(approach.fieldc===boundary,'live approach reference survives movement');assert.equal(boundary.field20,0,'approach reference uses the weak head, not the rider notification vector');
 s.field3c24=null;world.freeNativePetConstruction(film);
 s.field3b50=-1;api.properties(actor,s.field0,0,null);assert.equal(s.field3b50,100);
 for(const value of [0,49,60,90]){s.field3b50=value;api.properties(actor,s.field0,0,null);assert.equal(s.field3b50,value);}
 assert.equal(draws,6);createNativeSpriteBoundary(world).replace(actor,null);assert.equal(approach.fieldc,null);assert.equal(heap.diagnostics().heapAllocations,baseline);assert.equal(heap.stackDiagnostics().frames,0);
});

test('failed native post boundary construction frees its unpublished owner',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},module=inventory.find(m=>m.container==='Toyz/Wool Scratching Post.toy'),actor=createNativeFamilyRoomToyConstruction(world).construct(world.allocateNativePetConstruction(0x3c74),module),baseline=heap.diagnostics().heapAllocations,allocate=world.allocateNativePetConstruction,error={nativeCode:9};
 world.allocateNativePetConstruction=n=>{if(n===1)throw error;return allocate(n);};
 assert.throws(()=>createNativeFamilyRoomToyInitialization(world).invoke(actor,actor.execution.field0,0x1ac,0),e=>e===error);
 assert.equal(actor.execution.field3678,0);assert.equal(heap.diagnostics().heapAllocations,baseline);assert.equal(heap.stackDiagnostics().frames,0);
});
