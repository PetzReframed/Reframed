import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativeRuntimeMemory} from '../../web/shared/native-runtime-memory.js';
import {createNativeLnzStorage} from '../../web/petz/native-lnz-storage.js';
import {createNativeLnzSaveWriting} from '../../web/petz/native-lnz-save-writing.js';
import {createNativeLnzSaveReading} from '../../web/petz/native-lnz-save-reading.js';
import {createNativeLnzSaveStreamPlatform} from '../../web/petz/native-lnz-save-stream-platform.js';
import {createNativePetSaveInput,nativePetSaveInputHostServices} from '../../web/petz/native-pet-save-input.js';

function fixture(){
 const heap=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),world={...heap.hostServices,...nativePetSaveInputHostServices},platform=createNativeLnzSaveStreamPlatform(world);
 Object.assign(world,platform.hostServices);for(const name of ['LnzMaterializedWriting','LnzMaterializedMetadata','LnzMaterializedSections','LnzClothingWriting','LnzFurWriting','PetSave'])world['getNative'+name+'StackBytes']=n=>new Uint8Array(n).fill(0xa5);
 world.writeNativePetSaveStream=(out,bytes,n)=>out.push(bytes.slice(0,n));world.putNativePetSaveCharacter=(out,value)=>out.push(Uint8Array.of(value));
 const make=()=>{const raw=world.allocateNativePetConstruction(0x1e274),lnz=createNativeLnzStorage(heap,raw);lnz.field14=99;lnz.field18=1;for(let o=0x874;o<=0x898;o+=4)new DataView(raw.buffer,raw.byteOffset,raw.length).setInt32(o,-1,true);return{raw,lnz};};
 return{heap,world,platform,make,writer:createNativeLnzSaveWriting(world),reader:createNativeLnzSaveReading(world)};
}
const concat=parts=>Uint8Array.from(parts.flatMap(b=>[...b]));

