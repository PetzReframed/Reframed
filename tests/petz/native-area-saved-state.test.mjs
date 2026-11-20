import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeAreaSavedState} from '../../web/petz/native-area-saved-state.js';
import {createNativeHartConstruction} from '../../web/petz/native-hart-construction.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';
import {createNativeReferenceLink} from '../../web/petz/native-reference-link.js';
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(165)}),exits=[],world={...heap.hostServices,registerNativeExitHandler:cb=>exits.push(cb),resolveReferenceLinkHead:(actor,offset)=>actor.execution[`field${offset.toString(16)}`]},raw=heap.registerStaticStorage(new Uint8Array(0x40).fill(165));raw[0]=0;
 const api=createNativeAreaSavedState(world,raw);api.bind();return{heap,world,exits,raw,api};
}
test('Area snapshot globals allocate two distinct zeroed capacities with live pointer/count projections',()=>{
 const f=fixture();f.api.initializePets();f.api.initializeObjects();
 assert.equal(f.exits.length,2);assert.notEqual(f.world.global66a0e8,f.world.global66a110);
 for(const v of [f.api.pets,f.api.objects]){assert.equal(v.field4,0);assert.equal(v.field8,8);assert.equal(f.heap.bytes(v.field0).length,128);assert.ok(f.heap.bytes(v.field0).every(x=>x===0));}
 assert.equal(f.world.getNativeAreaSavedObjectsVector(),f.api.objects);assert.equal(f.world.global66a110,f.api.objects.field0);
 f.world.global66a0ec=3;assert.equal(new DataView(f.raw.buffer).getInt32(0x10,true),3);
 new DataView(f.raw.buffer).setInt32(0x38,2,true);assert.equal(f.world.global66a114,2);
 assert.equal(f.raw[0],0);for(const [start,end]of[[1,12],[24,52]])assert.ok(f.raw.subarray(start,end).every(x=>x===165));
});
test('Area exit callbacks unlink actual actor references once without deleting the actor or resetting counts',()=>{
 const f=fixture();f.api.initializePets();f.api.initializeObjects();
 const actor=createNativeHartConstruction(f.world).construct(f.world.allocateNativePetConstruction(0x3f8c)),refs=createNativeReferenceLink(f.world),vectors=createNativeSocialCandidateQuery(f.world);
 const a=vectors.appendNull(f.api.pets),b=vectors.appendNull(f.api.objects);refs.assign(a,actor);refs.assign(b,actor);
 const head=actor.execution.field3f80;assert.notEqual(head.field4,head);
 f.exits[1]();assert.equal(f.world.global66a0dc,2);assert.equal(f.api.objects.field0,null);assert.equal(f.api.objects.field4,1);assert.notEqual(head.field4,head);
 f.exits[0]();assert.equal(f.world.global66a0dc,3);assert.equal(f.api.pets.field0,null);assert.equal(f.api.pets.field4,1);assert.equal(head.field4,head);assert.equal(head.field8,head);
 const before=f.heap.diagnostics();f.exits[0]();f.exits[1]();assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.bytes(actor).length,0x3f8c);
});
test('Area destructor captures rows but frees the pointer reloaded after virtual callbacks',()=>{
 const f=fixture();f.api.initializePets();const vectors=createNativeSocialCandidateQuery(f.world),row=vectors.appendNull(f.api.pets),original=f.api.pets.field0,replacement=f.world.allocateNativePetConstruction(128);row.field0={address:0x1234};
 const freed=[];f.world.freeNativePetConstruction=p=>freed.push(p);
 f.world.invokeNativeAreaSavedReferenceVirtual=(r,t,slot,flag)=>{assert.equal(r,row);assert.equal(t.address,0x1234);assert.equal(slot,8);assert.equal(flag,0);assert.equal(f.world.global66a0dc,1);f.api.pets.field0=replacement;f.api.pets.field4=0;};
 f.api.exitPets();assert.deepEqual(freed,[replacement]);assert.notEqual(original,replacement);assert.equal(f.api.pets.field0,null);
});
test('Area allocation and destructor failures preserve their native publication and guard prefixes',()=>{
 const f=fixture(),errorState={};Object.assign(f.world,{allocateNativePetConstruction:()=>null,getRawMemoryErrorState:()=>errorState,reportRawMemoryDiagnostic:()=>{errorState.code=7;}});
 assert.throws(()=>f.api.initializePets(),e=>e.nativeCode===7);assert.deepEqual([f.api.pets.field0,f.api.pets.field4,f.api.pets.field8],[null,0,8]);assert.equal(f.exits.length,0);
 const g=fixture();g.api.initializePets();const row=createNativeSocialCandidateQuery(g.world).appendNull(g.api.pets);row.field0={address:0x1234};
 g.world.invokeNativeAreaSavedReferenceVirtual=()=>{throw {nativeCode:9};};const allocation=g.api.pets.field0;
 assert.throws(()=>g.api.exitPets(),e=>e.nativeCode===9);assert.equal(g.world.global66a0dc,1);assert.equal(g.api.pets.field0,allocation);g.api.exitPets();assert.equal(g.heap.bytes(allocation).length,128);
});
