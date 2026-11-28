import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeEnchantedBoxConstruction,nativeEnchantedBoxTables,nativeEnchantedBoxLayout,isNativeEnchantedBoxTable,isNativeEnchantedBoxHostTable,isNativeEnchantedBoxBannerTable,allocateNativeEnchantedBox} from '../../web/petz/native-enchanted-box-construction.js';
import {NATIVE_ENCHANTED_BOX_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-enchanted-box-resource-inventory.js';
import {NATIVE_REFERENCE_LINK_BASE_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativeToyUpdateVirtuals} from '../../web/petz/native-toy-update-virtuals.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices,getNativeEnchantedBoxConstructionStackBytes:(_a,n)=>new Uint8Array(n).fill(0xa5)},raw=world.allocateNativePetConstruction(0x3cfc);return{heap,world,raw,api:createNativeEnchantedBoxConstruction(world)};}
test('Enchanted Box owns real ToySprite storage, relocated head, song vector and canonical module tables',()=>{
 const {heap,world,raw,api}=fixture(),allocations=[],allocate=world.allocateNativePetConstruction;world.allocateNativePetConstruction=n=>{allocations.push(n);return allocate(n);};const actor=api.construct(raw,inventory[0]),s=actor.execution,t=nativeEnchantedBoxTables(inventory[0]);
 assert.equal(s.field0,t.root);assert.equal(s.field3430.field0,t.host);assert.equal(s.field364c.field0,t.member);assert.equal(s.field3cf0.field0,t.head);assert.equal(s.field3cf0.field4,s.field3cf0);assert.equal(s.field3cf0.field8,s.field3cf0);assert.equal(s.field130.field4+0x130,0x3cf0);assert.equal(s.field3434.field4+0x3434,0x3cf0);
 assert.equal(isNativeEnchantedBoxTable(t.root),true);assert.equal(isNativeEnchantedBoxTable({...t.root}),false);assert.equal(isNativeEnchantedBoxHostTable(t.host),true);assert.equal(isNativeEnchantedBoxBannerTable(t.member),true);
 assert.equal(heap.bytes(s.field3ce0).length,1);assert.equal(s.field3ce4,0);assert.equal(s.field3ce8,0);assert.equal(allocations.at(-1),1);assert.equal(heap.bytes(s.field3ba0).length,128);assert.equal(s.field3c60,null);assert.equal(s.field366c,5);for(const key of ['flag365c','flag365d','flag365e','flag3660','flag366a'])assert.equal(s[key],1);
 const bytes=heap.bytes(actor),d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);for(const o of [0x3c90,0x3c91,0x3cb4,0x3cdc])assert.equal(bytes[o],0);for(const o of [0x3c94,0x3c98,0x3c9c,0x3ca0,0x3ca4,0x3ca8,0x3cac,0x3cb0,0x3cb8,0x3cbc,0x3cc0,0x3ccc,0x3cd4,0x3cd8])assert.equal(d.getInt32(o,true),0);assert.equal(d.getInt32(0x3cd0,true),100);
 for(const o of [0x3c68,0x3c8c,0x3c92,0x3cb5,0x3cc4,0x3cc8,0x3cdd,0x3cec])assert.equal(bytes[o],0xa5);assert.equal(heap.stackDiagnostics().frames,0);
});
test('constructor rejects unverified modules and wrong allocation without publishing tables',()=>{
 const {heap,raw,api}=fixture();assert.throws(()=>api.construct(raw,{...inventory[0],sha256:'changed'}),/verified original/);assert.equal(heap.bytes(raw)[0],0xa5);assert.throws(()=>api.construct(heap.hostServices.allocateNativePetConstruction(8),inventory[0]),/actual0x3cfc/);
});
test('native song-vector allocation failure unwinds completed Toy base before the virtual head',()=>{
 const {heap,world,raw,api}=fixture(),allocate=world.allocateNativePetConstruction,error=Object.assign(Error('allocator'),{nativeCode:7});let actor,destructed=false;
 world.getNativeEnchantedBoxConstructionStackBytes=(a,n)=>{actor=a;return new Uint8Array(n);};world.allocateNativePetConstruction=n=>{if(n===1&&actor?.execution.field3ce8===0)throw error;return allocate(n);};world.destroyNativeEnchantedBoxToyBase=a=>{assert.equal(a,actor);assert.notEqual(a.execution.field3cf0.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);destructed=true;};
 assert.throws(()=>api.construct(raw,inventory[0]),e=>e===error);assert.equal(destructed,true);assert.equal(actor.execution.field3cf0.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(heap.stackDiagnostics().frames,0);assert.equal(actor.execution.field3ce0,null);
});

test('PetzNew zero-size allocation is one cleared byte and native failure reports the original request',()=>{
 const {heap,world}=fixture(),raw=allocateNativeEnchantedBox(world,0);assert.deepEqual([...heap.bytes(raw)],[0]);const errorState={},events=[];world.allocateNativePetConstruction=n=>{events.push(n);return null;};world.getRawMemoryErrorState=()=>errorState;world.reportRawMemoryDiagnostic=(...args)=>events.push(args);assert.throws(()=>allocateNativeEnchantedBox(world,0),e=>e.nativeCode===1);assert.deepEqual(errorState,{parameter:'0',code:1});assert.deepEqual(events,[1,[0x63ac58,0x640a98,0x16f,1]]);
});
test('noninitializing Enchanted Box view preserves live native bytes and the original typed actor',()=>{
 const {heap,world,raw,api}=fixture(),actor=api.construct(raw,inventory[0]),before=heap.bytes(raw).slice(),head=actor.execution.field3cf0;assert.equal(api.view(raw),actor);assert.equal(actor.execution.field3cf0,head);assert.equal(head.field4,head);assert.deepEqual(heap.bytes(raw),before);assert.equal(heap.stackDiagnostics().frames,0);
});

test('constructor EH projects each live raw saved receiver without replacing its virtual head',()=>{
 const f=fixture(),otherRaw=f.world.allocateNativePetConstruction(0x3cfc);f.heap.token(otherRaw);const other=f.api.construct(otherRaw,inventory[0]),head=other.execution.field3cf0,allocate=f.world.allocateNativePetConstruction,error={nativeCode:4};let frame,seen=false;f.world.getNativeEnchantedBoxConstructionStackBytes=(_a,n)=>{frame=new Uint8Array(n);return frame;};f.world.allocateNativePetConstruction=n=>{if(n===1){f.heap.writePointer(frame,4,otherRaw);throw error;}return allocate(n);};f.world.destroyNativeEnchantedBoxToyBase=a=>{assert.equal(a,other);seen=true;};assert.throws(()=>f.api.construct(f.raw,inventory[0]),e=>e===error);assert.equal(seen,true);assert.equal(other.execution.field3cf0,head);assert.equal(head.field0,NATIVE_REFERENCE_LINK_BASE_VTABLE);assert.equal(f.heap.stackDiagnostics().frames,0);
});
test('Showcase can retire either stock box after the pet drops it',()=>{
 for(const module of inventory){
  const {world,api}=fixture(),raw=world.allocateNativePetConstruction(nativeEnchantedBoxLayout(module).size);
  const actor=api.construct(raw,module),virtual=createNativeToyUpdateVirtuals(world);
  actor.execution.flag3b68=0;
  virtual(actor,actor.execution.field0,0x6c,1);
  assert.equal(actor.execution.flag1c8,1,module.container);
 }
});
