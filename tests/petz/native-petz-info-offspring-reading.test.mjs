import test from 'node:test';import assert from 'node:assert/strict';
import {builtPetBytes,BUILT_PET_REQUIRED} from './native-built-pet-fixture.js';
import {createNativeLoadInfoReading} from '../../web/petz/native-load-info-reading.js';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {constructNativePetzInfo,NATIVE_PETZ_INFO_VTABLES} from '../../web/petz/native-petz-info-construction.js';
import {createNativePetzInfoReading} from '../../web/petz/native-petz-info-reading.js';
import {createNativePetzInfoTailReading} from '../../web/petz/native-petz-info-tail-reading.js';
import {createNativePetzInfoWriting} from '../../web/petz/native-petz-info-writing.js';
import {createNativePetzInfoDestruction} from '../../web/petz/native-petz-info-destruction.js';
import {createNativeReferenceLink,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE} from '../../web/petz/native-reference-link.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativePetSaveOutput,nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
// Saved offspring branch4dbd3a..4dbe80 of PetzInfo virtual+8, against the writer4db450.
// Three built pets stand for a parent and its born children: any saved PetzInfo serves, a cat's or a dog's.
// By role: the male cat is the parent, the second female cat and the male dog its children.
const PETS={};for(const role of['maleCat','secondFemaleCat','maleDog'])PETS[role]=await builtPetBytes(role);
const saved=role=>PETS[role].slice(),needsPets={skip:PETS.maleCat?false:BUILT_PET_REQUIRED};
function fixture(){const h=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...h.hostServices,...nativePetSaveInputHostServices,...nativePetSaveOutputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),global66aa28:0xacb0003,global66a598:null,global66a59c:0,nextUnixTime:()=>10000,getShell:()=>({field278:2})};Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);
 const construct=()=>constructNativePetzInfo(world.allocateNativePetConstruction(0x5bc88),world),load=name=>{const info=construct(),input=createNativePetSaveInput(saved(name));createNativeLoadInfoReading(world).read(world.allocateNativePetConstruction(0x430),input);createNativePetzInfoReading(world).read(info,input);assert.equal(input.failed,false);return info;};
 return{h,world,construct,load,links:createNativeReferenceLink(world),slot:(info,i)=>info['field'+(0x5bc04+i*16).toString(16)],write:info=>{const out=createNativePetSaveOutput();createNativePetzInfoWriting(world).write(info,out);return out;},destroy:info=>createNativePetzInfoDestruction(world).invoke(info,info.field0,0,1)};}
// The born-child publication of57eb70: slot fieldc then a direct link to child+1408.
function mother(f,names){const info=f.load('maleCat');names.forEach((name,i)=>{const child=f.load(name),slot=f.slot(info,i);slot.fieldc=child;f.links.link(slot,child.field1408);});info.field5bb8c=names.length;return info;}
const linkedOnly=(head,slot)=>{assert.equal(head.field4,slot);assert.equal(head.field8,slot);assert.equal(slot.field4,head);assert.equal(slot.field8,head);};
for(const names of [['secondFemaleCat'],['secondFemaleCat','maleDog']])test(`mother with ${names.length} saved offspring PetzInfo reloads linked owners and reproduces every byte`,needsPets,()=>{
 const f=fixture(),source=mother(f,names),serialized=f.write(source),bytes=serialized.copyBytes(),baseline=f.h.diagnostics(),target=f.construct(),input=createNativePetSaveInput(bytes);
 createNativePetzInfoReading(f.world).read(target,input);assert.equal(input.failed,false);assert.equal(input.position,bytes.length);assert.equal(target.field5bb8c,names.length);assert.equal(target.field5bb90,null);
 names.forEach((name,i)=>{const slot=f.slot(target,i),child=slot.fieldc,original=f.slot(source,i).fieldc;assert.ok(child);assert.notEqual(child,original);assert.equal(child.field0,NATIVE_PETZ_INFO_VTABLES.root);assert.equal(slot.field0,NATIVE_PETZ_INFO_REFERENCE_LINK_VTABLE);assert.equal(f.h.readPointer(target,0x5bc10+i*16),child);linkedOnly(child.field1408,slot);
  assert.equal(child.flag5bbb0,original.flag5bbb0);assert.deepEqual([...f.h.bytes(child.field5bbb4,0x1c,16)],[...f.h.bytes(original.field5bbb4,0x1c,16)]);assert.equal(child.field5bb8c,0);assert.equal(f.slot(child,0).fieldc,null);
  assert.deepEqual(f.write(child).copyBytes(),f.write(original).copyBytes());});
 for(let i=names.length;i<4;i++)assert.equal(f.slot(target,i).fieldc,null);
 const again=f.write(target);assert.deepEqual(again.copyBytes(),bytes);assert.equal(again.checksum,serialized.checksum);
 f.destroy(target);assert.deepEqual(f.h.diagnostics(),baseline);assert.equal(f.h.stackDiagnostics().frames,0);
});
test('a zero has-children byte skips the loop even with a nonzero count',needsPets,()=>{const f=fixture(),source=f.load('maleCat');source.field5bb8c=2;const bytes=f.write(source).copyBytes(),target=f.construct(),input=createNativePetSaveInput(bytes);createNativePetzInfoReading(f.world).read(target,input);assert.equal(input.position,bytes.length);assert.equal(target.field5bb8c,2);for(let i=0;i<4;i++)assert.equal(f.slot(target,i).fieldc,null);assert.equal(f.h.stackDiagnostics().frames,0);});
// Tail-only streams: has-children byte, then version3 tail with empty vectors.
const tail=(children=1)=>{const b=new Uint8Array(1+40+24+13+12);b[0]=children;return b;};
test('count is re-read after every offspring and the index is the native stack DWORD',()=>{const f=fixture(),info=f.construct(),frames=[];info.field5bb8c=3;const stack=f.world.getNativePetSaveStackBytes;f.world.getNativePetSaveStackBytes=n=>{const b=stack(n);if(n===0x44)frames.push(b);return b;};let reads=0;const seen=[];
 createNativePetzInfoTailReading(f.world).read(info,createNativePetSaveInput(tail()),child=>{seen.push(new DataView(frames[0].buffer,frames[0].byteOffset).getInt32(8,true));reads++;if(reads===2)info.field5bb8c=2;assert.equal(child.field0,NATIVE_PETZ_INFO_VTABLES.root);});
 assert.equal(frames.length,1);assert.equal(reads,2);assert.deepEqual(seen,[0,1]);assert.ok(f.slot(info,0).fieldc);assert.ok(f.slot(info,1).fieldc);assert.notEqual(f.slot(info,0).fieldc,f.slot(info,1).fieldc);assert.equal(f.slot(info,2).fieldc,null);assert.equal(f.h.stackDiagnostics().frames,0);
});
test('an existing slot target is detached and replaced without being destroyed',()=>{const f=fixture(),info=f.construct(),old=f.construct(),slot=f.slot(info,0);slot.fieldc=old;f.links.link(slot,old.field1408);info.field5bb8c=1;
 createNativePetzInfoTailReading(f.world).read(info,createNativePetSaveInput(tail()),()=>{});const child=slot.fieldc;assert.notEqual(child,old);linkedOnly(child.field1408,slot);assert.equal(old.field1408.field4,old.field1408);assert.equal(old.field0,NATIVE_PETZ_INFO_VTABLES.root);assert.equal(f.h.stackDiagnostics().frames,0);});
