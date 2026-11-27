import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativePetSaveOutput,nativePetSaveOutputHostServices} from '../../web/petz/native-pet-save-output.js';
import {createNativePetSaveWriting} from '../../web/petz/native-pet-save-writing.js';
import {createNativeLnzSaveWriting} from '../../web/petz/native-lnz-save-writing.js';
import {createNativeAttitudeReading} from '../../web/petz/native-attitude-reading.js';
import {nativeGenomeValues} from '../../web/petz/native-genome-startup.js';
test('in-memory stream owns exact snapshots and computes unsigned byte checksum without touching its source',()=>{const out=createNativePetSaveOutput(),bytes=Uint8Array.of(0xff,0x80,0);out.write(bytes,2);bytes.fill(0);assert.deepEqual([...out.copyBytes()],[255,128]);assert.equal(out.checksum,383);assert.equal(out.length,2);assert.throws(()=>out.write(bytes,4),/bounded/);assert.equal(out.length,2);});
test('small save writes snapshot reused storage across block boundaries and wrap the checksum',()=>{
 const out=createNativePetSaveOutput(),owner=Buffer.alloc(8,0xff),expected=[];
 for(let i=0;i<1600;i++){
  owner[0]=i&255;
  out.write(owner,3);
  expected.push(owner[0],255,255);
 }
 const snapshot=out.copyBytes();
 owner.fill(0);
 out.write(owner,0);
 out.write(owner,4);
 assert.deepEqual(snapshot,Uint8Array.from(expected));
 expected.push(0,0,0,0);
 assert.deepEqual(out.copyBytes(),Uint8Array.from(expected));
 assert.equal(out.checksum,expected.reduce((total,byte)=>total+byte,0)&65535);
 assert.equal(out.length,expected.length);
});
function fixture(){const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,...nativePetSaveOutputHostServices,getNativePetSaveStackBytes:n=>new Uint8Array(n).fill(0xa5)};return{heap,world};}
test('DataValue write decays actual owner before capturing stream import and emits its changed modifier',()=>{const f=fixture(),api=createNativeAttitudeReading(f.world),owner=api.construct(f.world.allocateNativePetConstruction(16),'sprite'),row=nativeGenomeValues(f.heap.readPointer(owner,4),32)[0],out=createNativePetSaveOutput();row.field14=5;row.field18=1;let calls=0;f.world.writeNativePetSaveStream=()=>{throw Error('stale import');};f.world.nextMilliseconds=()=>{f.world.writeNativePetSaveStream=(stream,bytes,count)=>{calls++;return stream.write(bytes,count);};return 1020;};createNativePetSaveWriting(f.world).writeDataValue(row,out);assert.equal(row.field14,4);assert.equal(row.field1c,120);assert.equal(calls,7);assert.equal(out.length,23);assert.equal(new DataView(out.copyBytes().buffer).getInt32(15,true),4);});
test('unloaded null-stream LnZ emits the original empty string and sentinel without constructing a stream',()=>{const f=fixture(),lnz=f.world.allocateNativePetConstruction(0x8b8),out=createNativePetSaveOutput(),before=f.heap.diagnostics().heapAllocations;createNativeLnzSaveWriting(f.world).writeLnz(lnz,out);assert.deepEqual([...out.copyBytes()],[0,0xaa,0xcc,0xbb,3]);assert.equal(f.heap.diagnostics().heapAllocations,before);});
