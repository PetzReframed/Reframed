import test from 'node:test';
import {authoredCurrentSave} from './native-authored-save-fixture.mjs';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {prepareNativePetzInfoStorage} from '../../web/petz/native-petz-info-storage.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,...nativePetSaveInputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5)},info=prepareNativePetzInfoStorage(heap,world.allocateNativePetConstruction(0x5bc88));const platform=createNativeLnzSaveStreamPlatform(world);Object.assign(world,platform.hostServices);return{heap,world,info,platform,api:createNativeLnzSaveReading(world)};}
function verifySavedTexts(saved,expected){
 const f=fixture(),bytes=saved.slice(),s=createNativePetSaveInput(bytes);s.read(new Uint8Array(0x176e),0x176e);const before=f.heap.diagnostics().heapAllocations;
 const owners=[f.info.field1414.field1e274,f.info.field1414.field3c4e8];
 for(const [i,lnz] of owners.entries()){
  const start=s.position,end=bytes.indexOf(0,start);assert.ok(end>=start);f.api.read(lnz,s);assert.equal(s.failed,false);assert.equal(s.position,end+5);assert.equal(lnz.flag4,0);
  if(expected)assert.deepEqual(bytes.subarray(start,end+1),new TextEncoder().encode(expected[i]));
  if(end>start){assert.deepEqual(f.platform.text(lnz.field8b4).subarray(0,end-start+1),bytes.subarray(start,end+1));assert.equal(new DataView(bytes.buffer).getUint32(end+1,true),0x03bbccaa);}else assert.equal(lnz.field8b4,null);
 }
 if(owners.every(lnz=>lnz.field8b4))assert.notEqual(owners[0].field8b4,owners[1].field8b4);
 for(const lnz of owners)f.api.clear(lnz);
 assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(f.heap.stackDiagnostics().frames,0);assert.ok(s.position<bytes.length);
}
test('authored save loads separate adult and juvenile LnZ texts with exact bytes and balanced deletion',()=>{
 verifySavedTexts(authoredCurrentSave(),['[Default Scales]\r\n101\r\n122\r\n\0','[Default Scales]\r\n61\r\n78\r\n\0']);
});
test('the two LnZ texts of a built male cat load as owned streams with exact bytes and balanced deletion',async t=>{
 const {builtPetBytes,BUILT_PET_REQUIRED}=await import('./native-built-pet-fixture.js');
 const saved=await builtPetBytes('maleCat');
 if(!saved)return t.skip(BUILT_PET_REQUIRED);
 verifySavedTexts(saved);
});
test('malformed sentinel and empty text retire all actual stream/buffer owners',()=>{
 for(const bytes of [Uint8Array.of(65,0,0,0,0,0),Uint8Array.of(0,0xaa,0xcc,0xbb,3)]){const f=fixture(),lnz=f.info.field1414.field1e274,s=createNativePetSaveInput(bytes),before=f.heap.diagnostics().heapAllocations;f.api.read(lnz,s);assert.equal(lnz.field8b4,null);assert.equal(f.heap.diagnostics().heapAllocations,before);assert.equal(s.failed,bytes[0]!==0);}
});
test('stream grows by original5120-byte increments; frozen storage survives destructor until explicitly released',()=>{
 const f=fixture(),raw=f.world.allocateNativePetConstruction(0x58);f.platform.construct(raw,1);const b=f.platform.getBuffer(raw);f.world.setNativeLnzOutputStreamBuffer(b,null,0x1400);
 for(let i=0;i<5121;i++)assert.equal(f.world.putNativeLnzOutputStream(raw,i),true);const text=f.platform.text(raw);assert.equal(text.length,10240);assert.equal(text[5120],0);const before=f.heap.diagnostics().heapAllocations;f.platform.destroy(raw,1);assert.equal(f.heap.diagnostics().heapAllocations,before-2);f.world.freeNativePetConstruction(text);
});
