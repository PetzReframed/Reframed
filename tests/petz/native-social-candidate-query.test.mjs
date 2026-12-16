import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from '../../web/petz/native-actor-storage.js';
import {createNativeReferenceLink,nativeReferenceRow,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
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
 return {heap,world,output,filter,scene,actor,refs,ring,api:createNativeSocialCandidateQuery(world),query:flags=>createNativeSocialCandidateQuery(world).query(scene,output,filter,flags,new Proxy({},{get(){throw Error('unused exclude read');}}))};
}
test('borrowed scene snapshot becomes owning reference rows with balanced temporary rings and ignored exclusion',()=>{
 const f=fixture(),a=f.actor('a'),b=f.actor('b');f.scene.field110=[a,b];f.scene.field114=2;
 assert.equal(f.query(0),2);assert.equal(f.output.field8,2);assert.deepEqual(f.refs().map(r=>r.fieldc),[a,b]);
 for(const [index,target]of [a,b].entries()){assert.equal(f.ring(target).length,1);assert.equal(f.ring(target)[0],f.refs()[index]);assert.equal(f.refs()[index].field0,NATIVE_SPRITE_REFERENCE_LINK_VTABLE);}
 assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});assert.equal(f.heap.diagnostics().heapAllocations,2);
});
test('a published first row repairs replaced accessors and tracks the live pointer slots',()=>{
 const f=fixture(),first=f.actor(),second=f.actor();
 f.scene.field110=[first,second];f.scene.field114=2;
 f.query(0);
 const raw=f.output.field0,row=nativeReferenceRow(raw,0);
 assert.equal(row,raw);
 Object.defineProperty(row,'fieldc',{configurable:true,get:()=>second});
 delete row.field8;
 assert.equal(nativeReferenceRow(raw,0).fieldc,first);
 assert.equal(row.field8,first.head);
 const next=nativeReferenceRow(raw,1);
 assert.equal(next.fieldc,second);
 const {readPointer,writePointer}=f.heap,events=[];
 f.heap.readPointer=(value,offset)=>{events.push(['read',offset]);return readPointer(value,offset);};
 f.heap.writePointer=(value,offset,pointer)=>{events.push(['write',offset]);return writePointer(value,offset,pointer);};
 row.fieldc=row.fieldc;
 next.fieldc=next.fieldc;
 assert.deepEqual(events,[['read',12],['write',12],['read',28],['write',28]]);
});
test('growth moves existing references before retiring their old storage; flags16 retires rows without losing capacity',()=>{
 const f=fixture(),a=f.actor('a'),b=f.actor('b');f.scene.field110=[a];f.scene.field114=1;f.query(0);const old=f.output.field0;
 f.scene.field110=[b];assert.equal(f.query(0),1);assert.equal(f.output.field8,2);assert.deepEqual(f.refs().map(r=>r.fieldc),[a,b]);assert.throws(()=>f.heap.bytes(old),/freed/);
 assert.equal(f.ring(a).length,1);assert.equal(f.ring(b).length,1);const retained=f.output.field0;
 f.scene.field110=[];f.scene.field114=0;assert.equal(f.query(16),0);assert.equal(f.output.field0,retained);assert.equal(f.output.field8,2);assert.equal(f.output.field4,0);assert.equal(f.ring(a).length,0);assert.equal(f.ring(b).length,0);
});
test('predicate mutation reloads the scene slot and owning snapshot survives later scene removal',()=>{
 const f=fixture(),original=f.actor('original'),replacement=f.actor('replacement');f.scene.field110=[original];f.scene.field114=1;
 f.world.invokeNativeSceneCandidatePredicate=()=>{f.scene.field110=[replacement];return original;};
 const resolve=f.world.resolveReferenceLinkHead;let calls=0;f.world.resolveReferenceLinkHead=(...args)=>{calls++;f.scene.field110=[];f.scene.field114=0;return resolve(...args);};
 assert.equal(f.query(0),1);assert.equal(calls,2);assert.equal(f.refs()[0].fieldc,replacement);assert.equal(f.ring(original).length,0);assert.equal(f.ring(replacement).length,1);
});
test('native failure during output attachment unwinds only temporary owners and preserves output prefix',()=>{
 const f=fixture(),a=f.actor('a'),error=Object.assign(Error('native attachment'),{nativeCode:2});f.scene.field110=[a];f.scene.field114=1;
 const resolve=f.world.resolveReferenceLinkHead;let calls=0;f.world.resolveReferenceLinkHead=(...args)=>{if(++calls===2)throw error;return resolve(...args);};
 assert.throws(()=>f.query(0),e=>e===error);assert.equal(f.output.field4,1);assert.equal(f.refs()[0].fieldc,a);assert.equal(f.refs()[0].field4,f.refs()[0]);assert.equal(f.ring(a).length,0);
 assert.equal(f.heap.diagnostics().heapAllocations,2);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});
});
test('host boundary failure preserves reached temporary reference and stack instead of simulating native EH',()=>{
 const f=fixture(),a=f.actor('a'),error=Error('missing child');f.scene.field110=[a];f.scene.field114=1;
 const resolve=f.world.resolveReferenceLinkHead;let calls=0;f.world.resolveReferenceLinkHead=(...args)=>{if(++calls===2)throw error;return resolve(...args);};
 assert.throws(()=>f.query(0),e=>e===error);assert.equal(f.output.field4,1);assert.equal(f.ring(a).length,1);assert.equal(f.heap.stackDiagnostics().frames,1);
});
test('flags16 captures allocation and row count before foreign reference destructors mutate output',()=>{
 const f=fixture(),a=f.actor('a'),b=f.actor('b');f.scene.field110=[a,b];f.scene.field114=2;f.query(0);const rows=f.refs(),foreign={address:987},visited=[];rows[0].field0=foreign;
 f.world.invokeNativeSocialCandidateReferenceVirtual=(ref,table,slot,flags)=>{visited.push(ref);assert.equal(table,foreign);assert.equal(slot,8);assert.equal(flags,0);f.output.field4=0;createNativeReferenceLink(f.world).destroy(ref,0);};
 f.scene.field110=[];f.scene.field114=0;assert.equal(f.query(16),0);assert.deepEqual(visited,[rows[0]]);assert.equal(f.ring(a).length,0);assert.equal(f.ring(b).length,0);
});
