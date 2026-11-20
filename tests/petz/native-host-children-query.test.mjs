import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeHostChildrenQuery} from '../../web/petz/native-host-children-query.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},allocate=n=>world.allocateNativePetConstruction(n);
 const raw=allocate(12),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(0);const output=v.record(0,12);Object.assign(output,{field0:allocate(1),field4:0,field8:0});
 const filter={field0:{address:123},fieldc:0},scene={field110:[],field114:0,flag109:0};
 world.invokeNativeSceneCandidatePredicate=(_f,_t,slot,actor)=>{assert.equal(slot,12);return actor;};
 world.resolveReferenceLinkHead=(actor,offset)=>{assert.equal(offset,0x130);return actor.head;};
 function actor(name){const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return {name,head,field130:{field4:0},execution:{field3430:{flag8:0}}};}
 function refs(){const views=createNativeHeapRecordViews(heap,output.field0);for(let i=0;i<output.field4*16;i+=4)views.pointers.add(i);return Array.from({length:output.field4},(_,i)=>heap.resolvePointer(heap.token(views.record(i*16,16))));}
 const ring=actor=>{const found=[];for(let p=actor.head.field4;p!==actor.head;p=p.field4){assert.ok(found.length<20,'closed reference ring');found.push(p);}return found;};
 return {heap,world,output,filter,scene,actor,refs,ring,api:createNativeHostChildrenQuery(world),query:flags=>createNativeHostChildrenQuery(world).query(scene,output,filter,flags,new Proxy({},{get(){throw Error('unused exclude read');}}))};
}

test('Host member query appends canonical owning children and flags16 retires old rows',()=>{const f=fixture(),a=f.actor('a'),b=f.actor('b');f.scene.field110=[a];f.scene.field114=1;assert.equal(f.query(0),1);const first=f.refs()[0];f.scene.field110=[b];assert.equal(f.query(0),1);assert.deepEqual(f.refs().map(r=>r.fieldc),[a,b]);assert.equal(f.ring(a).length,1);f.scene.field110=[];f.scene.field114=0;assert.equal(f.query(16),0);assert.equal(f.ring(a).length,0);assert.equal(f.ring(b).length,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('Host method retains36byte native frame on host error and unwinds it only for native exceptions',()=>{for(const native of [false,true]){const f=fixture(),a=f.actor('a'),error=Object.assign(Error('query boundary'),native?{nativeCode:1}:{});f.scene.field110=[a];f.scene.field114=1;f.world.invokeNativeSceneCandidatePredicate=()=>{assert.deepEqual(f.heap.stackDiagnostics(),{frames:1,bytes:36});throw error;};assert.throws(()=>f.query(0),e=>e===error);assert.deepEqual(f.heap.stackDiagnostics(),native?{frames:0,bytes:0}:{frames:1,bytes:36});}});
test('Host reset captures reference rows and count before their virtual destructors mutate output',()=>{const f=fixture(),a=f.actor('a'),b=f.actor('b');f.scene.field110=[a,b];f.scene.field114=2;f.query(0);const rows=f.refs();rows[0].field0={address:1234};f.world.invokeNativeSocialCandidateReferenceVirtual=ref=>{f.output.field4=0;createNativeReferenceLink(f.world).destroy(ref,0);};f.scene.field110=[];f.scene.field114=0;assert.equal(f.query(16),0);assert.equal(f.ring(a).length,0);assert.equal(f.ring(b).length,0);});
