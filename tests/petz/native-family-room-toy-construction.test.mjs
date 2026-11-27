import test from 'node:test';import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeFamilyRoomToyConstruction,nativeFamilyRoomToyKind,nativeFamilyRoomToyTables} from '../../web/petz/native-family-room-toy-construction.js';
import {NATIVE_FAMILY_ROOM_TOY_RESOURCE_INVENTORY as inventory} from '../../web/petz/native-family-room-toy-resource-inventory.js';
test('original Pillow pair, Post and Brush construct real ToySprite owners and distinct canonical module tables',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),world={...heap.hostServices},api=createNativeFamilyRoomToyConstruction(world);let previous;
 for(const name of ['White Pillow','Wool Scratching Post','Blue Pillow','Blue Dog Brush','Wood Cat Brush']){
  const module=inventory.find(row=>row.container===`Toyz/${name}.toy`);
  const actor=api.construct(world.allocateNativePetConstruction(0x3c74),module),s=actor.execution,t=nativeFamilyRoomToyTables(module);
  assert.equal(s.field0,t.root);assert.equal(s.field3430.field0,t.host);assert.equal(s.field364c.field0,t.member);assert.equal(s.field3c68.field0,t.head);assert.equal(s.field3c68.field4,s.field3c68);assert.equal(s.field3c68.field8,s.field3c68);assert.equal(s.field3c60,null);
  assert.equal(s.field3c64|0,0xa5a5a5a5|0);assert.equal(s.flag365d,1);assert.equal(heap.bytes(s.field3ba0).length,128);
  if(name==='Wool Scratching Post')assert.equal(s.field366c,5);
  if(name.endsWith('Brush')){
   assert.equal(nativeFamilyRoomToyKind(t.root),'brush');
   for(const [table,rva] of [[t.root,0x249c],[t.host,0x2468],[t.member,0x2458],[t.head,0x2448]]){
    assert.equal(table.module,module);assert.equal(table.rva,rva);
   }
   for(const n of [0x365c,0x365e,0x3660])assert.equal(s[`flag${n.toString(16)}`],1);
  }
  assert.equal(nativeFamilyRoomToyKind({...t.root}),null);assert.notEqual(t.root,previous);previous=t.root;
 }
});
test('module identity and exact allocation are validated before ToySprite construction',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),api=createNativeFamilyRoomToyConstruction(heap.hostServices),row=inventory[2],raw=heap.hostServices.allocateNativePetConstruction(0x3c74);
 assert.throws(()=>api.construct(raw,{container:row.container,sha256:'changed'}),/verified original/);
 assert.throws(()=>api.construct(heap.hostServices.allocateNativePetConstruction(0x3c70),row),/actual0x3c74/);
});
test('Cuckoo module preserves Clock tail padding and owns its relocated head',()=>{
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)}),api=createNativeFamilyRoomToyConstruction(heap.hostServices),actor=api.construct(heap.hostServices.allocateNativePetConstruction(0x3cac),inventory[0]),s=actor.execution,bytes=heap.bytes(actor),data=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 assert.equal(nativeFamilyRoomToyKind(s.field0),'clock');assert.equal(s.field3ca0.field4,s.field3ca0);assert.equal(s.field130.field4,0x3b70);assert.equal(s.field366c,5);assert.equal(s.flag3669,0);
 for(const offset of [0x3c68,0x3c6c,0x3c70,0x3c74,0x3c80,0x3c98])assert.equal(data.getInt32(offset,true),0);
 for(const offset of [0x3c78,0x3c7a,0x3c7c])assert.equal(data.getUint16(offset,true),0);
 assert.equal(data.getUint16(0x3c7e,true),0xa5a5);assert.equal(bytes[0x3c94],1);assert.equal(bytes[0x3c95],0xa5);
});
