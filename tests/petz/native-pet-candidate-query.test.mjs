import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},allocate=n=>world.allocateNativePetConstruction(n);
 const raw=allocate(12),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0);const output=v.record(0,12);Object.assign(output,{field0:allocate(1),field4:0,field8:0});
 const filter={field0:{address:123},fieldc:0},scene={field110:[],field114:0,flag109:0};
 world.invokeNativeSceneCandidatePredicate=(_f,_t,slot,actor)=>{assert.equal(slot,12);return actor;};
 world.resolveReferenceLinkHead=(actor,offset)=>{assert.equal(offset,0x130);return actor.head;};
 function actor(name){const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return {name,head,field130:{field4:0},execution:{field3430:{flag8:0}}};}
 function refs(){const views=createNativeHeapRecordViews(heap,output.field0);for(let i=0;i<output.field4*16;i+=4)views.pointers.add(i);return Array.from({length:output.field4},(_,i)=>heap.resolvePointer(heap.token(views.record(i*16,16))));}
 const ring=actor=>{const found=[];for(let p=actor.head.field4;p!==actor.head;p=p.field4){assert.ok(found.length<20,'closed reference ring');found.push(p);}return found;};
 return {heap,world,output,filter,scene,actor,refs,ring,api:createNativeSocialCandidateQuery(world),query:flags=>createNativeSocialCandidateQuery(world).petCandidates(scene,output,filter,flags,new Proxy({},{get(){throw Error('unused exclude read');}}))};
}

test('pet query constructs original5b6400 owning rows and preserves that identity through growth',()=>{const f=fixture(),a=f.actor('a'),b=f.actor('b');f.scene.field110=[a];f.scene.field114=1;assert.equal(f.query(0),1);f.scene.field110=[b];assert.equal(f.query(0),1);for(const ref of f.refs())assert.equal(ref.field0,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE);assert.equal(f.ring(a).length,1);assert.equal(f.ring(b).length,1);f.scene.field114=0;f.query(16);assert.equal(f.ring(a).length,0);assert.equal(f.ring(b).length,0);});
test('4b9330 appendNull publishes canonical null-linked sprite row and preserves earlier owners across reserve',()=>{const f=fixture(),a=f.actor('a'),links=createNativeReferenceLink(f.world);const first=f.api.appendNull(f.output);assert.equal(first,f.api.refAt(f.output.field0,0));assert.equal(first.field0,NATIVE_SPRITE_REFERENCE_LINK_VTABLE);assert.equal(first.field4,first);assert.equal(first.fieldc,null);links.assign(first,a);const second=f.api.appendNull(f.output);assert.equal(f.output.field4,2);assert.equal(f.output.field8,2);assert.equal(second.fieldc,null);assert.equal(f.ring(a).length,1);f.api.destroyRows(f.output.field0,2);assert.equal(f.ring(a).length,0);});