test('default materialized save frames exact generated text and reads it into an independent owned stream',()=>{
 const f=fixture(),source=f.make(),target=f.make(),baseline=f.heap.diagnostics();source.lnz.flag4=1;const parts=[];f.writer.writeLnz(source.lnz,parts);const saved=concat(parts),nul=saved.indexOf(0),text=new TextDecoder().decode(saved.subarray(0,nul));
 assert.ok(text.startsWith('[Num Ballz]\n0\n[Lnz Version]\n2\n'));assert.ok(text.endsWith('[Omissions]\n[Ballz Info]\n'));assert.deepEqual(saved.subarray(nul),Uint8Array.of(0,0xaa,0xcc,0xbb,3));assert.equal(parts.length,2);assert.equal(source.lnz.field14,99);
 const input=createNativePetSaveInput(saved);f.reader.read(target.lnz,input);assert.equal(input.failed,false);assert.equal(input.position,saved.length);assert.notEqual(target.lnz.field8b4,source.lnz.field8b4);assert.equal(target.lnz.flag4,0);
 assert.deepEqual(f.platform.text(target.lnz.field8b4).subarray(0,nul+1),saved.subarray(0,nul+1));const rewritten=[];f.writer.writeLnz(target.lnz,rewritten);assert.deepEqual(concat(rewritten),saved);
 f.reader.clear(source.lnz);f.reader.clear(target.lnz);assert.deepEqual(f.heap.diagnostics(),baseline);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('existing saved text bypasses materialization and preserves its bytes after geometry changes',()=>{
 const f=fixture(),{lnz}=f.make();lnz.flag4=1;const first=[];f.writer.writeLnz(lnz,first);const owned=lnz.field8b4;lnz.field8=17;
 f.world.writeNativeMaterializedLnz46f580=()=>assert.fail('existing stream must be reused');const second=[];f.writer.writeLnz(lnz,second);assert.equal(lnz.field8b4,owned);assert.deepEqual(concat(second),concat(first));f.reader.clear(lnz);assert.equal(f.heap.diagnostics().heapAllocations,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('unmaterialized empty LnZ writes only NUL and sentinel without constructing a stream',()=>{
 const f=fixture(),{lnz}=f.make(),before=f.heap.diagnostics();f.world.constructNativeLnzOutputStream=()=>assert.fail('empty LnZ must not construct a stream');const parts=[];f.writer.writeLnz(lnz,parts);assert.deepEqual(concat(parts),Uint8Array.of(0,0xaa,0xcc,0xbb,3));assert.deepEqual(f.heap.diagnostics(),before);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('explicit materialized writer replaces the default and uses the live stream for its terminator',()=>{
 const f=fixture(),{lnz}=f.make();lnz.flag4=1;let calls=0;f.world.writeNativeMaterializedLnz46f580=function(input,stream){assert.equal(this,f.world);assert.equal(input,lnz);assert.equal(stream,lnz.field8b4);calls++;f.reader.construct(lnz);f.world.writeNativeLnzOutputStream(lnz.field8b4,Uint8Array.of(88),1);};const parts=[];f.writer.writeLnz(lnz,parts);assert.equal(calls,1);assert.deepEqual(concat(parts),Uint8Array.of(88,0,0xaa,0xcc,0xbb,3));f.reader.clear(lnz);assert.equal(f.heap.diagnostics().heapAllocations,1);assert.equal(f.heap.stackDiagnostics().frames,0);
});

test('materialized override is captured once and receives the original world receiver',()=>{
 const f=fixture(),{lnz}=f.make();lnz.flag4=1;let reads=0;Object.defineProperty(f.world,'writeNativeMaterializedLnz46f580',{get(){assert.equal(++reads,1);return function(input,stream){assert.equal(this,f.world);assert.equal(input,lnz);f.world.writeNativeLnzOutputStream(stream,Uint8Array.of(89),1);};}});const parts=[];f.writer.writeLnz(lnz,parts);assert.equal(reads,1);assert.deepEqual(concat(parts),Uint8Array.of(89,0,0xaa,0xcc,0xbb,3));f.reader.clear(lnz);
});

test('raw base and interior LnZ materialization publish their stream in the same underlying bytes',()=>{
 for(const offset of[0,16]){const f=fixture(),owner=f.world.allocateNativePetConstruction(0x1e274+offset),raw=f.heap.bytes(owner,offset,0x1e274);raw[4]=1;const parts=[];f.writer.writeLnz(raw,parts);assert.ok(new TextDecoder().decode(concat(parts)).startsWith('[Num Ballz]\n0\n'));const stream=f.heap.readPointer(raw,0x8b4);assert.ok(stream instanceof Uint8Array);assert.equal(Object.hasOwn(raw,'field8b4'),false);f.reader.clear(createNativeLnzStorage(f.heap,owner,offset));assert.equal(f.heap.diagnostics().heapAllocations,1);assert.equal(f.heap.stackDiagnostics().frames,0);}
});

test('native output failure restores the version and retains the published partial stream for caller cleanup',()=>{
 const f=fixture(),{lnz}=f.make();lnz.flag4=1;const before=f.heap.diagnostics().heapAllocations,error={nativeCode:7},write=f.world.writeNativeLnzOutputStream;f.world.writeNativeLnzOutputStream=(stream,bytes,n)=>{if(new TextDecoder().decode(bytes.subarray(0,n))==='[Lnz Version]')throw error;return write(stream,bytes,n);};const parts=[];
 assert.throws(()=>f.writer.writeLnz(lnz,parts),e=>e===error);assert.equal(lnz.field14,99);assert.ok(lnz.field8b4);assert.equal(parts.length,0);assert.equal(f.heap.diagnostics().heapAllocations,before+3);assert.equal(f.heap.stackDiagnostics().frames,0);f.reader.clear(lnz);assert.equal(f.heap.diagnostics().heapAllocations,before);
});
