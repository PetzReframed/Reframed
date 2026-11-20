import test from 'node:test';import assert from 'node:assert/strict';
import {createNativePetState10} from '../../web/petz/native-pet-state10.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeActorStorage} from '../../web/petz/native-actor-storage.js';
import {createNativeSocialCandidateQuery} from '../../web/petz/native-social-candidate-query.js';
import {createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {NATIVE_AREA_TABLES} from '../../web/petz/native-area-construction.js';

// Pet +954 BumpNearbyToys 5808c0 (tests/petz/test_native_pet_bump_nearby_toys.py pins the body).
function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices};
 const pet=createNativeActorStorage(heap,world.allocateNativePetConstruction(0x4be4),'pet');pet.execution.field0={address:0x5b88c0};
 const area={field0:NATIVE_AREA_TABLES.root},other={field0:{address:0x123}};
 const make=(host,distance,grab,point)=>{const head={field0:NATIVE_REFERENCE_LINK_BASE_VTABLE};head.field4=head;head.field8=head;return{head,field130:{field4:0},execution:{field0:{address:0x5b46a4},field3b64:host},distance,grab,point};};
 // Listed in this order: an empty row, too far (100), no host, a host that is not an Area, not grabbable, two bumped.
 const far=make(area,100,1,[0,0]),homeless=make(null,0,1,[0,0]),hosted=make(other,0,1,[0,0]),fixed=make(area,0,0,[0,0]),near=make(area,99,1,[13,24]),same=make(area,-5,1,[10,20]);
 const rows=createNativeSocialCandidateQuery(world),links=createNativeReferenceLink(world),calls=[];
 world.resolveReferenceLinkHead=x=>x.head;
 world.castNativeHost=(actor,value,kind)=>{assert.equal(actor,pet);assert.equal(kind,'Area');return null;};
 world.invokeNativeState10Virtual=(a,t,slot,...args)=>{
  calls.push([slot,a===pet?'pet':a,...args.map(x=>x===pet?'pet':x)]);
  if(slot===0x384){assert.equal(a,pet);assert.deepEqual([args[0],args[1],args[3],args[4]],[1,0,1,0]);rows.appendNull(args[2]);for(const sprite of [far,homeless,hosted,fixed,near,same])links.assign(rows.appendNull(args[2]),sprite);return 7;}
  if(slot===0x314){assert.equal(a,pet);return args[0].distance;}
  if(slot===0x214)return a.grab;
  if(slot===0x318){const p=args[1]===pet?[10,20]:args[1].point;args[0].field0=p[0];args[0].field4=p[1];return args[0];}
  if([0x288,0x280,0x274].includes(slot))return;
  throw Error('unexpected virtual '+slot.toString(16));
 };
 return{heap,world,pet,far,homeless,hosted,fixed,near,same,calls,api:createNativePetState10(world)};
}
function balanced(f,...sprites){assert.equal(f.heap.diagnostics().heapAllocations,1);assert.deepEqual(f.heap.stackDiagnostics(),{frames:0,bytes:0});for(const s of sprites)assert.equal(s.head.field4,s.head);}

test('BumpNearbyToys filters each row in native order and pushes the grabbable Area toys away at speed 5',()=>{
 const f=fixture(),{near,same,far,homeless,hosted,fixed}=f;f.api.bumpNearbyToys(f.pet);
 assert.deepEqual(f.calls.map(c=>c.slice(0,2)),[[0x384,'pet'],[0x314,'pet'],[0x314,'pet'],[0x314,'pet'],[0x314,'pet'],[0x214,fixed],[0x314,'pet'],[0x214,near],[0x318,'pet'],[0x318,'pet'],[0x288,near],[0x280,near],[0x274,near],[0x314,'pet'],[0x214,same],[0x318,'pet'],[0x318,'pet'],[0x288,same],[0x280,same],[0x274,same]]);
 // The +314 test is signed: 99 and -5 pass, 100 does not; the non-Area host and the missing host stop before +214.
 assert.deepEqual(f.calls.filter(c=>c[0]===0x314).map(c=>c[2]),[far,homeless,hosted,fixed,near,same]);
 // Angle atan2(target - pet), 0.0 for coincident points; SetSpeed(5.0); SetUsed(pet).
 assert.deepEqual(f.calls.filter(c=>[0x288,0x280,0x274].includes(c[0])).map(c=>c[2]),[Math.atan2(4,3),5,'pet',0,5,'pet']);
 balanced(f,near,same,far,homeless,hosted,fixed);
});

test('BumpNearbyToys unwinds its list rows, vector and automatic storage on a native exception',()=>{
 const f=fixture(),base=f.world.invokeNativeState10Virtual;f.world.invokeNativeState10Virtual=(a,t,slot,...args)=>{if(slot===0x274)throw{nativeCode:9};return base(a,t,slot,...args);};
 assert.throws(()=>f.api.bumpNearbyToys(f.pet),e=>e.nativeCode===9);balanced(f,f.near,f.same,f.far);
});

test('StateDropped routes Pet +954 to BumpNearbyToys and the AlpoSprite +214/+280/+288 bodies for every table in the inventory',()=>{
 const f=fixture();delete f.world.invokeNativeState10Virtual;
 // The +954 route reaches 5808c0's first act, the 463ff0 vector allocation.
 const allocate=f.world.allocateNativePetConstruction,diagnostics=[];f.world.allocateNativePetConstruction=()=>null;f.world.getRawMemoryErrorState=()=>({});f.world.reportRawMemoryDiagnostic=(...args)=>diagnostics.push(args);
 assert.throws(()=>f.api.invoke(f.pet,f.pet.execution.field0,0x954),e=>e.nativeCode===1&&/bump allocation/.test(e.message));assert.deepEqual(diagnostics,[[0x63ac58,0x640a98,0x16f,1]]);
 f.world.allocateNativePetConstruction=allocate;
 const toy=createNativeActorStorage(f.heap,f.world.allocateNativePetConstruction(0x3c84),'alpo'),table={address:0x5b46a4},bytes=f.heap.bytes(toy),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);toy.execution.field0=table;
 bytes[0x3667]=1;assert.equal(f.api.invoke(toy,table,0x214),1);bytes[0x3667]=0;assert.equal(f.api.invoke(toy,table,0x214),0);
 assert.equal(f.api.invoke(toy,table,0x280,5),5);assert.equal(data.getFloat64(0x3bd0,true),5);
 assert.equal(f.api.invoke(toy,table,0x288,-1.25),-1.25);assert.equal(data.getFloat64(0x3bd8,true),-1.25);
 assert.equal(f.api.invoke(f.pet,f.pet.execution.field0,0x280,2.5),2.5);
 // A table outside the 612 AlpoSprite classes keeps the explicit unknown-virtual failure.
 assert.throws(()=>f.api.invoke(toy,{address:0x401000},0x214),/invokeUnknownNativeBounceDockVirtual/);
});
