import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeAreaSavedPets} from '../../web/petz/native-area-saved-pets.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {nativeOberonSceneReferences} from '../../web/petz/native-oberon-construction.js';
import {NATIVE_CASE_TABLES} from '../../web/petz/native-case-construction.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,global66a0e8:null,global66a0ec:0,global66a0f0:0,global66aacc:null,global66ab54:null};world.global66a0e8=world.allocateNativePetConstruction(1);world.resolveReferenceLinkHead=a=>a.head;return{heap,world,api:createNativeAreaSavedPets(world)};}
function pet(){const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return{head,field130:{field4:0},execution:{field0:{address:0x5b7e28},flag1c8:0,field3430:{flag8:0}}};}
test('empty native pet count preserves previous saved vector without reading missing globals',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),area=createNativeHeapRecordViews(heap,heap.hostServices.allocateNativePetConstruction(0x118)).record(0,0x118);area.field114=0;
 const world=new Proxy({},{get(_t,key){throw Error(`unexpected ${String(key)}`);}});
 assert.doesNotThrow(()=>createNativeAreaSavedPets(world).save(area));assert.equal(heap.stackDiagnostics().frames,0);
});
test('nonempty scene replaces owning snapshot and retires old actors before query',()=>{
 const f=fixture(),first=pet(),second=pet(),scene={field110:[first],field114:1,flag109:0};
 f.api.save(scene);assert.equal(f.world.global66a0ec,1);assert.equal(nativeOberonSceneReferences(f.world.global66a0e8)[0].fieldc,first);assert.notEqual(first.head.field4,first.head);
 const calls=[];f.world.invokeNativeAreaSavedPetVirtual=(actor,table,slot,value)=>{calls.push([actor,slot,value]);};scene.field110=[second];
 f.api.save(scene);assert.deepEqual(calls,[[first,0x6c,1]]);assert.equal(first.head.field4,first.head);assert.equal(nativeOberonSceneReferences(f.world.global66a0e8)[0].fieldc,second);
 assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('a later empty scene retains the last nonempty snapshot and its intrusive owner',()=>{
 const f=fixture(),actor=pet();f.api.save({field110:[actor],field114:1,flag109:0});const backing=f.world.global66a0e8,reference=actor.head.field4;
 f.api.save({field114:0});assert.equal(f.world.global66a0e8,backing);assert.equal(f.world.global66a0ec,1);assert.equal(actor.head.field4,reference);
});


test('attached Adoption callback receives the saved-object vector address rather than its backing',()=>{
 const f=fixture(),actor=pet(),area={field0:NATIVE_AREA_TABLES.root,field110:[actor],field114:1,flag109:0},adoption={execution:{field0:{address:123},field3b64:area}},vector={field0:f.world.allocateNativePetConstruction(128),field4:0,field8:8},calls=[];
 f.world.global66aacc=adoption;f.world.global66a110=vector.field0;f.world.getNativeAreaSavedObjectsVector=()=>vector;
 f.world.invokeNativeAreaSavedPetVirtual=(...args)=>calls.push(args);f.api.save(area);
 assert.equal(calls.length,1);assert.deepEqual(calls[0],[adoption,adoption.execution.field0,0x2d8,vector]);assert.notEqual(calls[0][3],f.world.global66a110);
});


test('case temporaries occupy original shared48-byte frame and retire their actual links',()=>{
 const f=fixture(),actor=pet(),area={field0:NATIVE_AREA_TABLES.root,field110:[actor],field114:1,flag109:0},caseActor=pet(),vector={field0:null,field4:0,field8:0};
 caseActor.execution.field3b64=area;f.world.global66ab54=caseActor;f.world.getNativeAreaSavedObjectsVector=()=>vector;
 let seen=0,outerOffset,lastOffset,automaticOwner;
 f.world.resolveReferenceLinkHead=a=>{if(a===caseActor){seen++;if(seen===2){outerOffset=f.heap.bytes(a.head.field4).byteOffset;automaticOwner=f.heap.owner(a.head.field4);}}return a.head;};
 f.world.invokeNativeAreaSavedPetVirtual=(a,t,slot,arg)=>{assert.equal(a,caseActor);assert.equal(slot,0x2e0);assert.equal(arg,vector);lastOffset=f.heap.bytes(a.head.field4).byteOffset;assert.equal(f.heap.owner(a.head.field4),automaticOwner);assert.equal(f.heap.stackDiagnostics().bytes,48);};
 f.api.save(area);assert.equal(seen,3);assert.equal(lastOffset-outerOffset,16);assert.equal(caseActor.head.field4,caseActor.head);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('canonical Case snapshot default retains its slot through the actual Area automatic references',()=>{
 const f=fixture(),actor=pet(),area={field0:NATIVE_AREA_TABLES.root,field110:[actor],field114:1,flag109:0},caseActor=pet();
 Object.assign(caseActor.execution,{field0:NATIVE_CASE_TABLES.root,field3b64:area,field3da4:actor,field3db4:null});
 const vector={field0:f.world.allocateNativePetConstruction(128),field4:0,field8:8};
 f.world.global66ab54=caseActor;f.world.getNativeAreaSavedObjectsVector=()=>vector;
 f.api.save(area);
 assert.equal(vector.field4,2);assert.equal(createNativeSocialCandidateQuery(f.world).refAt(vector.field0,0).fieldc,actor);
 assert.equal(caseActor.head.field4,caseActor.head);assert.equal(f.heap.stackDiagnostics().frames,0);
});
