import test from 'node:test';
import assert from 'node:assert/strict';
import { createNativeRuntimeMemory } from '../../web/shared/native-runtime-memory.js';
import { createNativePetIdentityInfo, NATIVE_EMPTY_IDENTITY_TEXT } from '../../web/petz/native-pet-identity-info.js';
import { ADOPTION_NAMES } from './test-pets.js';
function fixture() {
  const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n).fill(0xa5)});
  const world={...heap.hostServices,nextUnixTime:()=>123};
  return {heap,world,alloc:world.allocateNativePetConstruction,api:createNativePetIdentityInfo(world)};
}
test('constructors own raw identity fields and preserve ancestry trailing bytes',()=>{
  const f=fixture(),text=f.alloc(12),comment=f.alloc(16),ancestry=f.alloc(52);
  assert.equal(f.api.constructText(text),text);assert.equal(text.field0,0x5b6430);
  assert.equal(f.api.getText(text),NATIVE_EMPTY_IDENTITY_TEXT);
  f.world.nextUnixTime=arg=>{assert.equal(arg,null);assert.equal(comment.field0,0x5b6430);assert.equal(comment.fieldc|0,0xa5a5a5a5|0);return 321;};
  assert.equal(f.api.constructComment(comment),comment);assert.equal(comment.fieldc,321);assert.equal(comment.field0,0x5b6440);
  assert.equal(f.api.constructAncestry(ancestry,0x101,1),ancestry);
  assert.ok(ancestry.slice(0,44).every(x=>x===0));assert.equal(ancestry.field2c,1);
  assert.deepEqual([...ancestry.slice(48)],[1,1,0xa5,0xa5]);
  ancestry.field1c[5]=77;assert.equal(ancestry[0x21],77);
});
test('bootstrap identity composition copies GUID and independently owns ANSI ancestry strings',()=>{
  const f=fixture(),text=f.api.constructText(f.alloc(12)),info=f.api.constructAncestry(f.alloc(52),1,1);
  const guid=Uint8Array.from({length:16},(_,i)=>i);info.field1c.set(guid);
  f.api.adoptText(text,'Player',-1);
  // The pet's name, then another (tests/petz/test-pets.js ADOPTION_NAMES).
  const {adopted:FIRST,secondAdopted:SECOND}=ADOPTION_NAMES;
  f.api.setAncestryName(info,FIRST);f.api.setAncestryBreed(info,'Alley Cat');
  f.api.setAncestryAdopter(info,f.api.getText(text));
  assert.deepEqual([...info.field1c],[...guid]);
  assert.deepEqual([...info.field10],[80,108,97,121,101,114,0]);
  assert.notEqual(info.field10,text.field4);assert.equal(f.heap.readPointer(info,16),info.field10);
  const old=info.field8;f.api.setAncestryName(info,SECOND);
  assert.throws(()=>f.heap.bytes(old),/freed/);assert.deepEqual([...info.field8],[...[...SECOND].map(c=>c.charCodeAt(0)),0]);
  f.api.setAncestryAdopter(info,null);assert.equal(info.field10,null);
});
test('empty getter causes an owned one-byte ancestry string, not a null substitution',()=>{
  const f=fixture(),info=f.api.constructAncestry(f.alloc(52)),text=f.api.constructText(f.alloc(12));
  f.api.setAncestryAdopter(info,f.api.getText(text));assert.equal(info.field10.length,1);assert.equal(info.field10[0],0);
});
test('native copy rescans source after allocation and keeps partial DWORD copies on overflow',()=>{
  const f=fixture(),info=f.api.constructAncestry(f.alloc(52)),input=Uint8Array.of(65,66,67,0,0);
  const allocate=f.world.allocateNativePetConstruction;
  f.world.allocateNativePetConstruction=size=>{assert.equal(size,4);input[3]=68;return allocate(size);};
  assert.throws(()=>f.api.setAncestryName(info,input),/bounded native string copy/);
  assert.deepEqual([...info.field8],[65,66,67,68]);
});
test('self-assignment frees before reading source and leaves native partial state',()=>{
  const f=fixture(),text=f.api.constructText(f.alloc(12));f.api.adoptText(text,'hello');
  const prior=text.field4;
  assert.throws(()=>f.api.adoptText(text,prior),/freed/);
  assert.equal(text.field4,null);assert.equal(text.field8,5);
});
test('text requested size does not truncate native copy and preserves unused padding',()=>{
  const f=fixture(),text=f.api.constructText(f.alloc(12));
  f.api.adoptText(text,'abc',7);assert.equal(text.field8,7);
  assert.deepEqual([...text.field4],[97,98,99,0,0xa5,0xa5,0xa5,0]);
  assert.throws(()=>f.api.adoptText(text,'abc',1),/bounded native string copy/);
  assert.equal(text.field8,1);assert.equal(text.field4.length,2);assert.ok(text.field4.every(x=>x===0xa5));
});
test('null allocation is published before the native copy faults; clock failure retains base constructor stores',()=>{
  const f=fixture(),text=f.api.constructText(f.alloc(12));
  f.world.allocateNativePetConstruction=()=>null;
  assert.throws(()=>f.api.adoptText(text,'abc'),/ANSI byte storage/);assert.equal(text.field4,null);assert.equal(text.field8,3);
  const comment=f.alloc(16),error=Object.assign(new Error('clock'),{nativeCode:6});
  f.world.nextUnixTime=()=>{throw error;};assert.throws(()=>f.api.constructComment(comment),e=>e===error);
  assert.equal(comment.field0,0x5b6430);assert.equal(comment.field4,null);assert.equal(comment.field8,0);
  assert.ok(comment.slice(12).every(x=>x===0xa5));
});
