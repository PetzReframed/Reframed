import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../web/native-runtime-memory.js';
import {createNativePetRegistryRefresh} from '../web/native-pet-registry-refresh.js';
import {nativeLoadInfoRows} from '../web/native-breed-load-info.js';
function fixture(flags=0){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices},events=[];
 world.global66aa04=1;world.global66aa00=heap.registerStaticStorage(new Uint8Array(0x430));world.global66aa10=heap.registerStaticStorage(new Uint8Array(16));
 const row=nativeLoadInfoRows(world.global66aa00)[0];row.field314=flags;
 const head={};head.field4=head;head.field8=head;const info={field5bc84:{},field5bbb4:{field18:0,flag31:0},flag5bbb0:0,field1408:head};heap.writePointer(world.global66aa10,12,info);
 const reference={fieldc:null};reference.field4=reference;reference.field8=reference;const actor={execution:{field0:{address:0x5b7e28},field4b58:reference,field39a8:0}};Object.defineProperty(actor.execution,'field4b64',{get:()=>reference.fieldc});
 Object.assign(world,{getNativePetRegistryRefreshStackBytes:n=>new Uint8Array(n).fill(165),loadNativeRegistryRefreshPet:()=>actor,nextUnixTime:()=>77,invokeNativeRegistryRefreshPetVirtual:(a,t,slot,...args)=>events.push([slot,...args])});
 return{heap,world,row,info,actor,events,api:createNativePetRegistryRefresh(world)};
}
test('empty registry does not request scratch or touch vector globals',()=>{createNativePetRegistryRefresh({global66aa04:0}).run(0);});
test('pending descriptor is initialized, saved and deleted before saved flags are restored',()=>{const f=fixture();f.api.run(1);assert.deepEqual(f.events.map(e=>e[0]),[0x468,0x474,0]);assert.equal(f.events[1][1],0xf3);assert.equal(f.info.field5bbb4.field18,77);assert.equal(f.actor.execution.field4b64,f.info);assert.equal(f.actor.execution.field39a8,0x200);assert.equal(f.row.field314,0xc00);assert.equal(f.row.field318,0xacb0003);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.info.field1408.field4,f.actor.execution.field4b58);});
test('existing status flags transfer their high bit before virtual initialization',()=>{const f=fixture(0x800);f.api.run(0);assert.equal(f.info.flag5bbb0,1);assert.equal(f.info.field5bbb4.flag31,1);assert.equal(f.row.field314,0);assert.equal(f.actor.execution.field39a8,0);});
test('unloaded and unchanged records retain their descriptor bytes',()=>{const f=fixture(42);f.info.field5bc84=null;f.world.loadNativeRegistryRefreshPet=()=>assert.fail('not pending');f.api.run(1);assert.equal(f.row.field314,42);f.info.field5bc84={};f.world.loadNativeRegistryRefreshPet=()=>null;f.api.run(1);assert.equal(f.info.field5bbb4.field18,0);assert.equal(f.heap.stackDiagnostics().frames,0);});
test('destructor reentrancy reloads current descriptor vector and count',()=>{const f=fixture();const next=f.heap.registerStaticStorage(new Uint8Array(0x430));f.world.invokeNativeRegistryRefreshPetVirtual=(_a,_t,slot)=>{if(slot===0){f.world.global66aa00=next;f.world.global66aa04=0;}};f.api.run(0);assert.equal(f.row.field318,0);assert.equal(nativeLoadInfoRows(next)[0].field318,0xacb0003);});
test('native child failure releases owned automatic storage without deleting unfinished actor',()=>{const f=fixture();f.world.invokeNativeRegistryRefreshPetVirtual=(_a,_t,slot)=>{f.events.push(slot);throw Object.assign(Error('native failure'),{nativeCode:7});};assert.throws(()=>f.api.run(0),e=>e.nativeCode===7);assert.deepEqual(f.events,[0x468]);assert.equal(f.heap.stackDiagnostics().frames,0);assert.equal(f.row.field318,0);});
