import test from 'node:test';
import {builtPetBytes,BUILT_PET_REQUIRED} from './native-built-pet-fixture.js';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage,prepareNativePetzInfoDescriptors} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativeLnzAggregateReading} from '../../web/petz/native-lnz-aggregate-reading.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,...nativePetSaveInputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5),global66aa28:0xacb0003},info=prepareNativePetzInfoStorage(heap,world.allocateNativePetConstruction(0x5bc88)),descriptor=prepareNativePetzInfoDescriptors(world.allocateNativePetConstruction(0xdd8));info.field1414.field5a760=descriptor;descriptor.fielddcc.field0=world.allocateNativePetConstruction(16);descriptor.fielddcc.field4=0;descriptor.fielddcc.field8=2;Object.assign(world,createNativeLnzSaveStreamPlatform(world).hostServices);return{heap,world,info,descriptor,api:createNativeLnzAggregateReading(world)};}
// The save of the built male cat.
const saved=await builtPetBytes('maleCat');
test('built male cat aggregate restores both saved LnZ texts and complete raw descriptor bytes/owned sections',{skip:saved?false:BUILT_PET_REQUIRED},()=>{
 const f=fixture(),bytes=saved.slice(),s=createNativePetSaveInput(bytes);s.read(new Uint8Array(0x176e),0x176e);let cursor=0x176e;for(let i=0;i<2;i++)cursor=bytes.indexOf(0,cursor)+5;const descriptorOffset=cursor+4;
 f.api.read(f.info.field1414,s);assert.equal(s.failed,false);assert.deepEqual(f.heap.bytes(f.descriptor,0,0xdc8),bytes.subarray(descriptorOffset,descriptorOffset+0xdc8));
 const expected=new DataView(bytes.buffer).getInt32(descriptorOffset+0xdc8,true);assert.equal(f.descriptor.fielddcc.field4,expected);assert.ok(f.descriptor.fielddcc.field8>=expected);assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(s.position<bytes.length);
 // The aggregate ends after its descriptor rows: the count, then for each row a WORD id, a length and that many bytes.
 const view=new DataView(bytes.buffer);let end=descriptorOffset+0xdc8+4;for(let i=0;i<expected;i++)end+=6+view.getInt32(end+2,true);assert.equal(s.position,end);
});
test('descriptor resize deep copies owned strings, retires old rows and preserves native WORD/padding construction',()=>{
 const f=fixture(),v=f.descriptor.fielddcc,old=v.field0;v.field4=1;f.heap.bytes(old,0,2).set([3,0]);const text=f.world.allocateNativePetConstruction(3);text.set([65,66,0]);f.heap.writePointer(old,4,text);const before=f.heap.diagnostics().heapAllocations;
 f.api.resize(v,4);assert.equal(v.field8,4);assert.equal(v.field4,1);assert.notEqual(v.field0,old);const next=f.heap.readPointer(v.field0,4);assert.notEqual(next,text);assert.deepEqual([...f.heap.bytes(next)],[65,66,0]);assert.deepEqual([...f.heap.bytes(v.field0,0,4)],[3,0,0,0]);assert.equal(f.heap.diagnostics().heapAllocations,before);
});
test('nonempty serialized descriptor rows replace owned strings and a later zero count retires them',()=>{
 const f=fixture();function payload(rows){const data=[];for(let i=0;i<2;i++)data.push(0,0xaa,0xcc,0xbb,3);data.push(...new Uint8Array(4+0xdc8));const count=new Uint8Array(4);new DataView(count.buffer).setInt32(0,rows.length,true);data.push(...count);for(const [id,bytes]of rows){data.push(id&255,id>>8);new DataView(count.buffer).setInt32(0,bytes.length,true);data.push(...count,...bytes);}return createNativePetSaveInput(Uint8Array.from(data));}
 const before=f.heap.diagnostics().heapAllocations;f.api.read(f.info.field1414,payload([[4,[65,66]],[9,[0x80,0xff]]]));assert.equal(f.descriptor.fielddcc.field4,2);const backing=f.descriptor.fielddcc.field0;assert.deepEqual([...f.heap.bytes(f.heap.readPointer(backing,4))],[65,66,0]);assert.deepEqual([...f.heap.bytes(f.heap.readPointer(backing,12))],[0x80,0xff,0]);assert.equal(f.heap.diagnostics().heapAllocations,before+2);
 f.api.read(f.info.field1414,payload([]));assert.equal(f.descriptor.fielddcc.field4,0);assert.equal(f.heap.readPointer(backing,4),null);assert.equal(f.heap.readPointer(backing,12),null);assert.equal(f.heap.diagnostics().heapAllocations,before);
});