test('constructor native failure frees only the unpublished pending allocation',()=>{const f=fixture(),info=f.construct(),alloc=f.world.allocateNativePetConstruction,error={nativeCode:7};info.field5bb8c=1;const baseline=f.h.diagnostics();let pending;
 f.world.allocateNativePetConstruction=n=>{if(n===0x5bc88){pending=alloc(n);return pending;}if(pending)throw error;return alloc(n);};
 assert.throws(()=>createNativePetzInfoTailReading(f.world).read(info,createNativePetSaveInput(tail()),()=>assert.fail('read after failed constructor')),e=>e===error);assert.throws(()=>f.h.bytes(pending),/freed/);assert.equal(f.slot(info,0).fieldc,null);assert.deepEqual(f.h.diagnostics(),baseline);assert.equal(f.h.stackDiagnostics().frames,0);});
test('native child read failure at state -1 retains the constructed unpublished child',()=>{const f=fixture(),info=f.construct(),error={nativeCode:9};info.field5bb8c=1;let child;
 assert.throws(()=>createNativePetzInfoTailReading(f.world).read(info,createNativePetSaveInput(tail()),c=>{child=c;throw error;}),e=>e===error);assert.doesNotThrow(()=>f.h.bytes(child));assert.equal(child.field1408.field4,child.field1408);assert.equal(f.slot(info,0).fieldc,null);assert.equal(f.h.stackDiagnostics().frames,0);});
test('slot virtual+4 native failure at state 0xe destroys only the local reference',()=>{const f=fixture(),info=f.construct(),error={nativeCode:5},slot=f.slot(info,0),table={address:0x123456};info.field5bb8c=1;slot.field0=table;let seen;
 f.world.invokeNativeSavedOffspringReference=(record,vtable,offset,head)=>{seen={record,vtable,offset,head,local:head.field4};throw error;};
 assert.throws(()=>createNativePetzInfoTailReading(f.world).read(info,createNativePetSaveInput(tail()),()=>{}),e=>e===error);const child=slot.fieldc;assert.ok(child);assert.deepEqual([seen.record,seen.vtable,seen.offset,seen.head],[slot,table,4,child.field1408]);assert.notEqual(seen.local,child.field1408);assert.equal(child.field1408.field4,child.field1408);assert.equal(f.h.stackDiagnostics().frames,0);});
test('a NULL offspring allocation fails explicitly at the original vtable dereference',()=>{const f=fixture(),info=f.construct(),alloc=f.world.allocateNativePetConstruction;info.field5bb8c=1;f.world.allocateNativePetConstruction=n=>n===0x5bc88?null:alloc(n);
 assert.throws(()=>createNativePetzInfoTailReading(f.world).read(info,createNativePetSaveInput(tail()),()=>{}),/non-null saved offspring PetzInfo/);assert.equal(f.h.stackDiagnostics().frames,0);});
